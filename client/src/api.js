export async function api(path, options = {}) {
  const url = path.startsWith('/api') ? path : `/api${path}`;
  const r = await fetch(url, options);
  if (!r.ok) {
    let msg = `HTTP ${r.status}`;
    try { const j = await r.json(); msg = j.error || msg; } catch { /* ignore */ }
    throw new Error(msg);
  }
  return r.json();
}

export const fmt = (n, d = 2) => (n === null || n === undefined || Number.isNaN(Number(n)) ? '-' : Number(n).toFixed(d));
export const inr = (n) => (n === null || n === undefined || Number.isNaN(Number(n)) ? '-' : `₹${Number(n).toLocaleString('en-IN')}`);
export const cr = (n) => (n === null || n === undefined ? '-' : `₹${Number(n).toLocaleLocaleString?.('en-IN') || Number(n).toLocaleString('en-IN')} Cr`);

export function badgeClass(action) {
  if (action === 'BUY' || action === 'LONG' || action === 'Bullish' || action === 'Buy-side' || action === 'Accumulation / Smart Money Buying') return 'badge buy';
  if (action === 'ACCUMULATE' || action === 'Mild Accumulation') return 'badge acc';
  if (action === 'SHORT' || action === 'Bearish' || action === 'Sell-side' || action === 'Distribution / Smart Money Selling') return 'badge short';
  if (action === 'AVOID' || action === 'NO TRADE' || action === 'Mild Distribution') return 'badge avoid';
  return 'badge watch';
}

export function scoreColor(v) {
  if (v === null || v === undefined) return 'ok';
  if (v >= 70) return 'good';
  if (v >= 55) return 'ok';
  return 'bad';
}
