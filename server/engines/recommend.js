import { clamp, round, cleanSeries, ema, rsi, atr, vwapApprox } from './indicators.js';
import { analyzeLiquidity } from './liquidity.js';
import { analyzeSmartMoney } from './smartMoney.js';

// Curated fundamentals for 20 blue chips (demo values; replace with filings/vendor for full universe)
export const CURATED_FUNDAMENTALS = {
  RELIANCE: { pe: 28.4, pb: 2.4, roe: 9.2, roce: 9.8, de: 0.42, revG: 7.5, epsG: 8.1, opm: 17.2, promoter: 50.3, pledge: 0 },
  HDFCBANK: { pe: 19.2, pb: 2.7, roe: 16.5, roce: 6.8, de: 0.0, revG: 18.2, epsG: 16.4, opm: 42.0, promoter: 25.6, pledge: 0 },
  ICICIBANK: { pe: 18.5, pb: 3.2, roe: 17.8, roce: 7.1, de: 0.0, revG: 20.1, epsG: 22.5, opm: 44.5, promoter: 0, pledge: 0 },
  SBIN: { pe: 10.2, pb: 1.8, roe: 17.3, roce: 6.2, de: 0.0, revG: 15.4, epsG: 21.0, opm: 31.0, promoter: 57.5, pledge: 0 },
  TCS: { pe: 30.5, pb: 12.5, roe: 47.2, roce: 58.0, de: 0.0, revG: 6.8, epsG: 9.2, opm: 25.1, promoter: 71.8, pledge: 0.1 },
  INFY: { pe: 23.4, pb: 7.2, roe: 31.8, roce: 40.1, de: 0.0, revG: 5.5, epsG: 8.0, opm: 21.0, promoter: 14.6, pledge: 0 },
  LT: { pe: 34.0, pb: 5.1, roe: 15.2, roce: 16.4, de: 0.35, revG: 17.5, epsG: 19.2, opm: 10.5, promoter: 0, pledge: 0 },
  AXISBANK: { pe: 13.1, pb: 2.2, roe: 18.0, roce: 6.5, de: 0.0, revG: 16.2, epsG: 14.8, opm: 36.0, promoter: 8.2, pledge: 0 },
  ITC: { pe: 25.8, pb: 7.6, roe: 28.5, roce: 35.0, de: 0.0, revG: 7.2, epsG: 10.5, opm: 34.5, promoter: 0, pledge: 0 },
  BHARTIARTL: { pe: 32.0, pb: 6.8, roe: 15.4, roce: 12.2, de: 1.4, revG: 12.0, epsG: 28.0, opm: 52.0, promoter: 53.1, pledge: 0 },
  SUNPHARMA: { pe: 35.0, pb: 5.5, roe: 16.8, roce: 18.5, de: 0.05, revG: 10.5, epsG: 14.0, opm: 27.0, promoter: 54.5, pledge: 0.5 },
  TATAMOTORS: { pe: 9.8, pb: 3.8, roe: 48.0, roce: 18.0, de: 0.6, revG: 24.0, epsG: 55.0, opm: 13.5, promoter: 46.4, pledge: 0.9 },
  MARUTI: { pe: 26.0, pb: 4.2, roe: 17.5, roce: 22.0, de: 0.0, revG: 14.2, epsG: 18.0, opm: 12.0, promoter: 58.2, pledge: 0 },
  TITAN: { pe: 88.0, pb: 24.0, roe: 32.0, roce: 28.0, de: 0.6, revG: 22.0, epsG: 16.5, opm: 11.2, promoter: 52.9, pledge: 0 },
  ADANIENT: { pe: 95.0, pb: 8.5, roe: 9.5, roce: 10.2, de: 1.8, revG: 26.0, epsG: 30.0, opm: 9.0, promoter: 74.7, pledge: 2.0 },
  HINDUNILVR: { pe: 52.0, pb: 11.0, roe: 20.5, roce: 24.0, de: 0.0, revG: 4.2, epsG: 3.5, opm: 23.0, promoter: 61.9, pledge: 0 },
  BAJFINANCE: { pe: 30.5, pb: 6.2, roe: 22.0, roce: 6.0, de: 0.0, revG: 28.0, epsG: 24.0, opm: 46.0, promoter: 54.7, pledge: 0 },
  NTPC: { pe: 17.5, pb: 2.0, roe: 12.5, roce: 9.0, de: 1.3, revG: 6.0, epsG: 9.0, opm: 28.0, promoter: 51.1, pledge: 0 },
  POWERGRID: { pe: 18.0, pb: 3.2, roe: 18.0, roce: 11.0, de: 1.4, revG: 4.5, epsG: 6.0, opm: 52.0, promoter: 51.3, pledge: 0 },
  ASIANPAINT: { pe: 50.0, pb: 13.5, roe: 28.0, roce: 34.0, de: 0.03, revG: 5.0, epsG: 7.5, opm: 18.0, promoter: 52.6, pledge: 4.8 },
};

export function fundamentalMetrics(symbol) {
  return CURATED_FUNDAMENTALS[String(symbol || '').toUpperCase().replace('-', '')] || null;
}

export function computeFundamentalScore(f) {
  if (!f) return null;
  let score = 50;
  score += clamp((f.roe - 15) * 1.2, -10, 12);
  score += clamp((f.roce - 12) * 0.8, -8, 10);
  score += clamp((f.opm - 15) * 0.4, -6, 8);
  score += clamp((f.revG - 10) * 0.6, -8, 10);
  score += clamp((f.epsG - 10) * 0.6, -8, 10);
  score -= clamp(f.de * 8, 0, 15);
  score -= clamp(f.pledge * 2, 0, 10);
  if (f.promoter > 40) score += 3;
  if (f.pe > 80) score -= 8; else if (f.pe < 40 && f.pe > 0) score += 3;
  const redFlags = [];
  if (f.de > 1.5) redFlags.push('High debt/equity');
  if (f.pledge > 20) redFlags.push('High promoter pledge');
  if (f.epsG < -5) redFlags.push('Negative earnings growth');
  if (f.roe < 8) redFlags.push('Weak ROE');
  return { score: round(clamp(score, 0, 100)), redFlags };
}

export function buildFundamentalMandate(f, s) {
  if (!f) {
    return {
      status: 'UNVERIFIED',
      verdict: 'MANDATORY FUNDAMENTALS PENDING',
      action: 'NO BUY (until verified)',
      quality: null, valuation: null, safety: null, growth: null,
      summary: 'Verified fundamentals are not connected for this symbol. Do not commit capital positionally until results, balance sheet, shareholding and valuation are verified from filings or a licensed vendor.',
      positives: [],
      concerns: ['ROE/ROCE, debt, cash flow, promoter pledge and valuation are unverified'],
      checklist: ['Read latest quarterly/annual results and management commentary', 'Check balance sheet (debt, interest coverage, cash flow)', 'Check shareholding (promoter pledge, FII/DII change)', 'Compare P/E, EV/EBITDA and PEG vs sector peers and own 5Y median'],
      gates: { verified: false, qualityPass: false, valuationPass: false, safetyPass: false, growthPass: false, gateCount: 0 },
    };
  }
  const q = round(clamp(50 + clamp((f.roe - 15) * 1.5, -15, 15) + clamp((f.roce - 12) * 1.0, -10, 10) + clamp((f.opm - 15) * 0.6, -10, 10), 0, 100));
  const v = round(clamp(55 + (f.pe > 0 && f.pe <= 25 ? 10 : f.pe <= 40 ? 3 : f.pe <= 70 ? -8 : -18) + (f.pb > 0 && f.pb <= 3 ? 5 : f.pb <= 8 ? 0 : -6) + (f.epsG > 0 ? clamp((f.pe / Math.max(5, f.epsG) - 2) * -4, -10, 8) : -10), 0, 100));
  const safe = round(clamp(60 - clamp(f.de * 12, 0, 35) - clamp(f.pledge * 2.2, 0, 30) + (f.promoter >= 40 ? 6 : 0), 0, 100));
  const g = round(clamp(50 + clamp((f.revG - 10) * 1.1, -20, 20) + clamp((f.epsG - 10) * 1.1, -20, 20), 0, 100));
  const qualityPass = f.roe >= 12 && f.roce >= 10 && f.opm >= 8;
  const valuationPass = f.pe > 0 && f.pe <= 60 && (f.epsG <= 0 || (f.pe / Math.max(5, f.epsG)) <= 3.5);
  const safetyPass = f.de <= 1.2 && f.pledge <= 15;
  const growthPass = f.revG >= 5 || f.epsG >= 5;
  const gateCount = [qualityPass, valuationPass, safetyPass, growthPass].filter(Boolean).length;
  let verdict = 'WEAK'; let action = 'AVOID for fresh buying';
  if (gateCount === 4) { verdict = 'STRONG'; action = 'Fundamentally fit for accumulation / long-term'; }
  else if (gateCount === 3) { verdict = 'GOOD'; action = 'Fundamentally acceptable (watch valuation/risk)'; }
  else if (gateCount === 2) { verdict = 'MIXED'; action = 'Only tactical / small position with strict risk'; }
  const positives = []; const concerns = [];
  if (f.roe >= 15) positives.push(`ROE ${f.roe}% (healthy capital efficiency)`); else concerns.push(`ROE ${f.roe}% is modest`);
  if (f.roce >= 12) positives.push(`ROCE ${f.roce}% (good business returns)`); else concerns.push(`ROCE ${f.roce}% needs improvement`);
  if (f.revG >= 10) positives.push(`Revenue growth ${f.revG}%`); else concerns.push(`Revenue growth ${f.revG}% is slow`);
  if (f.epsG >= 10) positives.push(`EPS growth ${f.epsG}%`); else concerns.push(`EPS growth ${f.epsG}% is muted/weak`);
  if (f.de <= 0.6) positives.push(`Low leverage D/E ${f.de}`); else if (f.de > 1.2) concerns.push(`High leverage D/E ${f.de}`);
  if (f.pledge > 0) concerns.push(`Promoter pledge ${f.pledge}%`); else positives.push('No promoter pledge reported');
  if (f.pe > 60) concerns.push(`Rich valuation P/E ${f.pe}`);
  const peg = f.epsG > 0 ? round(f.pe / f.epsG, 2) : null;
  if (peg !== null) (peg <= 2 ? positives : concerns).push(`PEG ${peg}`);
  const priceCtx = s ? ` Price context: ${s.trend}, ${round(((s.ltp - s.low52) / Math.max(1, s.high52 - s.low52)) * 100, 0)}% of 52W range.` : '';
  const summary = `${verdict}: ${action}. Quality ${q}/100, Valuation ${v}/100, Safety ${safe}/100, Growth ${g}/100.${priceCtx}`;
  return { status: 'CURATED_DEMO', verdict, action, quality: q, valuation: v, safety: safe, growth: g, summary, positives: positives.slice(0,5), concerns: concerns.slice(0,5), checklist: ['Confirm latest quarter trend vs this snapshot', 'Compare with sector peers and 5Y median valuation', 'Check promoter pledge/holding change and cash-flow quality'], gates: { verified: true, qualityPass, valuationPass, safetyPass, growthPass, gateCount }, peg };
}

export function enrichStock(entry, quote, deals = []) {
  const series = cleanSeries(quote);
  if (series.close.length < 30) return null;
  const m = quote.meta || {};
  const last = Number(m.regularMarketPrice ?? series.close.at(-1));
  const prev = series.close.at(-2);
  const close = series.close;
  const ema20 = ema(close, 20), ema50 = ema(close, 50), ema200 = ema(close, 200) ?? ema(close, Math.min(close.length, 200));
  const rsi14 = rsi(close, 14);
  const atr14 = atr(series.high, series.low, close, 14);
  const high20 = Math.max(...series.high.slice(-20));
  const low20 = Math.min(...series.low.slice(-20));
  const high52 = Number.isFinite(m.fiftyTwoWeekHigh) ? m.fiftyTwoWeekHigh : Math.max(...series.high);
  const low52 = Number.isFinite(m.fiftyTwoWeekLow) ? m.fiftyTwoWeekLow : Math.min(...series.low);
  const ret = (days) => close.length > days ? ((close.at(-1) - close.at(-1 - days)) / close.at(-1 - days)) * 100 : 0;
  const trend = ema20 > ema50 && ema50 > ema200 ? 'Uptrend' : (ema20 < ema50 && ema50 < ema200 ? 'Downtrend' : 'Sideways');
  const fundamentals = fundamentalMetrics(entry.symbol);
  const fundScore = computeFundamentalScore(fundamentals);
  const liq = analyzeLiquidity({ series, source: quote.source });
  const smart = analyzeSmartMoney({ series, symbol: entry.symbol, source: quote.source }, deals);

  return {
    ...entry,
    ltp: round(last),
    change: round(last - prev),
    changePct: round(((last - prev) / prev) * 100),
    ret5d: round(ret(5)),
    ret20d: round(ret(20)),
    ema20: round(ema20), ema50: round(ema50), ema200: round(ema200),
    rsi14: round(rsi14, 1), atr14: round(atr14), atrp: round((atr14 / last) * 100, 2),
    high20: round(high20), low20: round(low20), high52: round(high52), low52: round(low52),
    vwap20: round(vwapApprox(series.high, series.low, close, series.volume, 20)),
    above200: last > ema200, aboveEma20: last > ema20, trend,
    series,
    source: quote.source,
    fundamentals,
    fundamentalScore: fundScore?.score ?? null,
    redFlags: fundScore?.redFlags ?? [],
    liquidity: liq,
    smartMoney: smart,
  };
}

function technicalScore(s) {
  let score = 50;
  if (s.trend === 'Uptrend') score += 18; else if (s.trend === 'Downtrend') score -= 15;
  if (s.ltp > s.ema20) score += 6; else score -= 4;
  if (s.ltp > s.ema50) score += 5; else score -= 4;
  if (s.above200) score += 6; else score -= 8;
  if (s.rsi14 >= 55 && s.rsi14 <= 68) score += 10;
  else if (s.rsi14 > 75) score -= 6;
  else if (s.rsi14 < 35) score -= 5;
  if (s.liquidity.volumeRatio > 1.2) score += 6;
  if (s.ltp >= s.high20 * 0.995) score += 8;
  if (s.ltp <= s.low20 * 1.01) score -= 6;
  const setup = s.ltp >= s.high20 * 0.995 && s.trend !== 'Downtrend' ? 'Breakout'
    : (s.ltp > s.ema20 && s.trend === 'Uptrend' ? 'Pullback in uptrend'
    : (s.trend === 'Downtrend' ? 'Weak/avoid' : 'Range'));
  return { score: round(clamp(score, 0, 100)), setup };
}

function sentimentScore(s) {
  let sent = 0;
  if (s.changePct > 1) sent += 0.25; else if (s.changePct < -1) sent -= 0.25;
  if (s.liquidity.volumeRatio > 1.5 && s.changePct > 0) sent += 0.2;
  if (s.trend === 'Uptrend') sent += 0.15; else if (s.trend === 'Downtrend') sent -= 0.15;
  sent = clamp(sent, -1, 1);
  return { score: round(sent, 2), label: sent > 0.2 ? 'Positive' : sent < -0.2 ? 'Negative' : 'Neutral' };
}

function relativeStrength(s, indexChangePct = 0) {
  return round(clamp(50 + (s.changePct - indexChangePct) * 15, 0, 100));
}

function riskQuality(s, fund, tech) {
  let score = 70;
  score -= clamp((s.atrp - 1.5) * 10, -5, 20);
  if (!s.above200) score -= 10;
  if (fund?.redFlags?.length) score -= fund.redFlags.length * 8;
  if (tech.setup === 'Weak/avoid') score -= 15;
  score -= clamp((100 - s.liquidity.score) * 0.2, 0, 20);
  return round(clamp(score, 0, 100));
}

export function buildStockPick(s, regime, indexChangePct = 0) {
  const fund = s.fundamentalScore !== null ? { score: s.fundamentalScore, redFlags: s.redFlags } : null;
  const tech = technicalScore(s);
  const sent = sentimentScore(s);
  const rs = relativeStrength(s, indexChangePct);
  const risk = riskQuality(s, fund, tech);
  const liq = s.liquidity;
  const smart = s.smartMoney;
  const mandate = buildFundamentalMandate(s.fundamentals, s);

  const stockScore = fund
    ? 0.32 * fund.score + 0.22 * tech.score + 0.12 * ((sent.score + 1) * 50) + 0.08 * rs + 0.08 * risk + 0.10 * liq.score + 0.08 * smart.score
    : 0.32 * tech.score + 0.18 * liq.score + 0.18 * smart.score + 0.14 * ((sent.score + 1) * 50) + 0.10 * rs + 0.08 * risk;

  let action = 'WATCH';
  if (!liq.gates.swing) action = 'AVOID';
  else if (fund && (fund.redFlags.length >= 2 || risk < 35)) action = 'AVOID';
  else if (fund && stockScore >= 68 && fund.score >= 60 && tech.score >= 55 && s.trend === 'Uptrend' && smart.score >= 50) action = 'BUY';
  else if (stockScore >= 62 && tech.score >= 55 && liq.score >= 50) action = 'ACCUMULATE';

  const regimeAdj = regime.label === 'Risk-off' ? -8 : regime.label === 'Risk-on' ? 4 : 0;
  const confidence = round(clamp(stockScore + regimeAdj - (fund ? 0 : 10), 0, 100));

  const entryLow = round(s.ltp * 0.995);
  const entryHigh = round(s.ltp * 1.01);
  const stop = round(Math.min(s.ltp - s.atr14 * 1.8, s.low20 * 0.99));
  const riskPerShare = Math.max(1, s.ltp - stop);
  const t1 = round(s.ltp + riskPerShare * 2);
  const t2 = round(s.ltp + riskPerShare * 3.2);
  let capitalPct = action === 'BUY' ? (confidence >= 75 ? 1.0 : 0.75) : action === 'ACCUMULATE' ? 0.5 : 0;
  // Mandatory fundamental gate: unverified or weak fundamentals cannot be full-size BUY.
  if (!mandate.gates.verified) { if (action === 'BUY') action = 'WATCH'; capitalPct = Math.min(capitalPct, 0.25); }
  if (mandate.verdict === 'WEAK') { action = 'AVOID'; capitalPct = 0; }
  if (mandate.verdict === 'MIXED' && action === 'BUY') { action = 'ACCUMULATE'; capitalPct = Math.min(capitalPct, 0.35); }
  const maxLossPct = round(capitalPct * ((s.ltp - stop) / s.ltp) * 100, 2);

  const reasons = [];
  if (mandate.verdict && mandate.verdict !== 'MANDATORY FUNDAMENTALS PENDING') reasons.push(`Fundamental mandate: ${mandate.verdict}`);
  if (fund?.score >= 60) { if (s.fundamentals.roe >= 15) reasons.push(`Healthy ROE ${s.fundamentals.roe}%`); if (s.fundamentals.revG >= 10) reasons.push(`Revenue growth ${s.fundamentals.revG}%`); }
  if (s.trend === 'Uptrend') reasons.push('Price in uptrend (EMA20>50>200)');
  if (s.ltp >= s.high20 * 0.995) reasons.push('Near 20-day breakout zone');
  if (liq.volumeRatio > 1.2) reasons.push(`Volume ${liq.volumeRatio}x 20D avg`);
  if (liq.tier === 'Highly Liquid' || liq.tier === 'Liquid') reasons.push(`Strong liquidity: Rs ${liq.tradedValue20Cr} Cr/day (${liq.tier})`);
  if (smart.score >= 62) reasons.push(`Smart-money signal: ${smart.regime}`);
  if (smart.deals.count > 0) reasons.push(`NSE bulk/block deals net Rs ${smart.deals.netValueCr} Cr`);

  const risks = [];
  if (!mandate.gates.verified) risks.push('MANDATORY: fundamentals unverified - no positional BUY until filings/vendor data is connected');
  if (mandate.concerns?.length) risks.push(...mandate.concerns.slice(0, 2));
  if (s.redFlags.length) risks.push(...s.redFlags);
  if (!liq.gates.swing) risks.push(`Liquidity gate failed (Rs ${liq.tradedValue20Cr} Cr/day, est. impact ${liq.impactCostBps} bps)`);
  if (smart.score <= 38) risks.push(`Smart-money caution: ${smart.regime}`);
  if (s.rsi14 > 72) risks.push('RSI elevated (overbought risk)');
  if (regime.label === 'Risk-off') risks.push('Market regime is risk-off');
  if (!risks.length) risks.push('Earnings/event risk; use stop-loss');

  return {
    symbol: s.symbol, name: s.name, sector: s.sector, mcap: liq.tier, board: s.board, series: s.seriesCode || s.series,
    ltp: s.ltp, change: s.change, changePct: s.changePct,
    action, horizon: 'Swing/Positional (2-8 weeks)',
    confidence, stockScore: round(stockScore),
    scores: { fundamental: s.fundamentalScore, technical: tech.score, sentiment: sent.score, relativeStrength: rs, risk, liquidity: liq.score, smartMoney: smart.score },
    setup: tech.setup,
    liquiditySnapshot: { tier: liq.tier, tradedValue20Cr: liq.tradedValue20Cr, impactCostBps: liq.impactCostBps, gates: liq.gates },
    smartMoneySnapshot: { regime: smart.regime, cmf20: smart.cmf20, obvSlope20Pct: smart.obvSlope20Pct, dealNetCr: smart.deals.netValueCr },
    fundamentalStatus: fund ? 'Curated demo metrics (verify with filings)' : 'MANDATORY: not verified (connect filings/vendor)',
    fundamentalMandate: mandate,
    tradingViewSymbol: `NSE:${s.symbol.replace(/&/g,'_').replace(/-/g,'_')}`,
    reasons: reasons.slice(0, 7),
    risks: risks.slice(0, 6),
    plan: { entry: [entryLow, entryHigh], stop, targets: [t1, t2], rr: '1:2 to 1:3' },
    position: { capitalPct, maxLossPct },
    metrics: { ...(s.fundamentals || {}), rsi14: s.rsi14, atr14: s.atr14, atrp: s.atrp, trend: s.trend, above200: s.above200, ret5d: s.ret5d, ret20d: s.ret20d },
    flags: s.redFlags,
    source: s.source,
  };
}

export function buildIntradayPick(s, regime, indexChangePct = 0) {
  const tech = technicalScore(s);
  const liq = s.liquidity;
  const smart = s.smartMoney;
  const atrPct = (s.atr14 / s.ltp) * 100;
  const liquidityOk = liq.gates.intraday;

  let side = 'NO TRADE';
  let setup = 'No clear setup';
  const vwap = s.vwap20;
  const orHigh = round(s.ltp * (1 + s.atrp / 200));
  const orLow = round(s.ltp * (1 - s.atrp / 200));

  if (!liquidityOk) {
    setup = 'Liquidity filter failed (avoid for intraday)';
  } else if (s.trend === 'Uptrend' && s.ltp > vwap && s.rsi14 >= 52 && s.rsi14 <= 70 && indexChangePct > -0.5 && smart.score >= 45) {
    side = 'LONG';
    setup = s.ltp >= s.high20 * 0.997 ? 'Opening Range / Breakout continuation' : 'VWAP pullback (trend + smart money)';
  } else if (s.trend === 'Downtrend' && s.ltp < vwap && s.rsi14 <= 48 && s.rsi14 >= 30 && indexChangePct < 0.5 && smart.score <= 58) {
    side = 'SHORT';
    setup = 'Breakdown / VWAP rejection';
  } else if (s.trend === 'Sideways') {
    setup = 'Choppy/range - avoid';
  } else if (smart.score < 45 && s.trend === 'Uptrend') {
    setup = 'Distribution warning - avoid longs';
  }

  const setupQuality = side === 'NO TRADE' ? 30 : (tech.score >= 65 ? 80 : 60);
  const liqScore = liq.score;
  const volMom = clamp(40 + (liq.volumeRatio - 1) * 30 + Math.abs(s.changePct) * 5, 0, 100);
  const indexAlign = side === 'LONG' ? clamp(50 + indexChangePct * 20, 0, 100) : side === 'SHORT' ? clamp(50 - indexChangePct * 20, 0, 100) : 50;
  const smartScore = smart.score;
  const score = round(clamp(0.24 * setupQuality + 0.22 * liqScore + 0.18 * volMom + 0.14 * indexAlign + 0.12 * smartScore + 0.10 * 70, 0, 100));

  const entry = s.ltp;
  let stop = null, t1 = null, t2 = null;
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
  }
  const riskPerShare = stop ? Math.abs(entry - stop) : 0;
  const capital = 200000;
  const maxRiskAmount = round(capital * 0.005);
  const qtyByRisk = riskPerShare > 0 ? Math.floor(maxRiskAmount / riskPerShare) : 0;
  const qtyByLiq = Math.floor(liq.volume20Avg * 0.05);
  const qty = Math.min(qtyByRisk, qtyByLiq);

  const reasons = [];
  if (liquidityOk) reasons.push(`Liquid: ₹${liq.tradedValue20Cr} Cr/day, est. impact ${liq.impactCostBps} bps`);
  if (liq.volumeRatio > 1.1) reasons.push(`Volume expansion ${liq.volumeRatio}x`);
  if (side === 'LONG' && indexChangePct >= 0) reasons.push('Index alignment supportive');
  if (side === 'SHORT' && indexChangePct <= 0) reasons.push('Index alignment supportive');
  if (atrPct >= 1.2) reasons.push(`Adequate ATR (${round(atrPct, 2)}%)`);
  if (smart.score >= 60) reasons.push(`Smart money: ${smart.regime}`);

  const avoid = [];
  if (!liquidityOk) avoid.push(`Liquidity gate failed (₹${liq.tradedValue20Cr} Cr/day)`);
  if (regime.label === 'Risk-off') avoid.push('Risk-off regime: reduce size');
  if (atrPct < 0.8) avoid.push('Low volatility, poor intraday range');
  if (side === 'NO TRADE') avoid.push(setup);
  if (smart.score <= 38) avoid.push(`Distribution risk (${smart.regime})`);

  const mandate = buildFundamentalMandate(s.fundamentals, s);
  if (!mandate.gates.verified) avoid.unshift('MANDATORY: fundamentals unverified - confirm business quality before taking position');
  return {
    symbol: s.symbol, name: s.name, sector: s.sector, ltp: s.ltp, changePct: s.changePct,
    side, setup, score, confidence: round(clamp(score + (regime.label === 'Risk-off' ? -10 : 0) - (mandate.gates.verified ? 0 : 5), 0, 100)),
    entry, stop, targets: side === 'NO TRADE' ? [] : [t1, t2],
    rr: side === 'NO TRADE' ? '-' : '1:1.5 to 1:2.2',
    qty, qtyByLiqCap: qtyByLiq, maxRiskAmount, capitalRef: capital,
    timeWindow: '09:20-14:45 IST (avoid first 5 min & last 15 min)',
    indicators: { vwap, orHigh, orLow, rsi14: s.rsi14, atr14: s.atr14, volRatio: liq.volumeRatio, trend: s.trend, cmf20: smart.cmf20 },
    liquidity: { score: liq.score, tier: liq.tier, impactCostBps: liq.impactCostBps },
    smartMoney: { score: smart.score, regime: smart.regime },
    fundamentalMandate: mandate,
    tradingViewSymbol: `NSE:${s.symbol.replace(/&/g,'_').replace(/-/g,'_')}`,
    reasons: reasons.slice(0, 5),
    notes: avoid.slice(0, 5),
  };
}

function lotSize(symbol) {
  const map = { RELIANCE: 250, HDFCBANK: 550, ICICIBANK: 700, SBIN: 750, TCS: 175, INFY: 400, LT: 150, AXISBANK: 625, ITC: 1600, BHARTIARTL: 475, SUNPHARMA: 350, TATAMOTORS: 550, MARUTI: 50, TITAN: 175, ADANIENT: 300, HINDUNILVR: 300, BAJFINANCE: 125, NTPC: 1500, POWERGRID: 1800, ASIANPAINT: 200 };
  return map[String(symbol).replace('-', '')] || 100; // demo approximation; fetch NSE F&O master in production
}

function nextWeeklyExpiry() {
  const now = new Date();
  const diff = (4 - now.getDay() + 7) % 7 || 7;
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff);
  return d.toISOString().slice(0, 10) + ' (Thu, indicative)';
}

export function buildOptionPick(s, regime) {
  const tech = technicalScore(s);
  const smart = s.smartMoney;
  const techAdj = tech.score + (smart.score - 50) * 0.25;
  const bias = techAdj >= 60 && s.trend === 'Uptrend' ? 'Bullish'
    : techAdj <= 40 && s.trend === 'Downtrend' ? 'Bearish' : 'Neutral';
  const iv = round(clamp(12 + s.atrp * 4 + Math.abs(s.changePct) * 1.5, 10, 45), 1);
  const ivRank = round(clamp((iv - 12) / (35 - 12) * 100, 5, 95), 0);
  const ivEnv = ivRank >= 55 ? 'High/Falling candidate' : 'Low/Rising candidate';
  const eventRisk = 'Check earnings/result, RBI policy and expiry calendar before entry';

  let strategy, legs, thesis, maxProfit, maxLoss, breakeven, exit;
  const spot = s.ltp;
  const step = spot > 2000 ? 50 : spot > 1000 ? 20 : spot > 300 ? 10 : 5;
  const atm = Math.round(spot / step) * step;
  const expiry = nextWeeklyExpiry();
  const lot = lotSize(s.symbol);

  if (bias === 'Bullish' && ivRank < 55) {
    strategy = 'Bull Call Debit Spread';
    const buy = atm, sell = atm + step * 2, debit = round(spot * 0.012, 1);
    legs = [{ action: 'BUY', type: 'CE', strike: buy, expiry, delta: 0.52 }, { action: 'SELL', type: 'CE', strike: sell, expiry, delta: 0.28 }];
    maxProfit = round((sell - buy - debit) * lot, 0); maxLoss = round(debit * lot, 0); breakeven = `${buy + debit}`;
    thesis = 'Uptrend + accumulation with moderate IV; defined-risk directional debit spread.';
    exit = 'Target 50-70% of max profit, stop at 40-50% of debit loss, exit 1 day before expiry.';
  } else if (bias === 'Bullish' && ivRank >= 55) {
    strategy = 'Bull Put Credit Spread';
    const sell = atm - step, buy = atm - step * 3, credit = round(spot * 0.008, 1);
    legs = [{ action: 'SELL', type: 'PE', strike: sell, expiry, delta: 0.28 }, { action: 'BUY', type: 'PE', strike: buy, expiry, delta: 0.12 }];
    maxProfit = round(credit * lot, 0); maxLoss = round(((sell - buy) - credit) * lot, 0); breakeven = `${sell - credit}`;
    thesis = 'Bullish bias + smart-money accumulation with richer IV; collect premium with defined risk.';
    exit = 'Book at 50% of max profit or if spot closes below short strike.';
  } else if (bias === 'Bearish' && ivRank < 55) {
    strategy = 'Bear Put Debit Spread';
    const buy = atm, sell = atm - step * 2, debit = round(spot * 0.012, 1);
    legs = [{ action: 'BUY', type: 'PE', strike: buy, expiry, delta: -0.52 }, { action: 'SELL', type: 'PE', strike: sell, expiry, delta: -0.28 }];
    maxProfit = round((buy - sell - debit) * lot, 0); maxLoss = round(debit * lot, 0); breakeven = `${buy - debit}`;
    thesis = 'Downtrend + distribution with moderate IV; defined-risk bearish spread.';
    exit = 'Target 50-70% of max profit, stop at 40-50% of debit loss.';
  } else if (bias === 'Bearish' && ivRank >= 55) {
    strategy = 'Bear Call Credit Spread';
    const sell = atm + step, buy = atm + step * 3, credit = round(spot * 0.008, 1);
    legs = [{ action: 'SELL', type: 'CE', strike: sell, expiry, delta: 0.28 }, { action: 'BUY', type: 'CE', strike: buy, expiry, delta: 0.12 }];
    maxProfit = round(credit * lot, 0); maxLoss = round(((buy - sell) - credit) * lot, 0); breakeven = `${sell + credit}`;
    thesis = 'Bearish bias with richer IV; defined-risk call credit spread.';
    exit = 'Book at 50% of max profit or if spot closes above short strike.';
  } else {
    strategy = 'Iron Condor (Defined Risk, Advanced)';
    const sp = atm - step * 2, bp = atm - step * 4, sc = atm + step * 2, bc = atm + step * 4, credit = round(spot * 0.01, 1);
    legs = [
      { action: 'SELL', type: 'PE', strike: sp, expiry, delta: -0.2 }, { action: 'BUY', type: 'PE', strike: bp, expiry, delta: -0.08 },
      { action: 'SELL', type: 'CE', strike: sc, expiry, delta: 0.2 }, { action: 'BUY', type: 'CE', strike: bc, expiry, delta: 0.08 },
    ];
    maxProfit = round(credit * lot, 0); maxLoss = round(((step * 2) - credit) * lot, 0); breakeven = `${sp - credit} / ${sc + credit}`;
    thesis = 'Neutral/range bias; premium-selling only when IV is adequate and risk is defined.';
    exit = 'Book at 40-50% profit, exit on tested side breach, or 2 days before expiry.';
  }

  const confidence = round(clamp(50 + (tech.score - 50) * 0.6 + (bias === 'Neutral' ? -5 : 8) + (regime.label === 'Risk-off' ? -8 : 0), 0, 100));

  const mandate = buildFundamentalMandate(s.fundamentals, s);
  return {
    symbol: s.symbol, name: s.name, ltp: spot, bias, strategy, expiry,
    iv, ivRank, ivEnv, legs, lotSize: lot,
    maxProfit, maxLoss, breakeven, thesis, exit, eventRisk, confidence,
    liquidityGate: s.liquidity.gates.optionsLiquidityProxy ? 'Proxy pass (verify F&O eligibility + chain liquidity)' : 'Liquidity below F&O proxy threshold — verify chain',
    smartMoney: { score: smart.score, regime: smart.regime },
    fundamentalMandate: mandate,
    tradingViewSymbol: `NSE:${s.symbol.replace(/&/g,'_').replace(/-/g,'_')}`,
    greeksNote: 'IV and leg deltas are indicative estimates from EOD data. Use the live NSE option chain for actual IV, Greeks, OI and bid-ask.',
    riskRules: ['Defined risk only', 'Max 0.5-1% capital at risk', 'Avoid illiquid strikes (wide bid-ask)', 'No naked short options', 'Check fundamental mandate before directional option bets'],
  };
}
