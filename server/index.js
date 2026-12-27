import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadMaster, getMasterEntry, refreshMaster, searchMaster, sectorList, PRIORITY_SYMBOLS, DATA_DIR } from './data/master.js';
import { fetchNseQuote, fetchYahooChart, fetchMacroCues, fetchDeals, pool, MACRO_SYMBOLS } from './data/providers.js';
import { sma, ema, clamp, round, cleanSeries } from './engines/indicators.js';
import { analyzeLiquidity, positionSizeCalculator } from './engines/liquidity.js';
import { analyzeSmartMoney, summarizeDeals } from './engines/smartMoney.js';
import { buildStockPick, buildIntradayPick, buildOptionPick, enrichStock } from './engines/recommend.js';
import { getArticles, getArticle, getCategories, upcomingEvents, SOURCE_REGISTRY, interpretMacro, sectorRotation, marketBreadth } from './engines/knowledge.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 5000;
app.use(cors());
app.use(express.json());

const FULL_SCAN_FILE = path.join(DATA_DIR, 'cache', 'full_scan.json');

// --- Deterministic fallback when live vendor is unavailable ---
function seededRand(seed) { let x = Math.sin(seed) * 10000; return () => { x = Math.sin(x) * 10000; return x - Math.floor(x); }; }
function makeDemoQuote(symbol) {
  let h = 0; for (let i = 0; i < symbol.length; i++) h = (h * 31 + symbol.charCodeAt(i)) % 100000;
  const rand = seededRand(h + 17);
  const base = 80 + rand() * 3200;
  const vol = 0.012 + rand() * 0.012;
  let p = base;
  const open = [], high = [], low = [], close = [], volume = [], timestamps = [];
  for (let i = 0; i < 260; i++) {
    const o = p;
    p = Math.max(2, p * (1 + (rand() - 0.49) * vol * 2.2));
    const hi = Math.max(o, p) * (1 + rand() * vol);
    const lo = Math.min(o, p) * (1 - rand() * vol);
    const v = Math.round((0.5 + rand() * 1.2) * (200000 + rand() * 4000000));
    open.push(round(o)); high.push(round(hi)); low.push(round(lo)); close.push(round(p)); volume.push(v); timestamps.push(i);
  }
  return {
    source: 'Demo synthetic series (live feed unavailable)',
    meta: { regularMarketPrice: close.at(-1), fiftyTwoWeekHigh: Math.max(...high), fiftyTwoWeekLow: Math.min(...low), regularMarketTime: Math.floor(Date.now() / 1000) },
    open, high, low, close, volume, timestamps,
  };
}

async function quoteFor(entry, mode = 'live') {
  if (mode === 'demo') return makeDemoQuote(entry.symbol);
  const q = await fetchNseQuote(entry.symbol);
  if (q.error) return makeDemoQuote(entry.symbol);
  return q;
}

// --- Regime from live macro cues ---
let regimeCache = null;
async function getRegime({ refresh = false } = {}) {
  if (regimeCache && !refresh && Date.now() - regimeCache.ts < 6 * 60 * 1000) return regimeCache.data;
  let niftyChart = null;
  try { niftyChart = await fetchYahooChart('^NSEI', { range: '1y', interval: '1d' }); } catch { /* fallback */ }
  const macro = await fetchMacroCues(refresh);
  const cues = macro.cues || [];
  const nifty = cues.find(c => c.key === 'nifty');
  const vixCue = cues.find(c => c.key === 'indiaVix');
  const closes = niftyChart ? cleanSeries(niftyChart).close : [];
  const e50 = closes.length >= 50 ? ema(closes, 50) : 0;
  const e200 = closes.length >= 200 ? ema(closes, 200) : (closes.length >= 50 ? ema(closes, 50) : 0);
  const last = nifty?.value ?? closes.at(-1) ?? 0;
  const vix = vixCue?.value ?? 14;
  let label = 'Neutral';
  if (last > e50 && e50 > e200 && vix < 16) label = 'Risk-on';
  else if (last < e50 || vix > 20) label = 'Risk-off';
  const riskMultiplier = label === 'Risk-on' ? 1.0 : label === 'Neutral' ? 0.7 : 0.4;
  const data = {
    label, riskMultiplier,
    index: { name: 'NIFTY 50', value: round(last), changePct: nifty?.changePct ?? 0, source: nifty?.source || 'Yahoo Finance' },
    vix: round(vix, 2),
    ema50: round(e50), ema200: round(e200),
    asOf: new Date().toISOString(),
    notes: interpretMacro(cues),
    macroCues: cues,
    note: label === 'Risk-on' ? 'Trend supportive, volatility contained. Normal position sizing.'
      : label === 'Neutral' ? 'Mixed signals. Use reduced size and selective setups.'
        : 'Weak/volatile regime. Cut size, prefer defined-risk trades, avoid overtrading.',
  };
  regimeCache = { ts: Date.now(), data };
  return data;
}

// --- Scan cache & background full-universe scanner ---
let quickScan = null; // { ts, mode, limit, enriched, deals, regime }
const scanState = { running: false, total: 0, done: 0, mode: '', startedAt: null, finishedAt: null, error: null, savedTo: FULL_SCAN_FILE };

function loadFullScanFile() {
  if (fs.existsSync(FULL_SCAN_FILE)) {
    try { return JSON.parse(fs.readFileSync(FULL_SCAN_FILE, 'utf8')); } catch { return null; }
  }
  return null;
}

const PRIORITY = [...new Set(PRIORITY_SYMBOLS.map(s => s.toUpperCase()))].filter(s => getMasterEntry(s));

async function buildScan({ limit = 60, mode = 'live', symbols = null, useFullCache = false } = {}) {
  const master = loadMaster();
  let entries;
  if (symbols && symbols.length) {
    entries = symbols.map(s => getMasterEntry(s)).filter(Boolean);
  } else if (useFullCache) {
    const cached = loadFullScanFile();
    if (cached?.enriched?.length) return { ...cached, fromFullScanCache: true };
    entries = PRIORITY.slice(0, Math.min(limit, PRIORITY.length)).map(getMasterEntry).filter(Boolean);
  } else {
    const list = [...new Set([...PRIORITY, ...master.map(m => m.symbol)])];
    entries = list.slice(0, Math.min(Math.max(1, limit), list.length)).map(getMasterEntry).filter(Boolean);
  }
  const [deals, regime] = await Promise.all([fetchDeals(), getRegime()]);
  const quotes = await pool(entries, 8, e => quoteFor(e, mode));
  const enriched = entries.map((e, i) => enrichStock(e, quotes[i], deals.all)).filter(Boolean);
  return { asOf: new Date().toISOString(), mode, scanned: enriched.length, universeTotal: master.length, enriched, deals: deals.all, tradeDate: deals.tradeDate, dealsSource: deals.source, regime };
}

export async function startFullUniverseScan({ mode = 'live', max = 0 } = {}) {
  if (scanState.running) return { started: false, message: 'Scan already running', ...scanState };
  const master = loadMaster();
  const ordered = [...PRIORITY, ...master.filter(m => !PRIORITY.includes(m.symbol)).map(m => m.symbol)];
  const list = max > 0 ? ordered.slice(0, max) : ordered;
  scanState.running = true; scanState.total = list.length; scanState.done = 0;
  scanState.mode = mode; scanState.startedAt = new Date().toISOString(); scanState.finishedAt = null; scanState.error = null;
  (async () => {
    try {
      const [deals, regime] = await Promise.all([fetchDeals(), getRegime()]);
      const enriched = [];
      const BATCH = 8;
      for (let i = 0; i < list.length; i += BATCH) {
        const batch = list.slice(i, i + BATCH).map(getMasterEntry).filter(Boolean);
        const quotes = await pool(batch, 8, e => quoteFor(e, mode));
        batch.forEach((e, j) => {
          const x = enrichStock(e, quotes[j], deals.all);
          if (x) enriched.push(x);
        });
        scanState.done = Math.min(i + BATCH, list.length);
        // persist progress so a server restart keeps partial results
        fs.writeFileSync(FULL_SCAN_FILE, JSON.stringify({ asOf: new Date().toISOString(), mode, scanned: enriched.length, universeTotal: master.length, enriched, deals: deals.all, tradeDate: deals.tradeDate, dealsSource: deals.source, regime }), 'utf8');
        if (mode === 'live') await new Promise(r => setTimeout(r, 120)); // polite rate limiting
      }
      scanState.finishedAt = new Date().toISOString();
    } catch (e) {
      scanState.error = e.message;
      scanState.finishedAt = new Date().toISOString();
    } finally {
      scanState.running = false;
      quickScan = null;
    }
  })();
  return { started: true, total: list.length, mode };
}

async function getQuickScan({ limit = 60, mode = 'live', refresh = false, symbols = null } = {}) {
  const keyMode = mode;
  if (!refresh && !symbols && quickScan && quickScan.mode === keyMode && quickScan.limit === limit && Date.now() - quickScan.ts < 5 * 60 * 1000) {
    return quickScan.data;
  }
  const data = await buildScan({ limit, mode, symbols });
  if (!symbols) quickScan = { ts: Date.now(), mode: keyMode, limit, data };
  return data;
}

// --- API: health & symbol master ---
app.get('/api/health', (req, res) => res.json({
  ok: true, market: 'India (NSE)', universe: loadMaster().length, priorityLive: PRIORITY.length,
  ts: new Date().toISOString(),
}));

app.get('/api/universe', (req, res) => {
  const { q, sector, board, series, page, limit } = req.query;
  const result = searchMaster({ q, sector, board, series, page, limit });
  const full = loadFullScanFile();
  const scannedMap = new Map((full?.enriched || []).map(x => [x.symbol, x]));
  res.json({ ...result, sectors: sectorList(), scannedCount: scannedMap.size, symbols: result.symbols.map(s => {
    const x = scannedMap.get(s.symbol);
    return { ...s, ltp: x?.ltp ?? null, changePct: x?.changePct ?? null, tradedValue20Cr: x?.liquidity?.tradedValue20Cr ?? null, liquidityTier: x?.liquidity?.tier ?? null, scanned: !!x };
  }) });
});

app.post('/api/refresh/master', async (req, res) => {
  const result = await refreshMaster();
  quickScan = null;
  res.json(result);
});

// --- API: market regime, macro, knowledge ---
app.get('/api/market/regime', async (req, res) => {
  try { res.json(await getRegime({ refresh: req.query.refresh === '1' })); }
  catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/market/macro', async (req, res) => {
  try { res.json(await fetchMacroCues(req.query.refresh === '1')); }
  catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/knowledge', async (req, res) => {
  try {
    const [macro, deals, regime, full] = await Promise.all([fetchMacroCues(), fetchDeals(), getRegime(), Promise.resolve(loadFullScanFile())]);
    const scanned = (full?.enriched && full.enriched.length > 30) ? full.enriched : (quickScan?.data?.enriched || []);
    res.json({
      asOf: new Date().toISOString(),
      macro: { cues: macro.cues, interpretation: interpretMacro(macro.cues) },
      regime,
      breadth: scanned.length ? marketBreadth(scanned) : null,
      sectorRotation: scanned.length ? sectorRotation(scanned) : [],
      scannedSymbols: scanned.length,
      events: upcomingEvents(),
      sources: SOURCE_REGISTRY,
      articles: getArticles().map(({ id, category, title, level, summary }) => ({ id, category, title, level, summary })),
      categories: getCategories(),
      disclaimer: 'Educational market-structure knowledge, not SEBI-registered investment advice. Verify with official exchange/vendor feeds.',
    });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/knowledge/articles', (req, res) => res.json({ articles: getArticles({ category: req.query.category, q: req.query.q }), categories: getCategories() }));
app.get('/api/knowledge/articles/:id', (req, res) => {
  const a = getArticle(req.params.id);
  if (!a) return res.status(404).json({ error: 'Article not found' });
  res.json(a);
});

// --- API: recommendations (backward compatible + enriched) ---
app.get('/api/recommendations/stocks', async (req, res) => {
  try {
    const limit = Math.min(250, Math.max(10, Number(req.query.limit) || 60));
    const mode = req.query.mode === 'demo' ? 'demo' : 'live';
    const scan = await getQuickScan({ limit, mode, refresh: req.query.refresh === '1', symbols: req.query.symbols ? String(req.query.symbols).split(',').map(s => s.trim().toUpperCase()) : null });
    const picks = scan.enriched.map(x => buildStockPick(x, scan.regime, scan.regime.index.changePct));
    const order = { BUY: 4, ACCUMULATE: 3, WATCH: 2, AVOID: 1 };
    picks.sort((a, b) => (order[b.action] - order[a.action]) || (b.confidence - a.confidence));
    res.json({
      asOf: scan.asOf, mode: scan.mode, scanned: scan.scanned, universeTotal: scan.universeTotal,
      market: 'India (NSE)', regime: scan.regime,
      summary: {
        buy: picks.filter(p => p.action === 'BUY').length,
        accumulate: picks.filter(p => p.action === 'ACCUMULATE').length,
        watch: picks.filter(p => p.action === 'WATCH').length,
        avoid: picks.filter(p => p.action === 'AVOID').length,
      },
      disclaimer: 'Decision-support demo output. Not SEBI-registered investment advice. Verify with live data, filings and risk limits before trading.',
      picks,
    });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/recommendations/intraday', async (req, res) => {
  try {
    const limit = Math.min(250, Math.max(10, Number(req.query.limit) || 60));
    const mode = req.query.mode === 'demo' ? 'demo' : 'live';
    const scan = await getQuickScan({ limit, mode, refresh: req.query.refresh === '1' });
    const picks = scan.enriched.map(x => buildIntradayPick(x, scan.regime, scan.regime.index.changePct)).sort((a, b) => b.score - a.score);
    res.json({
      asOf: scan.asOf, mode: scan.mode, scanned: scan.scanned, universeTotal: scan.universeTotal,
      market: 'India (NSE intraday)', regime: scan.regime,
      disclaimer: 'Intraday is high risk. Strict stop-loss, liquidity gate and daily max-loss limits apply. Not investment advice.',
      rules: { maxRiskPerTradePct: 0.5, maxDailyLossPct: 2.0, minRiskReward: 1.5, maxADVParticipationPct: 5, noTradeConditions: ['Major event pending', 'Liquidity gate failed', 'Daily loss limit hit', 'Choppy market'] },
      picks,
    });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/recommendations/options', async (req, res) => {
  try {
    const limit = Math.min(150, Math.max(10, Number(req.query.limit) || 40));
    const mode = req.query.mode === 'demo' ? 'demo' : 'live';
    const scan = await getQuickScan({ limit, mode, refresh: req.query.refresh === '1' });
    const picks = scan.enriched.filter(x => x.liquidity.gates.optionsLiquidityProxy || x.liquidity.tradedValue20Cr >= 25)
      .map(x => buildOptionPick(x, scan.regime)).sort((a, b) => b.confidence - a.confidence);
    res.json({
      asOf: scan.asOf, mode: scan.mode, scanned: scan.scanned, universeTotal: scan.universeTotal,
      market: 'India (NSE F&O indicative)', regime: scan.regime,
      disclaimer: 'Indicative options ideas from EOD data. Verify live option chain, IV, Greeks, bid-ask and F&O eligibility before trading. Not investment advice.',
      notes: ['Defined-risk strategies only', 'Avoid illiquid strikes', 'Check earnings/expiry/RBI calendar', 'IV and deltas are estimates'],
      picks,
    });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// --- API: scan controls ---
app.get('/api/scan/status', (req, res) => {
  const full = loadFullScanFile();
  res.json({ ...scanState, savedScanned: full?.scanned || 0, savedAsOf: full?.asOf || null });
});

app.post('/api/scan/start', async (req, res) => {
  const mode = req.body?.mode === 'demo' ? 'demo' : 'live';
  const max = Math.min(loadMaster().length, Math.max(0, Number(req.body?.max) || 0));
  res.json(await startFullUniverseScan({ mode, max }));
});

// --- API: single symbol full analysis ---
app.get('/api/analysis/:symbol', async (req, res) => {
  try {
    const sym = req.params.symbol.trim().toUpperCase();
    const entry = getMasterEntry(sym);
    if (!entry) return res.status(404).json({ error: `Symbol ${sym} not found in NSE master (${loadMaster().length} symbols)` });
    const mode = req.query.mode === 'demo' ? 'demo' : 'live';
    const [quote, deals, regime] = await Promise.all([quoteFor(entry, mode), fetchDeals(), getRegime()]);
    const s = enrichStock(entry, quote, deals.all);
    if (!s) return res.status(502).json({ error: 'Insufficient price history to analyze this symbol' });
    const stock = buildStockPick(s, regime, regime.index.changePct);
    const tv = `NSE:${sym.replace(/&/g,'_').replace(/-/g,'_')}`;
    res.json({
      asOf: new Date().toISOString(), symbol: sym, master: entry, regime,
      stock,
      intraday: buildIntradayPick(s, regime, regime.index.changePct),
      options: buildOptionPick(s, regime),
      liquidity: s.liquidity,
      liquiditySizing: positionSizeCalculator(s.liquidity, Number(req.query.capital) || 200000, Number(req.query.riskPct) || 0.5, Number(req.query.stopPct) || Math.max(1, s.atrp * 1.2)),
      smartMoney: s.smartMoney,
      technical: { ema20: s.ema20, ema50: s.ema50, ema200: s.ema200, rsi14: s.rsi14, atr14: s.atr14, high20: s.high20, low20: s.low20, high52: s.high52, low52: s.low52, vwap20: s.vwap20, trend: s.trend, ret5d: s.ret5d, ret20d: s.ret20d },
      fundamentals: { metrics: s.fundamentals, score: s.fundamentalScore, redFlags: s.redFlags, status: s.fundamentalScore ? 'Curated demo metrics' : 'Connect NSE/BSE filings or a fundamentals vendor', mandate: stock.fundamentalMandate },
      tradingView: { symbol: tv, url: `https://www.tradingview.com/chart/?symbol=${encodeURIComponent(tv)}` },
      history: s.series.close.slice(-120).map((c, i, arr) => {
        const base = s.series.close.length - arr.length;
        return { t: s.series.timestamps[base + i], close: c, high: s.series.high[base + i], low: s.series.low[base + i], volume: s.series.volume[base + i] };
      }),
    });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/liquidity/:symbol', async (req, res) => {
  const entry = getMasterEntry(req.params.symbol);
  if (!entry) return res.status(404).json({ error: 'Symbol not found in NSE master' });
  const q = await quoteFor(entry, req.query.mode === 'demo' ? 'demo' : 'live');
  const s = enrichStock(entry, q, []);
  if (!s) return res.status(502).json({ error: 'Insufficient data' });
  res.json({
    symbol: entry.symbol, name: entry.name, asOf: new Date().toISOString(),
    liquidity: s.liquidity,
    sizing: positionSizeCalculator(s.liquidity, Number(req.query.capital) || 200000, Number(req.query.riskPct) || 0.5, Number(req.query.stopPct) || Math.max(1, s.atrp * 1.2)),
    article: getArticle('liquidity-basics'),
  });
});

app.get('/api/smart-money/deals', async (req, res) => {
  try {
    const deals = await fetchDeals(req.query.refresh === '1');
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 40));
    res.json({
      asOf: deals.asOf, source: deals.source, tradeDate: deals.tradeDate,
      totalDeals: deals.all.length,
      topRaw: deals.all.slice(0, limit),
      bySymbol: summarizeDeals(deals.all).slice(0, limit),
      article: getArticle('smart-money'),
    });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/smart-money/:symbol', async (req, res) => {
  const entry = getMasterEntry(req.params.symbol);
  if (!entry) return res.status(404).json({ error: 'Symbol not found' });
  const [q, deals] = await Promise.all([quoteFor(entry, req.query.mode === 'demo' ? 'demo' : 'live'), fetchDeals()]);
  const s = enrichStock(entry, q, deals.all);
  if (!s) return res.status(502).json({ error: 'Insufficient data' });
  res.json({ symbol: entry.symbol, name: entry.name, asOf: new Date().toISOString(), smartMoney: s.smartMoney, article: getArticle('smart-money'), derivativesArticle: getArticle('derivatives-smart-money') });
});

app.listen(PORT, () => {
  console.log(`MarketSense India server on http://localhost:${PORT} | NSE universe: ${loadMaster().length} symbols | Priority live: ${PRIORITY.length}`);
});
