import { clamp, round, stdev } from './indicators.js';

export function analyzeLiquidity(s) {
  const { close, high, low, volume } = s.series;
  const n = close.length;
  const last = close.at(-1);
  const turnovers = close.map((c, i) => c * volume[i]); // INR
  const tv20 = turnovers.slice(-20).reduce((a, b) => a + b, 0) / Math.min(20, n);
  const tv5 = turnovers.slice(-5).reduce((a, b) => a + b, 0) / Math.min(5, n);
  const vol20 = volume.slice(-20).reduce((a, b) => a + b, 0) / Math.min(20, n);
  const vol5 = volume.slice(-5).reduce((a, b) => a + b, 0) / Math.min(5, n);
  const volRatio = vol20 > 0 ? volume.at(-1) / vol20 : 0;
  const volCV = vol20 > 0 ? stdev(volume.slice(-20)) / vol20 : 1;
  const zeroVolDays = volume.slice(-20).filter(v => v === 0).length;

  // Amihud illiquidity: average |return| per Rs 1 Cr of traded value (lower = more liquid)
  let amihudSum = 0, amihudCnt = 0;
  for (let i = Math.max(1, n - 60); i < n; i++) {
    const tvCr = turnovers[i] / 1e7;
    if (tvCr > 0) {
      amihudSum += Math.abs((close[i] - close[i - 1]) / close[i - 1]) / tvCr;
      amihudCnt++;
    }
  }
  const amihud = amihudCnt ? amihudSum / amihudCnt : null;

  // Impact cost proxy from intraday range vs turnover (no live order book available)
  const avgRangePct = (high.slice(-20).reduce((a, h, i) => a + (h - low[n - 20 + i]) / close[n - 20 + i], 0) / Math.min(20, n)) * 100;
  const impactBps = clamp(round(2.5 + avgRangePct * 3.2 + (amihud ?? 0) * 120, 1), 1, 250);
  const spreadBps = clamp(round(1 + impactBps * 0.35, 1), 0.5, 120);

  // Tier classification (₹ Cr/day)
  const tv20Cr = round(tv20 / 1e7, 2);
  const tv5Cr = round(tv5 / 1e7, 2);
  let tier = 'Illiquid';
  if (tv20Cr >= 100) tier = 'Highly Liquid';
  else if (tv20Cr >= 25) tier = 'Liquid';
  else if (tv20Cr >= 5) tier = 'Moderate';
  else if (tv20Cr >= 1) tier = 'Thin';

  let score = 0;
  score += clamp(Math.log10(Math.max(0.1, tv20Cr)) * 25, 0, 60);
  score += clamp((1 - Math.min(1, volCV)) * 15, 0, 15);
  score += clamp((1 - Math.min(1, impactBps / 100)) * 15, 0, 15);
  score -= zeroVolDays * 3;
  score = round(clamp(score, 0, 100), 0);

  const intradayOk = tv20Cr >= 25 && impactBps <= 45 && zeroVolDays === 0;
  const swingOk = tv20Cr >= 5 && zeroVolDays <= 2;
  const optionsOk = tv20Cr >= 100; // indicative; actual F&O eligibility must come from NSE F&O master

  const notes = [];
  if (tv20Cr < 5) notes.push('Low daily turnover: risk of slippage and difficulty exiting in size');
  if (zeroVolDays > 0) notes.push(`${zeroVolDays} zero-volume day(s) in last 20 sessions`);
  if (volCV > 0.7) notes.push('Volume is erratic; use limit orders and smaller size');
  if (impactBps > 40) notes.push('High estimated impact cost; avoid market orders');
  if (intradayOk) notes.push('Adequate liquidity and depth proxy for intraday execution');

  return {
    score,
    tier,
    lastPrice: round(last),
    volume: volume.at(-1),
    volume20Avg: Math.round(vol20),
    volume5Avg: Math.round(vol5),
    volumeRatio: round(volRatio),
    volumeCV: round(volCV, 2),
    zeroVolDays20: zeroVolDays,
    tradedValue20Cr: tv20Cr,
    tradedValue5Cr: tv5Cr,
    tradedValueTodayCr: round(turnovers.at(-1) / 1e7, 2),
    amihudIlliquidity: amihud === null ? null : Number(amihud.toExponential(2)),
    impactCostBps: impactBps,
    spreadBps,
    avgRangePct20: round(avgRangePct, 2),
    gates: { intraday: intradayOk, swing: swingOk, optionsLiquidityProxy: optionsOk },
    notes,
    dataSource: s.source || 'Yahoo Finance (EOD)',
    limitations: 'Order-book depth, bid-ask and delivery % require a broker/NSE market-depth feed; here they are estimated from EOD OHLCV.',
  };
}

export function positionSizeCalculator(liq, capitalInr, maxRiskPct = 0.5, stopDistancePct = 2) {
  const cap = Math.max(0, Number(capitalInr) || 0);
  const riskAmount = cap * (maxRiskPct / 100);
  const price = liq.lastPrice || 1;
  const stopDist = price * (stopDistancePct / 100);
  const qtyByRisk = stopDist > 0 ? Math.floor(riskAmount / stopDist) : 0;
  // 20D average daily volume participation cap (5% of ADV for intraday)
  const qtyByLiquidity = Math.floor((liq.volume20Avg || 0) * 0.05);
  const qty = Math.min(qtyByRisk, qtyByLiquidity);
  const orderValue = qty * price;
  const advValue = (liq.tradedValue20Cr || 0) * 1e7;
  const participationPct = advValue > 0 ? (orderValue / advValue) * 100 : 100;
  const estImpactBps = round(liq.impactCostBps * (1 + participationPct / 10), 1);
  return {
    capital: round(cap, 0),
    maxRiskPct,
    maxRiskAmount: round(riskAmount, 0),
    stopDistancePct,
    qtyByRisk,
    qtyByLiquidityCap5PctADV: qtyByLiquidity,
    recommendedQty: qty,
    orderValue: round(orderValue, 0),
    participationOfADVPct: round(participationPct, 2),
    estimatedImpactBps: estImpactBps,
    estimatedCostInr: round(orderValue * estImpactBps / 10000, 0),
    verdict: qty <= 0 ? 'NO TRADE: position exceeds liquidity or risk limits' : (qty < qtyByRisk ? 'Liquidity-capped size' : 'Risk-based size fits liquidity'),
  };
}
