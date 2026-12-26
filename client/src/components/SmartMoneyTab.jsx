import React, { useEffect, useState } from 'react';
import { api, fmt, badgeClass, scoreColor } from '../api.js';
import { Panel } from './Common.jsx';

export default function SmartMoneyTab({ onSelect }) {
  const [deals, setDeals] = useState(null);
  const [q, setQ] = useState('');
  const [clientType, setClientType] = useState('ALL');
  const [side, setSide] = useState('ALL');
  const [tab, setTab] = useState('bySymbol');
  const [err, setErr] = useState('');

  async function load(refresh = false) {
    setErr('');
    try { setDeals(await api(`/smart-money/deals?limit=150${refresh ? '&refresh=1' : ''}`)); }
    catch (e) { setErr(e.message); }
  }
  useEffect(() => { load(); }, []);

  const raw = (deals?.topRaw || []).filter(d => {
    const qq = q.trim().toLowerCase();
    return (!qq || d.symbol.toLowerCase().includes(qq) || d.client.toLowerCase().includes(qq)) &&
      (clientType === 'ALL' || d.clientType === clientType) &&
      (side === 'ALL' || d.side === side);
  });
  const bySymbol = (deals?.bySymbol || []).filter(s => !q.trim() || s.symbol.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className="tab-stack">
      <Panel title="Smart Money & Institutional Footprint" subtitle="NSE bulk & block deal archives with disclosed client names + EOD volume/price footprint (OBV, Chaikin Money Flow, absorption).">
        <p className="small muted">Source: {deals?.source || 'loading'} • Trade date: {deals?.tradeDate || '-'} • {deals?.totalDeals || 0} disclosed deals • Client-type classification is heuristic from NSE client names.</p>
        <div className="filters">
          <input className="search" placeholder="Filter symbol or client name..." value={q} onChange={e => setQ(e.target.value)} />
          <select className="select" value={clientType} onChange={e => setClientType(e.target.value)}>
            <option value="ALL">All client types</option>
            <option>Foreign Institutional / FII</option>
            <option>Mutual Fund / AMC</option>
            <option>Insurance / Pension</option>
            <option>Domestic Broker / Prop</option>
            <option>Corporate / Promoter</option>
            <option>Individual / HNI</option>
          </select>
          <select className="select" value={side} onChange={e => setSide(e.target.value)}>
            <option value="ALL">Buy & Sell</option><option value="BUY">Buy only</option><option value="SELL">Sell only</option>
          </select>
          <button className="btn-ghost" onClick={() => load(true)}>Refresh NSE deals</button>
        </div>
        {err && <div className="error-panel small">{err}</div>}
        <div className="tabs compact-tabs">
          <button className={`tab ${tab === 'bySymbol' ? 'active' : ''}`} onClick={() => setTab('bySymbol')}>Aggregate by symbol ({bySymbol.length})</button>
          <button className={`tab ${tab === 'raw' ? 'active' : ''}`} onClick={() => setTab('raw')}>Disclosed deals ({raw.length})</button>
        </div>

        {tab === 'bySymbol' && (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Symbol</th><th>Deals</th><th>Buy ₹ Cr</th><th>Sell ₹ Cr</th><th>Net ₹ Cr</th><th>Inst. Net ₹ Cr</th><th>Bias</th><th>Top clients</th></tr></thead>
              <tbody>{bySymbol.slice(0, 60).map(s => (
                <tr key={s.symbol} className="clickable" onClick={() => onSelect(s.symbol)}>
                  <td><b>{s.symbol}</b></td><td>{s.dealCount}</td><td className="good">{s.buyCr}</td><td className="bad">{s.sellCr}</td>
                  <td className={s.netCr >= 0 ? 'good' : 'bad'}><b>{s.netCr >= 0 ? '+' : ''}{s.netCr}</b></td>
                  <td className={s.institutionalNetCr >= 0 ? 'good' : 'bad'}>{s.institutionalNetCr >= 0 ? '+' : ''}{s.institutionalNetCr}</td>
                  <td><span className={badgeClass(s.bias)}>{s.bias}</span></td>
                  <td className="small muted">{s.topClients.slice(0, 2).map(c => `${c.client} (${c.side})`).join('; ')}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}

        {tab === 'raw' && (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Date</th><th>Type</th><th>Symbol</th><th>Client</th><th>Client Type</th><th>Side</th><th>Qty</th><th>Price</th><th>Value ₹ Cr</th></tr></thead>
              <tbody>{raw.slice(0, 100).map((d, i) => (
                <tr key={i} className="clickable" onClick={() => onSelect(d.symbol)}>
                  <td className="small">{d.date}</td><td><span className="tag">{d.type}</span></td><td><b>{d.symbol}</b></td>
                  <td>{d.client}</td><td className="small muted">{d.clientType}</td>
                  <td><span className={d.side === 'BUY' ? 'good' : 'bad'}><b>{d.side}</b></span></td>
                  <td>{d.quantity.toLocaleString('en-IN')}</td><td>{fmt(d.price)}</td><td className={d.side === 'BUY' ? 'good' : 'bad'}>{d.valueCr}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel title="How to read smart money" subtitle="Key concepts and what free data can vs cannot show.">
        <div className="method-grid">
          <div className="method-item"><h4>OBV & CMF</h4><p>OBV accumulates volume on up days and subtracts on down days; CMF(20) weighs where the close settled inside the daily range. Rising OBV/CMF with flat price = accumulation; falling with rising price = distribution.</p></div>
          <div className="method-item"><h4>Bulk & block deals</h4><p>NSE discloses single-client trades above 0.5% of listed shares. Client names identify FIIs, mutual funds, insurers, brokers or promoters. Institutional accumulation in a base is a strong confirmation signal.</p></div>
          <div className="method-item"><h4>Effort vs result</h4><p>Heavy volume with a narrow range means large orders are being absorbed. Multiple absorption days near support often precede breakouts; near resistance they warn of distribution.</p></div>
          <div className="method-item"><h4>Options OI & PCR</h4><p>Price up + OI up = long build-up; price down + OI up = short build-up; price up + OI down = short covering; price down + OI down = long unwinding. Requires a live option-chain feed.</p></div>
          <div className="method-item"><h4>Not visible in free EOD data</h4><p>Order-book sweeps, iceberg orders, delivery %, stock-wise FII/DII holdings and option OI walls need broker/exchange depth or holdings feeds. We label those gaps explicitly.</p></div>
          <div className="method-item"><h4>Use as confirmation</h4><p>Never buy solely on a bulk deal. Combine liquidity gate + smart-money accumulation + technical breakout + sector/regime alignment + defined risk.</p></div>
        </div>
      </Panel>
    </div>
  );
}
