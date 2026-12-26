import React, { useEffect, useState } from 'react';
import { api, fmt } from '../api.js';

export default function UniverseTab({ onSelect }) {
  const [q, setQ] = useState('');
  const [sector, setSector] = useState('ALL');
  const [board, setBoard] = useState('ALL');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [sectors, setSectors] = useState([]);
  const [err, setErr] = useState('');
  const [scan, setScan] = useState(null);

  async function load() {
    setErr('');
    try {
      const params = new URLSearchParams({ q, sector, board, page, limit: 50 });
      const j = await api(`/universe?${params}`);
      setData(j);
      if (j.sectors?.length) setSectors(j.sectors);
    } catch (e) { setErr(e.message); }
  }
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [q, sector, board, page]);

  async function startScan(max = 0) {
    try {
      const r = await api('/scan/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'live', max }) });
      setScan(r);
    } catch (e) { setErr(e.message); }
  }
  useEffect(() => {
    if (!scan?.started) return;
    const t = setInterval(async () => {
      try { const s = await api('/scan/status'); setScan(s); if (!s.running) clearInterval(t); } catch { /* ignore */ }
    }, 3000);
    return () => clearInterval(t);
  }, [scan?.started]);

  return (
    <div className="tab-stack">
      <div className="panel">
        <div className="panel-head">
          <div>
            <p className="eyebrow">Official NSE Symbol Master</p>
            <h2>All NSE Listed Equities — {data?.total?.toLocaleString('en-IN') ?? '...'} symbols</h2>
            <p className="muted small">Main board (EQUITY_L.csv) + SME board (SME_EQUITY_L.csv) with series, ISIN, listing date and sector classification. Every symbol can be analyzed live on click.</p>
          </div>
          <div className="header-actions">
            <button className="btn" onClick={() => startScan(0)} disabled={scan?.running}>{scan?.running ? 'Scanning...' : 'Scan full universe (live)'}</button>
            <button className="btn-ghost" onClick={() => api('/refresh/master', { method: 'POST' }).then(load)}>Refresh NSE CSVs</button>
          </div>
        </div>
        {scan && (
          <div className="scan-status small">
            {scan.running ? `Scanning ${scan.done}/${scan.total} symbols...` : `Scan ${scan.finishedAt ? 'finished' : 'started'}: ${scan.savedScanned || scan.done || 0} symbols saved.`}
            {scan.error && <span className="bad"> Error: {scan.error}</span>}
          </div>
        )}
        <div className="filters">
          <input className="search" placeholder="Search symbol, company name or ISIN..." value={q} onChange={e => { setQ(e.target.value); setPage(1); }} />
          <select className="select" value={sector} onChange={e => { setSector(e.target.value); setPage(1); }}>
            <option value="ALL">All sectors ({sectors.length})</option>
            {sectors.map(s => <option key={s.sector} value={s.sector}>{s.sector} ({s.count})</option>)}
          </select>
          <select className="select" value={board} onChange={e => { setBoard(e.target.value); setPage(1); }}>
            <option value="ALL">All boards</option>
            <option value="Main Board">Main Board</option>
            <option value="SME">SME Board</option>
          </select>
          <span className="small muted">{data?.scannedCount || 0} symbols have cached scan data</span>
        </div>
        {err && <div className="error-panel small">{err}</div>}
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Symbol</th><th>Company</th><th>Sector</th><th>Board / Series</th><th>ISIN</th><th>Listed</th><th>LTP</th><th>1D %</th><th>20D Value (₹ Cr)</th><th>Liquidity</th></tr></thead>
            <tbody>
              {data?.symbols?.map(s => (
                <tr key={s.symbol} className="clickable" onClick={() => onSelect(s.symbol)}>
                  <td><b>{s.symbol}</b></td>
                  <td>{s.name}</td>
                  <td><span className="tag">{s.sector}</span></td>
                  <td>{s.board} / {s.series}</td>
                  <td className="small muted">{s.isin}</td>
                  <td className="small muted">{s.listedOn}</td>
                  <td>{s.ltp !== null ? fmt(s.ltp, 2) : <span className="muted">click to fetch</span>}</td>
                  <td className={s.changePct > 0 ? 'good' : s.changePct < 0 ? 'bad' : ''}>{s.changePct !== null ? `${s.changePct >= 0 ? '+' : ''}${fmt(s.changePct)}%` : '-'}</td>
                  <td>{s.tradedValue20Cr !== null ? fmt(s.tradedValue20Cr, 1) : '-'}</td>
                  <td>{s.liquidityTier || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data && (
          <div className="pagination">
            <button className="btn-ghost" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>← Prev</button>
            <span className="small muted">Page {data.page} of {data.pages}</span>
            <button className="btn-ghost" disabled={page >= data.pages} onClick={() => setPage(p => p + 1)}>Next →</button>
          </div>
        )}
      </div>
    </div>
  );
}
