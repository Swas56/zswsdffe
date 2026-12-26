import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCSV, parseNumber } from './csv.js';
import { DATA_DIR } from './master.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CACHE_DIR = path.join(DATA_DIR, 'cache');
fs.mkdirSync(CACHE_DIR, { recursive: true });

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36';
const PRICE_TTL = 6 * 60 * 1000;    // 6 min intraday cache
const MACRO_TTL = 6 * 60 * 1000;
const DEALS_TTL = 12 * 60 * 60 * 1000;

const DEALS_URLS = {
  bulk: 'https://nsearchives.nseindia.com/content/equities/bulk.csv',
  block: 'https://nsearchives.nseindia.com/content/equities/block.csv',
};
const DEALS_FILES = {
  bulk: path.join(DATA_DIR, 'nse_bulk_deals.csv'),
  block: path.join(DATA_DIR, 'nse_block_deals.csv'),
};

export const MACRO_SYMBOLS = [
  { key: 'nifty', symbol: '^NSEI', label: 'NIFTY 50', group: 'India' },
  { key: 'banknifty', symbol: '^NSEBANK', label: 'NIFTY BANK', group: 'India' },
  { key: 'indiaVix', symbol: '^INDIAVIX', label: 'India VIX', group: 'India' },
  { key: 'usdinr', symbol: 'USDINR=X', label: 'USD/INR', group: 'Currencies' },
  { key: 'crude', symbol: 'CL=F', label: 'Crude Oil (WTI)', group: 'Commodities' },
  { key: 'gold', symbol: 'GC=F', label: 'Gold', group: 'Commodities' },
  { key: 'sp500', symbol: '^GSPC', label: 'S&P 500', group: 'Global' },
  { key: 'nasdaq', symbol: '^IXIC', label: 'Nasdaq', group: 'Global' },
  { key: 'us10y', symbol: '^TNX', label: 'US 10Y Yield', group: 'Rates' },
  { key: 'dxy', symbol: 'DX-Y.NYB', label: 'Dollar Index (DXY)', group: 'Currencies' },
];

function cachePath(key) {
  return path.join(CACHE_DIR, key.replace(/[^a-zA-Z0-9_.-]/g, '_') + '.json');
}

function readCache(key, ttl) {
  const f = cachePath(key);
  if (!fs.existsSync(f)) return null;
  try {
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    if (Date.now() - j.ts < ttl) return j.data;
  } catch { /* ignore corrupt cache */ }
  return null;
}

function writeCache(key, data) {
  try { fs.writeFileSync(cachePath(key), JSON.stringify({ ts: Date.now(), data }), 'utf8'); } catch { /* ignore */ }
}

async function fetchJSON(url, timeout = 12000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: ctrl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally { clearTimeout(t); }
}

// Simple concurrency-limited pool
export async function pool(items, limit, worker) {
  const results = new Array(items.length);
  let i = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      try { results[idx] = await worker(items[idx], idx); }
      catch (e) { results[idx] = { __error: e.message }; }
    }
  });
  await Promise.all(runners);
  return results;
}

export async function fetchYahooChart(yahooSymbol, { range = '1y', interval = '1d', ttl = PRICE_TTL } = {}) {
  const key = `chart_${yahooSymbol}_${range}_${interval}`;
  const cached = readCache(key, ttl);
  if (cached) return { ...cached, fromCache: true };
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?range=${range}&interval=${interval}`;
  const j = await fetchJSON(url);
  const res = j?.chart?.result?.[0];
  if (!res) throw new Error('No chart data');
  const q = res.indicators?.quote?.[0] || {};
  const data = {
    symbol: yahooSymbol,
    meta: res.meta || {},
    timestamps: res.timestamp || [],
    open: q.open || [],
    high: q.high || [],
    low: q.low || [],
    close: q.close || [],
    volume: q.volume || [],
  };
  writeCache(key, data);
  return { ...data, fromCache: false };
}

export async function fetchNseQuote(symbol) {
  try {
    const chart = await fetchYahooChart(`${symbol}.NS`, { range: '1y', interval: '1d' });
    const m = chart.meta;
    const closes = chart.close.map(Number);
    const idx = closes.reduce((best, v, i) => (v !== null && Number.isFinite(v) ? i : best), -1);
    if (idx < 0) throw new Error('No valid closes');
    const clean = (arr) => arr.map(v => (v === null || v === undefined || !Number.isFinite(Number(v)) ? NaN : Number(v)));
    return {
      symbol,
      source: chart.fromCache ? 'Yahoo Finance (cached)' : 'Yahoo Finance (live)',
      asOf: new Date().toISOString(),
      meta: m,
      timestamps: chart.timestamps,
      open: clean(chart.open),
      high: clean(chart.high),
      low: clean(chart.low),
      close: clean(chart.close),
      volume: clean(chart.volume),
    };
  } catch (e) {
    return { symbol, source: 'Unavailable', error: e.message };
  }
}

export async function fetchMacroCues(force = false) {
  const cached = force ? null : readCache('macro_cues', MACRO_TTL);
  if (cached) return cached;
  const results = await pool(MACRO_SYMBOLS, 5, async (m) => {
    const c = await fetchYahooChart(m.symbol, { range: '5d', interval: '1d', ttl: MACRO_TTL });
    const meta = c.meta || {};
    const closes = c.close.filter(v => v !== null && Number.isFinite(Number(v))).map(Number);
    const prev = closes.length > 1 ? closes[closes.length - 2] : (meta.chartPreviousClose || null);
    const last = Number(meta.regularMarketPrice ?? closes.at(-1));
    return {
      key: m.key, label: m.label, group: m.group, symbol: m.symbol,
      value: Number.isFinite(last) ? Number(last.toFixed(2)) : null,
      changePct: prev && Number.isFinite(last) ? Number((((last - prev) / prev) * 100).toFixed(2)) : null,
      timestamp: meta.regularMarketTime ? new Date(meta.regularMarketTime * 1000).toISOString() : null,
      source: c.fromCache ? 'Yahoo Finance (cached)' : 'Yahoo Finance (live)',
    };
  });
  const data = { asOf: new Date().toISOString(), cues: results.filter(x => !x.__error) };
  if (data.cues.length) writeCache('macro_cues', data);
  return data;
}

export const CLIENT_TYPES = [
  ['Foreign Institutional / FII', /(FII|FOREIGN|GOLDMAN|MORGAN STANLEY|JPMORGAN|BNP PARIBAS|UBS|CITIGROUP|HSBC|VANGUARD|BLACKROCK|NORTHERN|CAPITAL GROUP|AMUNDI|SCHRODER|FIDELITY|TEMPLETON|JANUS|INVESCO|STANDARD CHARTERED|DEUTSCHE|CREDIT SUISSE|MACQUARIE|CLSA|BNY MELLON|STATE STREET|CHARLES SCHWAB|ABU DHABI|GIC|SINGAPORE|QATAR|KUWAIT|NORGES|ROYAL|BANK OF AMERICA|BARCLAYS|SOCIETE GENERALE|BNP|EXANE|JEFFERIES|NOMURA|MIZUHO|DAIWA|SHINKIN)/i],
  ['Mutual Fund / AMC', /(MUTUAL FUND|AMC|ASSET MANAGEMENT|SUN LIFE|HDFC|ICICI|AXIS|SBI|KOTAK|NIPPON|UTI|FRANKLIN|TEMPLETON|ADITYA BIRLA|MIRAE|DSP|INVESCO|PPFAS|PARAG|MOTILAL|CANARA ROBECO|EDENRED|LIC MUTUAL|BAJAJ|MAHINDRA MANULIFE|TRUST|INDEX FUND|ETF)/i],
  ['Insurance / Pension', /(LIFE INSURANCE|GENERAL INSURANCE|INSURANCE|LIC|HDFC LIFE|ICICI LIFE|SBI LIFE|MAX LIFE|KOTAK LIFE|PNB METLIFE|BAJAJ ALLIANZ|ADITYA BIRLA SUN LIFE|EPFO|PENSION|RETIREMENT|NPS|GPF)/i],
  ['Domestic Broker / Prop', /(SECURITIES|BROKING|SHARE|STOCK|BROKER|FINANCIAL SERVICES|CAPITAL MARKETS|TRADING|PROP|PROPRIETARY|ALGOCORE|MICROCURVES|TRADE)/i],
  ['Corporate / Promoter', /(LIMITED|LTD|CORPORATION|INDIA|HOLDINGS|INVESTMENTS|VENTURES|GROUP|ENTERPRISES|TECHNOLOGIES|PRIVATE|LLP|TRUST|FOUNDATION)/i],
];

export function classifyClient(clientName) {
  const n = String(clientName || '').toUpperCase();
  for (const [type, re] of CLIENT_TYPES) if (re.test(n)) return type;
  return 'Individual / HNI';
}

function parseDealsCSV(text, type) {
  return parseCSV(text).map(r => {
    const qty = parseNumber(r['Quantity Traded']);
    const price = parseNumber(r['Trade Price / Wght. Avg. Price'] || r['Trade Price']);
    const side = (r['Buy/Sell'] || '').trim().toUpperCase();
    const client = (r['Client Name'] || '').trim();
    return {
      type,
      date: (r['Date'] || '').trim(),
      symbol: (r['Symbol'] || '').trim().toUpperCase(),
      securityName: (r['Security Name'] || '').trim(),
      client,
      clientType: classifyClient(client),
      side: side === 'BUY' ? 'BUY' : side === 'SELL' ? 'SELL' : side,
      quantity: Number.isFinite(qty) ? qty : 0,
      price: Number.isFinite(price) ? price : 0,
      valueCr: Number.isFinite(qty) && Number.isFinite(price) ? Number((qty * price / 1e7).toFixed(2)) : 0,
      remarks: (r['Remarks'] || '').trim(),
    };
  }).filter(d => d.symbol && d.quantity > 0);
}

export async function fetchDeals({ refresh = false } = {}) {
  const cached = refresh ? null : readCache('nse_deals', DEALS_TTL);
  if (cached) return cached;
  const bulkRaw = fs.existsSync(DEALS_FILES.bulk) ? fs.readFileSync(DEALS_FILES.bulk, 'utf8') : '';
  const blockRaw = fs.existsSync(DEALS_FILES.block) ? fs.readFileSync(DEALS_FILES.block, 'utf8') : '';
  let bulk = bulkRaw ? parseDealsCSV(bulkRaw, 'Bulk') : [];
  let block = blockRaw ? parseDealsCSV(blockRaw, 'Block') : [];
  let source = 'NSE archives snapshot (local CSV)';

  // Try refreshing from NSE archives when cache expired
  const fetched = await pool(['bulk', 'block'], 2, async (kind) => {
    const r = await fetch(DEALS_URLS[kind], { headers: { 'User-Agent': UA, Accept: '*/*' } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const text = await r.text();
    if (!text.includes('Symbol')) throw new Error('Unexpected format');
    fs.writeFileSync(DEALS_FILES[kind], text, 'utf8');
    return { kind, text };
  });
  if (fetched[0] && !fetched[0].__error) { bulk = parseDealsCSV(fetched[0].text, 'Bulk'); source = 'NSE archives (live)'; }
  if (fetched[1] && !fetched[1].__error) { block = parseDealsCSV(fetched[1].text, 'Block'); source = 'NSE archives (live)'; }

  const data = {
    asOf: new Date().toISOString(),
    source,
    tradeDate: bulk[0]?.date || block[0]?.date || null,
    bulk, block,
    all: [...bulk, ...block].sort((a, b) => b.valueCr - a.valueCr),
  };
  if (data.all.length) writeCache('nse_deals', data);
  return data;
}
