import express from 'express';
import cors from 'cors';

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// --- Utilities ---
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const round = (n, d = 2) => Number(Number(n).toFixed(d));
const pct = (n) => round(n * 100, 2);

function sma(values, period) {
  if (values.length < period) return null;
  const slice = values.slice(-period);
  return slice.reduce((a, b) => a + b, 0) / period;
}

function ema(values, period) {
  if (values.length < period) return null;
  const k = 2 / (period + 1);
  let e = sma(values.slice(0, period), period);
  for (let i = period; i < values.length; i++) e = values[i] * k + e * (1 - k);
  return e;
}

function rsi(closes, period = 14) {
  if (closes.length < period + 1) return 50;
  let gains = 0, losses = 0;
  for (let i = closes.length - period; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff; else losses -= diff;
  }
  const avgGain = gains / period;
  const avgLoss = losses / period || 1e-9;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

function atr(highs, lows, closes, period = 14) {
  if (closes.length < period + 1) return (highs.at(-1) - lows.at(-1)) || 1;
  const trs = [];
  for (let i = 1; i < closes.length; i++) {
    const tr = Math.max(
      highs[i] - lows[i],
      Math.abs(highs[i] - closes[i - 1]),
      Math.abs(lows[i] - closes[i - 1])
    );
    trs.push(tr);
  }
  const slice = trs.slice(-period);
  return slice.reduce((a, b) => a + b, 0) / slice.length;
}

function seededRand(seed) {
  let x = Math.sin(seed) * 10000;
  return () => { x = Math.sin(x) * 10000; return x - Math.floor(x); };
}

function makeSeries(base, days, vol, seed) {
  const rand = seededRand(seed);
  let price = base;
  const closes = [], highs = [], lows = [], volumes = [];
  for (let i = 0; i < days; i++) {
    const drift = (rand() - 0.48) * vol;
    const open = price;
    price = Math.max(1, price * (1 + drift));
    const high = Math.max(open, price) * (1 + rand() * vol * 0.6);
    const low = Math.min(open, price) * (1 - rand() * vol * 0.6);
    const volume = Math.round((0.6 + rand() * 0.8) * 1000000);
    closes.push(round(price));
    highs.push(round(high));
    lows.push(round(low));
    volumes.push(volume);
  }
  return { closes, highs, lows, volumes };
}

// --- Mock Indian market data (realistic sample universe) ---
// NOTE: This demo uses built-in sample data so the app runs out of the box.
// In production, replace `loadMarketData()` with live NSE/broker/data-vendor adapters.
const STOCKS = [
  { symbol: 'RELIANCE', name: 'Reliance Industries', sector: 'Energy', base: 2920, mcap: 'Large', pe: 28.4, pb: 2.4, roe: 9.2, roce: 9.8, de: 0.42, revG: 7.5, epsG: 8.1, opm: 17.2, promoter: 50.3, pledge: 0, atrp: 1.6 },
  { symbol: 'HDFCBANK', name: 'HDFC Bank', sector: 'Banking', base: 1525, mcap: 'Large', pe: 19.2, pb: 2.7, roe: 16.5, roce: 6.8, de: 0.0, revG: 18.2, epsG: 16.4, opm: 42.0, promoter: 25.6, pledge: 0, atrp: 1.4 },
  { symbol: 'ICICIBANK', name: 'ICICI Bank', sector: 'Banking', base: 1125, mcap: 'Large', pe: 18.5, pb: 3.2, roe: 17.8, roce: 7.1, de: 0.0, revG: 20.1, epsG: 22.5, opm: 44.5, promoter: 0, pledge: 0, atrp: 1.7 },
  { symbol: 'SBIN', name: 'State Bank of India', sector: 'Banking', base: 835, mcap: 'Large', pe: 10.2, pb: 1.8, roe: 17.3, roce: 6.2, de: 0.0, revG: 15.4, epsG: 21.0, opm: 31.0, promoter: 57.5, pledge: 0, atrp: 1.9 },
  { symbol: 'TCS', name: 'Tata Consultancy Services', sector: 'IT', base: 3920, mcap: 'Large', pe: 30.5, pb: 12.5, roe: 47.2, roce: 58.0, de: 0.0, revG: 6.8, epsG: 9.2, opm: 25.1, promoter: 71.8, pledge: 0.1, atrp: 1.2 },
  { symbol: 'INFY', name: 'Infosys', sector: 'IT', base: 1510, mcap: 'Large', pe: 23.4, pb: 7.2, roe: 31.8, roce: 40.1, de: 0.0, revG: 5.5, epsG: 8.0, opm: 21.0, promoter: 14.6, pledge: 0, atrp: 1.6 },
  { symbol: 'LT', name: 'Larsen & Toubro', sector: 'Capital Goods', base: 3650, mcap: 'Large', pe: 34.0, pb: 5.1, roe: 15.2, roce: 16.4, de: 0.35, revG: 17.5, epsG: 19.2, opm: 10.5, promoter: 0, pledge: 0, atrp: 1.8 },
  { symbol: 'AXISBANK', name: 'Axis Bank', sector: 'Banking', base: 1185, mcap: 'Large', pe: 13.1, pb: 2.2, roe: 18.0, roce: 6.5, de: 0.0, revG: 16.2, epsG: 14.8, opm: 36.0, promoter: 8.2, pledge: 0, atrp: 1.8 },
  { symbol: 'ITC', name: 'ITC', sector: 'FMCG', base: 435, mcap: 'Large', pe: 25.8, pb: 7.6, roe: 28.5, roce: 35.0, de: 0.0, revG: 7.2, epsG: 10.5, opm: 34.5, promoter: 0, pledge: 0, atrp: 1.1 },
  { symbol: 'BHARTIARTL', name: 'Bharti Airtel', sector: 'Telecom', base: 1285, mcap: 'Large', pe: 32.0, pb: 6.8, roe: 15.4, roce: 12.2, de: 1.4, revG: 12.0, epsG: 28.0, opm: 52.0, promoter: 53.1, pledge: 0, atrp: 1.5 },
  { symbol: 'SUNPHARMA', name: 'Sun Pharma', sector: 'Pharma', base: 1540, mcap: 'Large', pe: 35.0, pb: 5.5, roe: 16.8, roce: 18.5, de: 0.05, revG: 10.5, epsG: 14.0, opm: 27.0, promoter: 54.5, pledge: 0.5, atrp: 1.3 },
  { symbol: 'TATAMOTORS', name: 'Tata Motors', sector: 'Auto', base: 985, mcap: 'Large', pe: 9.8, pb: 3.8, roe: 48.0, roce: 18.0, de: 0.6, revG: 24.0, epsG: 55.0, opm: 13.5, promoter: 46.4, pledge: 0.9, atrp: 2.4 },
  { symbol: 'MARUTI', name: 'Maruti Suzuki', sector: 'Auto', base: 12750, mcap: 'Large', pe: 26.0, pb: 4.2, roe: 17.5, roce: 22.0, de: 0.0, revG: 14.2, epsG: 18.0, opm: 12.0, promoter: 58.2, pledge: 0, atrp: 1.5 },
  { symbol: 'TITAN', name: 'Titan Company', sector: 'Consumer', base: 3450, mcap: 'Large', pe: 88.0, pb: 24.0, roe: 32.0, roce: 28.0, de: 0.6, revG: 22.0, epsG: 16.5, opm: 11.2, promoter: 52.9, pledge: 0, atrp: 1.7 },
  { symbol: 'ADANIENT', name: 'Adani Enterprises', sector: 'Conglomerate', base: 3180, mcap: 'Large', pe: 95.0, pb: 8.5, roe: 9.5, roce: 10.2, de: 1.8, revG: 26.0, epsG: 30.0, opm: 9.0, promoter: 74.7, pledge: 2.0, atrp: 2.8 },
  { symbol: 'HINDUNILVR', name: 'Hindustan Unilever', sector: 'FMCG', base: 2380, mcap: 'Large', pe: 52.0, pb: 11.0, roe: 20.5, roce: 24.0, de: 0.0, revG: 4.2, epsG: 3.5, opm: 23.0, promoter: 61.9, pledge: 0, atrp: 1.2 },
  { symbol: 'BAJFINANCE', name: 'Bajaj Finance', sector: 'NBFC', base: 6950, mcap: 'Large', pe: 30.5, pb: 6.2, roe: 22.0, roce: 6.0, de: 0.0, revG: 28.0, epsG: 24.0, opm: 46.0, promoter: 54.7, pledge: 0, atrp: 2.0 },
  { symbol: 'NTPC', name: 'NTPC', sector: 'Power', base: 365, mcap: 'Large', pe: 17.5, pb: 2.0, roe: 12.5, roce: 9.0, de: 1.3, revG: 6.0, epsG: 9.0, opm: 28.0, promoter: 51.1, pledge: 0, atrp: 1.9 },
  { symbol: 'POWERGRID', name: 'Power Grid', sector: 'Power', base: 295, mcap: 'Large', pe: 18.0, pb: 3.2, roe: 18.0, roce: 11.0, de: 1.4, revG: 4.5, epsG: 6.0, opm: 52.0, promoter: 51.3, pledge: 0, atrp: 1.7 },
  { symbol: 'ASIANPAINT', name: 'Asian Paints', sector: 'Consumer', base: 2860, mcap: 'Large', pe: 50.0, pb: 13.5, roe: 28.0, roce: 34.0, de: 0.03, revG: 5.0, epsG: 7.5, opm: 18.0, promoter: 52.6, pledge: 4.8, atrp: 1.5 }
];

const INDEX_SERIES = makeSeries(23500, 260, 0.008, 42);
const VIX_SERIES = makeSeries(13.5, 260, 0.03, 99);

function enrichStock(s, idx) {
  const series = makeSeries(s.base, 260, s.atrp / 100, idx * 101 + 7);
  const closes = series.closes;
  const last = closes.at(-1);
  const prev = closes.at(-2);
  const change = last - prev;
  const changePct = (change / prev) * 100;
  const ema20 = ema(closes, 20);
  const ema50 = ema(closes, 50);
  const ema200 = ema(closes, 200);
  const rsi14 = rsi(closes, 14);
  const atr14 = atr(series.highs, series.lows, closes, 14);
  const vol = series.volumes.at(-1);
  const avgVol = series.volumes.slice(-20).reduce((a, b) => a + b, 0) / 20;
  const volRatio = vol / avgVol;
  const high20 = Math.max(...closes.slice(-20));
  const low20 = Math.min(...closes.slice(-20));
  const high52 = Math.max(...closes);
  const low52 = Math.min(...closes);
  const above200 = last > ema200;
  const trend = ema20 > ema50 && ema50 > ema200 ? 'Uptrend' : (ema20 < ema50 && ema50 < ema200 ? 'Downtrend' : 'Sideways');
  return { ...s, series, ltp: round(last), change: round(change), changePct: round(changePct), ema20: round(ema20), ema50: round(ema50), ema200: round(ema200), rsi14: round(rsi14, 1), atr14: round(atr14), vol, avgVol: Math.round(avgVol), volRatio: round(volRatio), high20, low20, high52, low52, above200, trend };
}

function computeFundamentalScore(s) {
  let score = 50;
  // Profitability
  score += clamp((s.roe - 15) * 1.2, -10, 12);
  score += clamp((s.roce - 12) * 0.8, -8, 10);
  score += clamp((s.opm - 15) * 0.4, -6, 8);
  // Growth
  score += clamp((s.revG - 10) * 0.6, -8, 10);
  score += clamp((s.epsG - 10) * 0.6, -8, 10);
  // Balance sheet / governance
  score -= clamp(s.de * 8, 0, 15);
  score -= clamp(s.pledge * 2, 0, 10);
  if (s.promoter > 40) score += 3;
  // Valuation sanity (sector-agnostic rough penalty for extremes)
  if (s.pe > 80) score -= 8; else if (s.pe < 40 && s.pe > 0) score += 3;
  const redFlags = [];
  if (s.de > 1.5) redFlags.push('High debt/equity');
  if (s.pledge > 20) redFlags.push('High promoter pledge');
  if (s.epsG < -5) redFlags.push('Negative earnings growth');
  if (s.roe < 8) redFlags.push('Weak ROE');
  return { score: round(clamp(score, 0, 100)), redFlags };
}

function computeTechnicalScore(s) {
  let score = 50;
  if (s.trend === 'Uptrend') score += 18; else if (s.trend === 'Downtrend') score -= 15;
  if (s.ltp > s.ema20) score += 6; else score -= 4;
  if (s.ltp > s.ema50) score += 5; else score -= 4;
  if (s.above200) score += 6; else score -= 8;
  // RSI sweet spot
  if (s.rsi14 >= 55 && s.rsi14 <= 68) score += 10;
  else if (s.rsi14 > 75) score -= 6;
  else if (s.rsi14 < 35) score -= 5;
  // Volume / breakout proximity
  if (s.volRatio > 1.2) score += 6;
  if (s.ltp >= s.high20 * 0.995) score += 8; // near breakout
  if (s.ltp <= s.low20 * 1.01) score -= 6;
  const setup = s.ltp >= s.high20 * 0.995 && s.trend !== 'Downtrend' ? 'Breakout'
    : (s.ltp > s.ema20 && s.trend === 'Uptrend' ? 'Pullback in uptrend'
    : (s.trend === 'Downtrend' ? 'Weak/avoid' : 'Range'));
  return { score: round(clamp(score, 0, 100)), setup };
}

function computeSentimentScore(s) {
  // Demo sentiment derived from momentum + news proxy (deterministic)
  let sent = 0;
  if (s.changePct > 1) sent += 0.25;
  else if (s.changePct < -1) sent -= 0.25;
  if (s.volRatio > 1.5 && s.changePct > 0) sent += 0.2;
  if (s.trend === 'Uptrend') sent += 0.15; else if (s.trend === 'Downtrend') sent -= 0.15;
  sent = clamp(sent, -1, 1);
  const label = sent > 0.2 ? 'Positive' : sent < -0.2 ? 'Negative' : 'Neutral';
  return { score: round(sent, 2), label };
}

function riskQuality(s, fundamental, technical) {
  let score = 70;
  score -= clamp((s.atrp - 1.5) * 10, -5, 20);
  if (!s.above200) score -= 10;
  if (fundamental.redFlags.length) score -= fundamental.redFlags.length * 8;
  if (technical.setup === 'Weak/avoid') score -= 15;
  return round(clamp(score, 0, 100));
}

function relativeStrength(s, indexChangePct) {
  const rs = s.changePct - indexChangePct;
  return round(clamp(50 + rs * 15, 0, 100));
}

// --- Recommendation builders ---
function buildStockPick(s, regime, indexChangePct) {
  const fundamental = computeFundamentalScore(s);
  const technical = computeTechnicalScore(s);
  const sentiment = computeSentimentScore(s);
  const rs = relativeStrength(s, indexChangePct);
  const risk = riskQuality(s, fundamental, technical);

  const stockScore = round(
    0.40 * fundamental.score +
    0.25 * technical.score +
    0.15 * ((sentiment.score + 1) * 50) +
    0.10 * rs +
    0.10 * risk
  );

  let action = 'WATCH';
  if (fundamental.redFlags.length >= 2 || risk < 35) action = 'AVOID';
  else if (stockScore >= 70 && fundamental.score >= 60 && technical.score >= 55 && s.trend === 'Uptrend') action = 'BUY';
  else if (stockScore >= 60 && fundamental.score >= 55) action = 'ACCUMULATE';

  const regimeAdj = regime.label === 'Risk-off' ? -8 : regime.label === 'Risk-on' ? 4 : 0;
  const confidence = round(clamp(stockScore + regimeAdj, 0, 100));

  const entryLow = round(s.ltp * 0.995);
  const entryHigh = round(s.ltp * 1.01);
  const stop = round(Math.min(s.ltp - s.atr14 * 1.8, s.low20 * 0.99));
  const riskPerShare = Math.max(1, s.ltp - stop);
  const t1 = round(s.ltp + riskPerShare * 2);
  const t2 = round(s.ltp + riskPerShare * 3.2);
  const capitalPct = action === 'BUY' ? (confidence >= 75 ? 1.0 : 0.75) : action === 'ACCUMULATE' ? 0.5 : 0;
  const maxLossPct = round(capitalPct * ((s.ltp - stop) / s.ltp) * 100, 2);

  const reasons = [];
  if (s.roe >= 15) reasons.push(`Healthy ROE ${s.roe}%`);
  if (s.revG >= 10) reasons.push(`Revenue growth ${s.revG}%`);
  if (s.trend === 'Uptrend') reasons.push('Price in uptrend (EMA20>50>200)');
  if (s.ltp >= s.high20 * 0.995) reasons.push('Near 20-day breakout zone');
  if (s.volRatio > 1.2) reasons.push(`Volume ${s.volRatio}x 20D avg`);
  if (sentiment.score > 0.15) reasons.push('Positive momentum/sentiment');

  const risks = [];
  if (fundamental.redFlags.length) risks.push(...fundamental.redFlags);
  if (s.rsi14 > 72) risks.push('RSI elevated (overbought risk)');
  if (regime.label === 'Risk-off') risks.push('Market regime is risk-off');
  if (s.de > 1) risks.push('Leverage above comfort zone');
  if (risks.length === 0) risks.push('Earnings/event risk; use stop-loss');

  return {
    symbol: s.symbol, name: s.name, sector: s.sector, mcap: s.mcap,
    ltp: s.ltp, change: s.change, changePct: s.changePct,
    action, horizon: 'Swing/Positional (2-8 weeks)',
    confidence, stockScore,
    scores: { fundamental: fundamental.score, technical: technical.score, sentiment: sentiment.score, relativeStrength: rs, risk },
    setup: technical.setup,
    reasons: reasons.slice(0, 4),
    risks: risks.slice(0, 4),
    plan: { entry: [entryLow, entryHigh], stop, targets: [t1, t2], rr: '1:2 to 1:3' },
    position: { capitalPct, maxLossPct },
    metrics: { pe: s.pe, roe: s.roe, roce: s.roce, de: s.de, revG: s.revG, epsG: s.epsG, rsi14: s.rsi14, atr14: s.atr14, trend: s.trend, above200: s.above200 },
    flags: fundamental.redFlags
  };
}

function buildIntradayPick(s, regime, indexChangePct) {
  const technical = computeTechnicalScore(s);
  const sentiment = computeSentimentScore(s);
  const rs = relativeStrength(s, indexChangePct);
  const atrPct = (s.atr14 / s.ltp) * 100;
  const liquidityOk = s.avgVol * s.ltp >= 50_00_00_000; // ~50 Cr traded value proxy
  const spreadOk = true; // demo assumption for liquid NSE names

  // Setup detection
  let side = 'NO TRADE';
  let setup = 'No clear setup';
  const vwapProxy = round((s.high20 + s.low20 + s.ltp) / 3); // demo VWAP proxy
  const orHigh = round(s.ltp * (1 + s.atrp / 200));
  const orLow = round(s.ltp * (1 - s.atrp / 200));

  if (s.trend === 'Uptrend' && s.ltp > vwapProxy && s.rsi14 >= 52 && s.rsi14 <= 70 && indexChangePct > -0.5) {
    side = 'LONG';
    setup = s.ltp >= s.high20 * 0.997 ? 'Opening Range / Breakout continuation' : 'VWAP pullback (trend)';
  } else if (s.trend === 'Downtrend' && s.ltp < vwapProxy && s.rsi14 <= 48 && s.rsi14 >= 30 && indexChangePct < 0.5) {
    side = 'SHORT';
    setup = 'Breakdown / VWAP rejection';
  } else if (s.trend === 'Sideways' && Math.abs(s.ltp - vwapProxy) / vwapProxy < 0.003 && s.rsi14 > 45 && s.rsi14 < 55) {
    side = 'NO TRADE';
    setup = 'Choppy/range - avoid';
  }

  const setupQuality = side === 'NO TRADE' ? 30 : (technical.score >= 65 ? 80 : 60);
  const liqScore = liquidityOk ? 85 : 30;
  const volMom = clamp(40 + (s.volRatio - 1) * 30 + Math.abs(s.changePct) * 5, 0, 100);
  const indexAlign = side === 'LONG' ? clamp(50 + indexChangePct * 20, 0, 100) : side === 'SHORT' ? clamp(50 - indexChangePct * 20, 0, 100) : 50;
  const rrScore = 70; // target based on ATR gives >=1:2 in this design

  const score = round(0.30 * setupQuality + 0.20 * liqScore + 0.20 * volMom + 0.15 * indexAlign + 0.15 * rrScore);

  const entry = s.ltp;
  let stop, t1, t2;
  if (side === 'LONG') {
    stop = round(Math.max(entry - s.atr14 * 0.9, orLow));
    const risk = entry - stop;
    t1 = round(entry + risk * 1.5);
    t2 = round(entry + risk * 2.2);
  } else if (side === 'SHORT') {
    stop = round(Math.min(entry + s.atr14 * 0.9, orHigh));
    const risk = stop - entry;
    t1 = round(entry - risk * 1.5);
    t2 = round(entry - risk * 2.2);
  } else {
    stop = null; t1 = null; t2 = null;
  }

  const riskPerShare = stop ? Math.abs(entry - stop) : 0;
  const capital = 200000; // reference capital for qty example
  const maxRiskAmount = round(capital * 0.005); // 0.5% per trade
  const qty = riskPerShare > 0 ? Math.floor(maxRiskAmount / riskPerShare) : 0;

  const reasons = [];
  if (liquidityOk) reasons.push('Liquid (sufficient traded value)');
  if (s.volRatio > 1.1) reasons.push(`Volume expansion ${s.volRatio}x`);
  if (side === 'LONG' && indexChangePct >= 0) reasons.push('Index alignment supportive');
  if (side === 'SHORT' && indexChangePct <= 0) reasons.push('Index alignment supportive');
  if (atrPct >= 1.2) reasons.push(`Adequate ATR (${round(atrPct,2)}%)`);

  const avoid = [];
  if (!liquidityOk) avoid.push('Low liquidity');
  if (regime.label === 'Risk-off') avoid.push('Risk-off regime: reduce size');
  if (atrPct < 0.8) avoid.push('Low volatility, poor intraday range');
  if (side === 'NO TRADE') avoid.push('No edge / choppy structure');

  return {
    symbol: s.symbol, name: s.name, sector: s.sector, ltp: s.ltp, changePct: s.changePct,
    side, setup, score: round(clamp(score, 0, 100)),
    confidence: round(clamp(score + (regime.label === 'Risk-off' ? -10 : 0), 0, 100)),
    entry, stop, targets: [t1, t2].filter(Boolean),
    rr: side === 'NO TRADE' ? '-' : '1:1.5 to 1:2.2',
    qty, maxRiskAmount, capitalRef: capital,
    timeWindow: '09:20-14:45 IST (avoid first 5 min & last 15 min)',
    indicators: { vwapProxy, orHigh, orLow, rsi14: s.rsi14, atr14: s.atr14, volRatio: s.volRatio, trend: s.trend },
    reasons: reasons.slice(0, 4),
    notes: avoid.slice(0, 4)
  };
}

function buildOptionPick(s, regime) {
  const technical = computeTechnicalScore(s);
  const sentiment = computeSentimentScore(s);
  const bias = technical.score >= 60 && s.trend === 'Uptrend' ? 'Bullish'
    : technical.score <= 40 && s.trend === 'Downtrend' ? 'Bearish' : 'Neutral';

  // Demo IV/IVR based on ATR and recent move (placeholder for real option-chain IV)
  const iv = round(clamp(12 + s.atrp * 4 + Math.abs(s.changePct) * 1.5, 10, 45), 1);
  const ivRank = round(clamp((iv - 12) / (35 - 12) * 100, 5, 95), 0);
  const ivEnv = ivRank >= 55 ? 'High/Falling candidate' : 'Low/Rising candidate';
  const eventRisk = ['TITAN','TCS','INFY','HDFCBANK','ICICIBANK','RELIANCE'].includes(s.symbol) ? 'Check earnings/result calendar before entry' : 'Check major news/events before entry';

  let strategy, legs, thesis, maxProfit, maxLoss, breakeven, exit;
  const spot = s.ltp;
  const step = spot > 2000 ? 50 : spot > 1000 ? 20 : spot > 300 ? 10 : 5;
  const atm = Math.round(spot / step) * step;
  const expiry = nextWeeklyExpiry();

  if (bias === 'Bullish' && ivRank < 55) {
    strategy = 'Bull Call Debit Spread';
    const buy = atm;
    const sell = atm + step * 2;
    const debit = round(spot * 0.012, 1);
    legs = [
      { action: 'BUY', type: 'CE', strike: buy, expiry, delta: 0.52 },
      { action: 'SELL', type: 'CE', strike: sell, expiry, delta: 0.28 }
    ];
    maxProfit = round((sell - buy - debit) * lotSize(s.symbol), 0);
    maxLoss = round(debit * lotSize(s.symbol), 0);
    breakeven = `${buy + debit}`;
    thesis = 'Uptrend with moderate IV; defined-risk directional debit spread.';
    exit = 'Target 50-70% of max profit, stop at 40-50% of debit loss, or exit 1 day before expiry.';
  } else if (bias === 'Bullish' && ivRank >= 55) {
    strategy = 'Bull Put Credit Spread';
    const sell = atm - step * 1;
    const buy = atm - step * 3;
    const credit = round(spot * 0.008, 1);
    legs = [
      { action: 'SELL', type: 'PE', strike: sell, expiry, delta: 0.28 },
      { action: 'BUY', type: 'PE', strike: buy, expiry, delta: 0.12 }
    ];
    maxProfit = round(credit * lotSize(s.symbol), 0);
    maxLoss = round(((sell - buy) - credit) * lotSize(s.symbol), 0);
    breakeven = `${sell - credit}`;
    thesis = 'Bullish bias with richer IV; collect premium with defined risk.';
    exit = 'Book at 50% of max profit or if spot closes below short strike; time exit before expiry.';
  } else if (bias === 'Bearish' && ivRank < 55) {
    strategy = 'Bear Put Debit Spread';
    const buy = atm;
    const sell = atm - step * 2;
    const debit = round(spot * 0.012, 1);
    legs = [
      { action: 'BUY', type: 'PE', strike: buy, expiry, delta: -0.52 },
      { action: 'SELL', type: 'PE', strike: sell, expiry, delta: -0.28 }
    ];
    maxProfit = round((buy - sell - debit) * lotSize(s.symbol), 0);
    maxLoss = round(debit * lotSize(s.symbol), 0);
    breakeven = `${buy - debit}`;
    thesis = 'Downtrend setup; defined-risk bearish spread.';
    exit = 'Target 50-70% of max profit, stop at 40-50% of debit loss.';
  } else if (bias === 'Bearish' && ivRank >= 55) {
    strategy = 'Bear Call Credit Spread';
    const sell = atm + step * 1;
    const buy = atm + step * 3;
    const credit = round(spot * 0.008, 1);
    legs = [
      { action: 'SELL', type: 'CE', strike: sell, expiry, delta: 0.28 },
      { action: 'BUY', type: 'CE', strike: buy, expiry, delta: 0.12 }
    ];
    maxProfit = round(credit * lotSize(s.symbol), 0);
    maxLoss = round(((buy - sell) - credit) * lotSize(s.symbol), 0);
    breakeven = `${sell + credit}`;
    thesis = 'Bearish bias with richer IV; defined-risk call credit spread.';
    exit = 'Book at 50% of max profit or if spot closes above short strike.';
  } else {
    strategy = 'Iron Condor (Defined Risk, Advanced)';
    const sellPut = atm - step * 2;
    const buyPut = atm - step * 4;
    const sellCall = atm + step * 2;
    const buyCall = atm + step * 4;
    const credit = round(spot * 0.01, 1);
    legs = [
      { action: 'SELL', type: 'PE', strike: sellPut, expiry, delta: -0.2 },
      { action: 'BUY', type: 'PE', strike: buyPut, expiry, delta: -0.08 },
      { action: 'SELL', type: 'CE', strike: sellCall, expiry, delta: 0.2 },
      { action: 'BUY', type: 'CE', strike: buyCall, expiry, delta: 0.08 }
    ];
    maxProfit = round(credit * lotSize(s.symbol), 0);
    maxLoss = round(((step * 2) - credit) * lotSize(s.symbol), 0);
    breakeven = `${sellPut - credit} / ${sellCall + credit}`;
    thesis = 'Neutral/range bias; premium-selling only when IV is adequate and risk is defined.';
    exit = 'Book at 40-50% profit, exit on tested side breach, or 2 days before expiry.';
  }

  const confidence = round(clamp(50 + (technical.score - 50) * 0.6 + (bias === 'Neutral' ? -5 : 8) + (regime.label === 'Risk-off' ? -8 : 0), 0, 100));

  return {
    symbol: s.symbol, name: s.name, ltp: spot, bias, strategy, expiry,
    iv, ivRank, ivEnv,
    legs, lotSize: lotSize(s.symbol),
    maxProfit, maxLoss, breakeven,
    thesis, exit, eventRisk,
    confidence,
    greeksNote: 'Greeks shown as indicative leg deltas; use live option chain before execution.',
    riskRules: ['Defined risk only', 'Max 0.5-1% capital at risk', 'Avoid illiquid strikes (wide bid-ask)', 'No naked short options']
  };
}

function lotSize(symbol) {
  // demo lot sizes (approx/placeholder). In production fetch from NSE instrument master.
  const map = { RELIANCE: 250, HDFCBANK: 550, ICICIBANK: 700, SBIN: 750, TCS: 175, INFY: 400, LT: 150, AXISBANK: 625, ITC: 1600, BHARTIARTL: 475, SUNPHARMA: 350, TATAMOTORS: 550, MARUTI: 50, TITAN: 175, ADANIENT: 300, HINDUNILVR: 300, BAJFINANCE: 125, NTPC: 1500, POWERGRID: 1800, ASIANPAINT: 200 };
  return map[symbol] || 100;
}

function nextWeeklyExpiry() {
  // return upcoming Thursday label (demo)
  const now = new Date();
  const day = now.getDay(); // 0 Sun ... 4 Thu
  const diff = (4 - day + 7) % 7 || 7;
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff);
  return d.toISOString().slice(0, 10) + ' (Thu, demo)';
}

function getRegime() {
  const n = INDEX_SERIES.closes.length;
  const last = INDEX_SERIES.closes[n - 1];
  const prev = INDEX_SERIES.closes[n - 2];
  const ema50 = ema(INDEX_SERIES.closes, 50);
  const ema200 = ema(INDEX_SERIES.closes, 200);
  const changePct = ((last - prev) / prev) * 100;
  const vix = VIX_SERIES.closes.at(-1);

  let label = 'Neutral';
  if (last > ema50 && ema50 > ema200 && vix < 16) label = 'Risk-on';
  else if (last < ema50 || vix > 20) label = 'Risk-off';

  const riskMultiplier = label === 'Risk-on' ? 1.0 : label === 'Neutral' ? 0.7 : 0.4;
  const note = label === 'Risk-on'
    ? 'Trend supportive, volatility contained. Normal position sizing.'
    : label === 'Neutral'
      ? 'Mixed signals. Use reduced size and selective setups.'
      : 'Weak/volatile regime. Cut size, prefer defined-risk trades, avoid overtrading.';

  return { label, riskMultiplier, index: { name: 'NIFTY 50 (demo)', value: round(last), changePct: round(changePct) }, vix: round(vix, 2), ema50: round(ema50), ema200: round(ema200), note };
}

function loadMarketData() {
  const regime = getRegime();
  const stocks = STOCKS.map(enrichStock);
  return { regime, stocks };
}

// --- API ---
app.get('/api/health', (req, res) => res.json({ ok: true, market: 'India (NSE demo)', ts: new Date().toISOString() }));

app.get('/api/market/regime', (req, res) => {
  const { regime } = loadMarketData();
  res.json(regime);
});

app.get('/api/recommendations/stocks', (req, res) => {
  const { regime, stocks } = loadMarketData();
  const picks = stocks.map(s => buildStockPick(s, regime, regime.index.changePct));
  const actionRank = { BUY: 4, ACCUMULATE: 3, WATCH: 2, AVOID: 1 };
  picks.sort((a, b) => (actionRank[b.action] - actionRank[a.action]) || (b.confidence - a.confidence));
  res.json({
    asOf: new Date().toISOString(),
    market: 'India (NSE universe - demo data)',
    regime,
    disclaimer: 'Educational/demo output. Not SEBI-registered investment advice. Verify with live data before trading.',
    summary: {
      buy: picks.filter(p => p.action === 'BUY').length,
      accumulate: picks.filter(p => p.action === 'ACCUMULATE').length,
      watch: picks.filter(p => p.action === 'WATCH').length,
      avoid: picks.filter(p => p.action === 'AVOID').length,
    },
    picks
  });
});

app.get('/api/recommendations/intraday', (req, res) => {
  const { regime, stocks } = loadMarketData();
  const picks = stocks
    .map(s => buildIntradayPick(s, regime, regime.index.changePct))
    .sort((a, b) => b.score - a.score);
  res.json({
    asOf: new Date().toISOString(),
    market: 'India (NSE intraday - demo data)',
    regime,
    disclaimer: 'Intraday is high risk. Use strict stop-loss, position sizing, and daily max-loss limits.',
    rules: {
      maxRiskPerTradePct: 0.5,
      maxDailyLossPct: 2.0,
      minRiskReward: 1.5,
      noTradeConditions: ['Major news/event pending', 'Wide spread/illiquid', 'Daily loss limit hit', 'Choppy market']
    },
    picks
  });
});

app.get('/api/recommendations/options', (req, res) => {
  const { regime, stocks } = loadMarketData();
  // focus on liquid F&O-style names for demo
  const fno = stocks.filter(s => ['RELIANCE','HDFCBANK','ICICIBANK','SBIN','TCS','INFY','LT','AXISBANK','ITC','BHARTIARTL','SUNPHARMA','TATAMOTORS','MARUTI','TITAN','BAJFINANCE','NIFTY'].includes(s.symbol) || true).slice(0, 12);
  const picks = fno.map(s => buildOptionPick(s, regime)).sort((a, b) => b.confidence - a.confidence);
  res.json({
    asOf: new Date().toISOString(),
    market: 'India (NSE F&O - demo data)',
    regime,
    disclaimer: 'Options carry significant risk. This is demo/educational output, not investment advice. Use live option chain, IV, Greeks, and costs before trading.',
    notes: [
      'Prefer defined-risk strategies (spreads) over naked selling.',
      'Avoid holding short options through major events unless planned.',
      'Check liquidity: tight bid-ask, adequate OI/volume.'
    ],
    picks
  });
});

app.get('/api/analysis/:symbol', (req, res) => {
  const { regime, stocks } = loadMarketData();
  const s = stocks.find(x => x.symbol.toUpperCase() === req.params.symbol.toUpperCase());
  if (!s) return res.status(404).json({ error: 'Symbol not found in demo universe' });
  res.json({
    asOf: new Date().toISOString(),
    symbol: s.symbol,
    stock: buildStockPick(s, regime, regime.index.changePct),
    intraday: buildIntradayPick(s, regime, regime.index.changePct),
    options: buildOptionPick(s, regime)
  });
});

app.listen(PORT, () => {
  console.log(`MarketSense India server running on http://localhost:${PORT}`);
});
