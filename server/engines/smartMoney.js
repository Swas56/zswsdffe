import { clamp, round, obv, adLine, cmf, slopePct } from './indicators.js';

export function analyzeSmartMoney(s, deals = []) {
  const { close, high, low, volume } = s.series;
  const n = close.length;
  const obvArr = obv(close, volume);
  const adArr = adLine(high, low, close, volume);
  const cmf20 = cmf(high, low, close, volume, 20);
  const cmf10 = cmf(high, low, close, volume, 10);
  const obvSlope20 = slopePct(obvArr, 20);
  const adSlope20 = slopePct(adArr, 20);
  const priceSlope20 = slopePct(close.slice(-21), 20);

  // Up-volume vs down-volume over last 20 sessions
  let upVol = 0, downVol = 0, upDays = 0, downDays = 0, absorptionDays = 0;
  for (let i = Math.max(1, n - 20); i < n; i++) {
    const ret = (close[i] - close[i - 1]) / close[i - 1];
    const rangePct = (high[i] - low[i]) / close[i - 1];
    if (ret > 0) { upVol += volume[i]; upDays++; }
    else if (ret < 0) { downVol += volume[i]; downDays++; }
    if (volume[i] > (volume.slice(Math.max(0, i - 20), i).reduce((a, b) => a + b, 0) / Math.max(1, Math.min(20, i))) * 1.5 && rangePct < 0.012) {
      absorptionDays++; // high effort, small result -> absorption
    }
  }
  const upDownVolRatio = downVol > 0 ? round(upVol / downVol, 2) : (upVol > 0 ? 10 : 1);

  // Divergence: price falling while OBV rising = accumulation; price rising while OBV falling = distribution
  let divergence = 'None';
  if (priceSlope20 < -1 && obvSlope20 > 2) divergence = 'Bullish (price down, OBV up = accumulation)';
  else if (priceSlope20 > 1 && obvSlope20 < -2) divergence = 'Bearish (price up, OBV down = distribution)';

  // NSE Bulk / Block deals for this symbol
  const symDeals = deals.filter(d => d.symbol === s.symbol);
  const buyValue = symDeals.filter(d => d.side === 'BUY').reduce((a, d) => a + d.valueCr, 0);
  const sellValue = symDeals.filter(d => d.side === 'SELL').reduce((a, d) => a + d.valueCr, 0);
  const institutionalBuys = symDeals.filter(d => d.side === 'BUY' && ['Foreign Institutional / FII', 'Mutual Fund / AMC', 'Insurance / Pension'].includes(d.clientType)).reduce((a, d) => a + d.valueCr, 0);
  const institutionalSells = symDeals.filter(d => d.side === 'SELL' && ['Foreign Institutional / FII', 'Mutual Fund / AMC', 'Insurance / Pension'].includes(d.clientType)).reduce((a, d) => a + d.valueCr, 0);
  const dealNetCr = round(buyValue - sellValue, 2);
  const instNetCr = round(institutionalBuys - institutionalSells, 2);

  let score = 50;
  score += clamp(cmf20 * 70, -15, 15);
  score += clamp(obvSlope20 * 0.25, -10, 10);
  score += clamp((upDownVolRatio - 1) * 8, -10, 10);
  if (divergence.startsWith('Bullish')) score += 8;
  if (divergence.startsWith('Bearish')) score -= 8;
  score += clamp(dealNetCr * 0.4, -12, 12);
  score += clamp(instNetCr * 0.6, -10, 10);
  score = round(clamp(score, 0, 100), 0);

  let regime = 'Neutral flow';
  if (score >= 68) regime = 'Accumulation / Smart Money Buying';
  else if (score >= 58) regime = 'Mild Accumulation';
  else if (score <= 32) regime = 'Distribution / Smart Money Selling';
  else if (score <= 42) regime = 'Mild Distribution';

  const signals = [];
  if (cmf20 > 0.15) signals.push(`Chaikin Money Flow 20D positive (${round(cmf20, 2)}) — buying pressure`);
  if (cmf20 < -0.15) signals.push(`Chaikin Money Flow 20D negative (${round(cmf20, 2)}) — selling pressure`);
  if (obvSlope20 > 5) signals.push(`OBV rising +${round(obvSlope20, 1)}% over 20D`);
  if (obvSlope20 < -5) signals.push(`OBV falling ${round(obvSlope20, 1)}% over 20D`);
  if (upDownVolRatio > 1.3) signals.push(`Up-day volume ${upDownVolRatio}x down-day volume`);
  if (upDownVolRatio < 0.75) signals.push(`Down-day volume dominates (${upDownVolRatio} U/D ratio)`);
  if (absorptionDays >= 3) signals.push(`${absorptionDays} high-volume absorption day(s) — large orders being absorbed`);
  if (divergence !== 'None') signals.push(`Volume/price divergence: ${divergence}`);
  if (symDeals.length) signals.push(`${symDeals.length} NSE bulk/block deal(s), net ₹${dealNetCr} Cr (institutional net ₹${instNetCr} Cr)`);

  return {
    score,
    regime,
    cmf20: round(cmf20, 3),
    cmf10: round(cmf10, 3),
    obvSlope20Pct: round(obvSlope20, 1),
    adSlope20Pct: round(adSlope20, 1),
    priceSlope20Pct: round(priceSlope20, 1),
    upDownVolumeRatio: upDownVolRatio,
    absorptionDays20: absorptionDays,
    divergence,
    deals: {
      count: symDeals.length,
      buyValueCr: round(buyValue, 2),
      sellValueCr: round(sellValue, 2),
      netValueCr: dealNetCr,
      institutionalBuyCr: round(institutionalBuys, 2),
      institutionalSellCr: round(institutionalSells, 2),
      institutionalNetCr: instNetCr,
      recent: symDeals.slice(0, 8),
    },
    signals: signals.slice(0, 8),
    dataSource: 'NSE EOD OHLCV (Yahoo) + NSE bulk/block deal archives',
    limitations: 'FII/DII holding changes, delivery %, order-book sweeps, and options OI build-up need broker/exchange depth & holdings feeds.',
  };
}

export function summarizeDeals(allDeals) {
  const bySymbol = new Map();
  for (const d of allDeals) {
    if (!bySymbol.has(d.symbol)) bySymbol.set(d.symbol, { symbol: d.symbol, buyCr: 0, sellCr: 0, instBuyCr: 0, instSellCr: 0, count: 0, deals: [] });
    const x = bySymbol.get(d.symbol);
    x.count++;
    if (d.side === 'BUY') x.buyCr += d.valueCr; else x.sellCr += d.valueCr;
    const inst = ['Foreign Institutional / FII', 'Mutual Fund / AMC', 'Insurance / Pension'].includes(d.clientType);
    if (inst && d.side === 'BUY') x.instBuyCr += d.valueCr;
    if (inst && d.side === 'SELL') x.instSellCr += d.valueCr;
    x.deals.push(d);
  }
  return [...bySymbol.values()].map(x => ({
    symbol: x.symbol,
    dealCount: x.count,
    buyCr: round(x.buyCr, 2),
    sellCr: round(x.sellCr, 2),
    netCr: round(x.buyCr - x.sellCr, 2),
    institutionalNetCr: round(x.instBuyCr - x.instSellCr, 2),
    bias: (x.buyCr - x.sellCr) > 1 ? 'Buy-side' : (x.sellCr - x.buyCr) > 1 ? 'Sell-side' : 'Mixed',
    topClients: x.deals.slice(0, 4).map(d => ({ client: d.client, type: d.clientType, side: d.side, valueCr: d.valueCr, price: d.price })),
  })).sort((a, b) => Math.abs(b.netCr) - Math.abs(a.netCr));
}
