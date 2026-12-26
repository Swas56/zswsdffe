export const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
export const round = (n, d = 2) => (Number.isFinite(Number(n)) ? Number(Number(n).toFixed(d)) : null);

export function cleanSeries(chart) {
  const n = Math.min(chart.close?.length || 0, chart.high?.length || 0, chart.low?.length || 0, chart.volume?.length || 0);
  const out = { close: [], high: [], low: [], open: [], volume: [], timestamps: [] };
  for (let i = 0; i < n; i++) {
    const c = Number(chart.close[i]), h = Number(chart.high[i]), l = Number(chart.low[i]), v = Number(chart.volume[i]);
    if (![c, h, l, v].every(Number.isFinite) || c <= 0 || v < 0) continue;
    out.close.push(c);
    out.high.push(Math.max(h, c, l));
    out.low.push(Math.min(l, c, h));
    out.open.push(Number.isFinite(Number(chart.open?.[i])) ? Number(chart.open[i]) : c);
    out.volume.push(v);
    out.timestamps.push(chart.timestamps?.[i] ?? null);
  }
  return out;
}

export function sma(values, period) {
  if (values.length < period) return null;
  const s = values.slice(-period);
  return s.reduce((a, b) => a + b, 0) / period;
}

export function ema(values, period) {
  if (values.length < period) return null;
  const k = 2 / (period + 1);
  let e = sma(values.slice(0, period), period);
  for (let i = period; i < values.length; i++) e = values[i] * k + e * (1 - k);
  return e;
}

export function rsi(closes, period = 14) {
  if (closes.length < period + 1) return 50;
  let g = 0, l = 0;
  for (let i = closes.length - period; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    if (d >= 0) g += d; else l -= d;
  }
  const ag = g / period, al = l / period || 1e-9;
  return 100 - 100 / (1 + ag / al);
}

export function atr(highs, lows, closes, period = 14) {
  if (closes.length < 2) return closes.at(-1) * 0.02 || 1;
  const trs = [];
  for (let i = 1; i < closes.length; i++) {
    trs.push(Math.max(highs[i] - lows[i], Math.abs(highs[i] - closes[i - 1]), Math.abs(lows[i] - closes[i - 1])));
  }
  const s = trs.slice(-period);
  return s.reduce((a, b) => a + b, 0) / (s.length || 1);
}

export function obv(closes, volumes) {
  const out = [];
  let prev = closes[0] ?? 0, sum = 0;
  for (let i = 0; i < closes.length; i++) {
    if (i > 0) {
      if (closes[i] > prev) sum += volumes[i];
      else if (closes[i] < prev) sum -= volumes[i];
    }
    out.push(sum);
    prev = closes[i];
  }
  return out;
}

export function adLine(highs, lows, closes, volumes) {
  const out = [];
  let sum = 0;
  for (let i = 0; i < closes.length; i++) {
    const range = highs[i] - lows[i];
    const mfm = range > 0 ? ((closes[i] - lows[i]) - (highs[i] - closes[i])) / range : 0;
    sum += mfm * volumes[i];
    out.push(sum);
  }
  return out;
}

export function cmf(highs, lows, closes, volumes, period = 20) {
  if (closes.length < period) return 0;
  let mf = 0, vol = 0;
  for (let i = closes.length - period; i < closes.length; i++) {
    const range = highs[i] - lows[i];
    const mfm = range > 0 ? ((closes[i] - lows[i]) - (highs[i] - closes[i])) / range : 0;
    mf += mfm * volumes[i];
    vol += volumes[i];
  }
  return vol > 0 ? mf / vol : 0;
}

export function slopePct(values, period = 20) {
  if (values.length < period + 1) return 0;
  const a = values[values.length - period], b = values.at(-1);
  return a ? ((b - a) / Math.abs(a)) * 100 : 0;
}

export function stdev(values) {
  if (values.length < 2) return 0;
  const m = values.reduce((a, b) => a + b, 0) / values.length;
  return Math.sqrt(values.reduce((a, b) => a + (b - m) ** 2, 0) / values.length);
}

export function vwapApprox(highs, lows, closes, volumes, period = 20) {
  const start = Math.max(0, closes.length - period);
  let pv = 0, v = 0;
  for (let i = start; i < closes.length; i++) {
    const typical = (highs[i] + lows[i] + closes[i]) / 3;
    pv += typical * volumes[i];
    v += volumes[i];
  }
  return v > 0 ? pv / v : closes.at(-1);
}
