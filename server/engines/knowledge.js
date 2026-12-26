import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ARTICLES = JSON.parse(fs.readFileSync(path.join(__dirname, '../knowledge/articles.json'), 'utf8'));

export function getArticles({ category = '', q = '' } = {}) {
  let list = ARTICLES;
  if (category && category !== 'ALL') list = list.filter(a => a.category === category);
  if (q) {
    const s = q.toLowerCase();
    list = list.filter(a => (a.title + a.summary + JSON.stringify(a.sections)).toLowerCase().includes(s));
  }
  return list;
}

export function getArticle(id) {
  return ARTICLES.find(a => a.id === id) || null;
}

export function getCategories() {
  return [...new Set(ARTICLES.map(a => a.category))];
}

export function upcomingEvents(now = new Date()) {
  const y = now.getFullYear(), m = now.getMonth();
  const events = [];
  const add = (day, title, category, note, monthOffset = 0) => {
    const d = new Date(y, m + monthOffset, day);
    if (d >= new Date(y, m, now.getDate())) {
      events.push({ date: d.toISOString().slice(0, 10), title, category, note });
    }
  };
  // Monthly recurring Indian macro releases (indicative dates; verify with official calendar)
  add(11, 'CPI Inflation (India)', 'Macro', 'MoSPI releases retail inflation; impacts RBI policy expectations and rate-sensitive sectors (banks, realty).');
  add(12, 'WPI Inflation (India)', 'Macro', 'Wholesale price index; input-cost signal for manufacturing and commodities.');
  add(15, 'IIP & Trade Balance', 'Macro', 'Industrial production and merchandise trade; watch export/import momentum.');
  add(1, 'PMI Manufacturing (India)', 'Macro', 'Leading indicator for manufacturing and capital goods.');
  add(1, 'Union Budget (February)', 'Macro', 'Fiscal allocation, tax changes, sectoral capex; high volatility around budget.', 1);

  // Weekly F&O expiry: upcoming Thursdays
  for (let i = 0; i < 4; i++) {
    const d = new Date(y, m, now.getDate());
    const diff = (4 - d.getDay() + 7) % 7 || 7;
    d.setDate(d.getDate() + diff + i * 7);
    events.push({
      date: d.toISOString().slice(0, 10),
      title: i === 3 ? 'Monthly F&O Expiry (indicative)' : 'Weekly F&O Expiry',
      category: 'Derivatives',
      note: 'Elevated volumes, gamma/IV effects, and pinning near max OI strikes; verify exact NSE expiry calendar.',
    });
  }
  add(5, 'US Non-Farm Payrolls', 'Global', 'US labour market data; moves US 10Y, DXY, and FII risk appetite.');
  add(13, 'US CPI Inflation', 'Global', 'Major driver of Fed rate expectations, global equities and USD/INR.');
  return events.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 12);
}

export const SOURCE_REGISTRY = [
  { name: 'NSE Official Equity Master', url: 'https://nsearchives.nseindia.com/content/equities/EQUITY_L.csv', role: 'Full main-board equity symbol list, series, ISIN, listing date', status: 'Live snapshot in data/', refresh: '/api/refresh/master' },
  { name: 'NSE SME Equity Master', url: 'https://nsearchives.nseindia.com/emerge/corporates/content/SME_EQUITY_L.csv', role: 'Full SME board symbol list (ST/SM/SO series)', status: 'Live snapshot in data/', refresh: '/api/refresh/master' },
  { name: 'Yahoo Finance NSE Chart API', url: 'https://query1.finance.yahoo.com/v8/finance/chart/SYMBOL.NS', role: 'Daily OHLCV, 52W high/low, live price & volume for all NSE symbols', status: 'Live (6-min cache)', refresh: 'Automatic' },
  { name: 'Yahoo Finance Global Indices/FX', url: 'https://query1.finance.yahoo.com/v8/finance/chart/^NSEI', role: 'NIFTY 50, BANKNIFTY, India VIX, USD/INR, crude, gold, S&P500, US10Y', status: 'Live (6-min cache)', refresh: 'Automatic' },
  { name: 'NSE Bulk & Block Deal Archives', url: 'https://nsearchives.nseindia.com/content/equities/bulk.csv', role: 'Disclosed large trades with client names → institutional footprint', status: 'Live daily CSV', refresh: 'Automatic (12h cache)' },
  { name: 'Fundamentals / Filings', url: 'NSE/BSE filings or licensed vendor', role: 'Quarterly results, ratios, shareholding, governance', status: 'Curated demo for 20 blue chips; connect vendor for full universe', refresh: 'Pluggable adapter' },
  { name: 'Order Book / Market Depth', url: 'Broker or NSE depth feed', role: 'True bid-ask, 5-level depth, delivery %, order-flow sweeps', status: 'Estimated from EOD OHLCV (not live depth)', refresh: 'Pluggable adapter' },
  { name: 'Options Chain / OI / IV / Greeks', url: 'NSE option chain or broker vendor', role: 'PCR, OI build-up, IV rank, max pain, Greeks by strike', status: 'Model in engine; needs vendor', refresh: 'Pluggable adapter' },
  { name: 'News & Earnings Calendar', url: 'News API + exchange calendar', role: 'Earnings dates, management commentary, regulatory/news sentiment', status: 'Indicative calendar; connect feed', refresh: 'Pluggable adapter' },
];

export function interpretMacro(cues) {
  const get = (k) => cues.find(c => c.key === k);
  const notes = [];
  const vix = get('indiaVix')?.value;
  const nifty = get('nifty');
  const usdinr = get('usdinr');
  const crude = get('crude');
  const us10y = get('us10y');

  if (Number.isFinite(vix)) {
    if (vix < 13) notes.push(`India VIX ${vix} (low) — calm regime; suitable for defined-risk directional and premium strategies.`);
    else if (vix > 20) notes.push(`India VIX ${vix} (elevated) — reduce size, widen stops, avoid aggressive intraday.`);
    else notes.push(`India VIX ${vix} (moderate) — normal risk sizing with selective setups.`);
  }
  if (nifty?.changePct !== null && Number.isFinite(nifty?.changePct)) {
    notes.push(`NIFTY 50 ${nifty.changePct >= 0 ? '+' : ''}${nifty.changePct}% — ${nifty.changePct > 0.4 ? 'broad risk appetite supportive' : nifty.changePct < -0.4 ? 'defensive / weak tone' : 'range-bound session'}.`);
  }
  if (usdinr?.changePct !== null && Number.isFinite(usdinr?.changePct)) {
    notes.push(`USD/INR ${usdinr.value} (${usdinr.changePct >= 0 ? '+' : ''}${usdinr.changePct}%) — rupee depreciation tends to help IT/pharma exporters and pressure importers.`);
  }
  if (crude?.changePct !== null && Number.isFinite(crude?.changePct) && Math.abs(crude.changePct) > 1) {
    notes.push(`Crude ${crude.value} (${crude.changePct >= 0 ? '+' : ''}${crude.changePct}%) — watch OMCs, aviation, paints and inflation-linked sectors.`);
  }
  if (us10y?.value !== null && Number.isFinite(us10y?.value)) {
    notes.push(`US 10Y yield ${us10y.value}% — rising global yields pressure high-valuation growth stocks and FII flows.`);
  }
  return notes;
}

export function sectorRotation(enriched) {
  const bySector = new Map();
  for (const s of enriched) {
    if (!bySector.has(s.sector)) bySector.set(s.sector, { sector: s.sector, count: 0, ret1d: 0, ret5d: 0, ret20d: 0, advancers: 0, decliners: 0, aboveEma20: 0 });
    const x = bySector.get(s.sector);
    x.count++;
    x.ret1d += s.changePct || 0;
    x.ret5d += s.ret5d || 0;
    x.ret20d += s.ret20d || 0;
    if ((s.changePct || 0) > 0) x.advancers++; else if ((s.changePct || 0) < 0) x.decliners++;
    if (s.aboveEma20) x.aboveEma20++;
  }
  return [...bySector.values()].map(x => ({
    sector: x.sector,
    stocks: x.count,
    avg1dPct: Number((x.ret1d / x.count).toFixed(2)),
    avg5dPct: Number((x.ret5d / x.count).toFixed(2)),
    avg20dPct: Number((x.ret20d / x.count).toFixed(2)),
    breadthPct: x.count ? Number((x.advancers / x.count * 100).toFixed(0)) : 0,
    aboveEma20Pct: x.count ? Number((x.aboveEma20 / x.count * 100).toFixed(0)) : 0,
  })).filter(x => x.stocks >= 2).sort((a, b) => b.avg20dPct - a.avg20dPct);
}

export function marketBreadth(enriched) {
  const total = enriched.length;
  const advancers = enriched.filter(s => s.changePct > 0).length;
  const decliners = enriched.filter(s => s.changePct < 0).length;
  const above20 = enriched.filter(s => s.aboveEma20).length;
  const above50 = enriched.filter(s => s.ltp > s.ema50).length;
  const above200 = enriched.filter(s => s.above200).length;
  const new20High = enriched.filter(s => s.ltp >= s.high20 * 0.995).length;
  const new20Low = enriched.filter(s => s.ltp <= s.low20 * 1.005).length;
  return {
    total, advancers, decliners, unchanged: total - advancers - decliners,
    advanceDeclineRatio: decliners ? Number((advancers / decliners).toFixed(2)) : advancers,
    breadthPct: total ? Number((advancers / total * 100).toFixed(1)) : 0,
    pctAboveEma20: total ? Number((above20 / total * 100).toFixed(1)) : 0,
    pctAboveEma50: total ? Number((above50 / total * 100).toFixed(1)) : 0,
    pctAboveEma200: total ? Number((above200 / total * 100).toFixed(1)) : 0,
    new20DayHighs: new20High, new20DayLows: new20Low,
    note: total && (advancers / total < 0.4) ? 'Negative breadth: fewer stocks participating; avoid chasing isolated breakouts.' :
      total && (advancers / total > 0.65) ? 'Positive breadth: broad participation supports trend continuation.' : 'Mixed breadth: selective stock picking required.',
  };
}
