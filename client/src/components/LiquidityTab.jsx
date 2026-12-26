import React, { useEffect, useState } from 'react';
import { api, fmt, inr, scoreColor } from '../api.js';
import { Panel, ScoreBar } from './Common.jsx';

export default function LiquidityTab({ onSelect }) {
  const [symbol, setSymbol] = useState('RELIANCE');
  const [capital, setCapital] = useState(200000);
  const [riskPct, setRiskPct] = useState(0.5);
  const [stopPct, setStopPct] = useState(2);
  const [detail, setDetail] = useState(null);
  const [ranking, setRanking] = useState([]);
  const [err, setErr] = useState('');

  async function loadDetail(sym = symbol, cap = capital, risk = riskPct, stop = stopPct) {
    setErr('');
    try {
      const j = await api(`/liquidity/${encodeURIComponent(sym)}?capital=${cap}&riskPct=${risk}&stopPct=${stop}`);
      setDetail(j);
    } catch (e) { setErr(e.message); }
  }
  useEffect(() => { loadDetail(); }, []);
  useEffect(() => {
    api('/scan/status').then(async s => {
      if (s.savedScanned < 10) {
        // derive ranking from a quick live scan of top liquid names
        const r = await api('/recommendations/stocks?limit=60');
        setRanking(r.picks.map(p => ({ symbol: p.symbol, name: p.name, sector: p.sector, ltp: p.ltp, liq: p.liquiditySnapshot, score: p.scores.liquidity })).sort((a, b) => b.liq.tradedValue20Cr - a.liq.tradedValue20Cr));
      }
    }).catch(() => {});
  }, []);

  const liq = detail?.liquidity;
  const sz = detail?.sizing;

  return (
    <div className="tab-stack">
      <Panel title="Liquidity & Execution Analyzer" subtitle="Live NSE data → traded value, Amihud impact, spread/impact estimates, gates and risk-based order sizing.">
        <div className="filters">
          <input className="search" placeholder="NSE symbol (e.g. RELIANCE, TCS, 20MICRONS)" value={symbol} onChange={e => setSymbol(e.target.value.toUpperCase())} />
          <button className="btn" onClick={() => loadDetail()}>Analyze</button>
        </div>
        {err && <div className="error-panel small">{err}</div>}
        {detail && (
          <div className="detail-grid">
            <div className="detail-box">
              <h4>Liquidity profile — {detail.symbol}</h4>
              <span className="tag">{liq.tier}</span> <span className={`badge ${liq.score >= 70 ? 'buy' : liq.score >= 50 ? 'watch' : 'avoid'}`}>Score {liq.score}</span>
              <div className="kv"><span>Last price</span><b>{inr(liq.lastPrice)}</b></div>
              <div className="kv"><span>20D avg traded value</span><b>₹{liq.tradedValue20Cr} Cr</b></div>
              <div className="kv"><span>5D avg traded value</span><b>₹{liq.tradedValue5Cr} Cr</b></div>
              <div className="kv"><span>Today's traded value</span><b>₹{liq.tradedValueTodayCr} Cr</b></div>
              <div className="kv"><span>20D avg volume</span><b>{liq.volume20Avg.toLocaleString('en-IN')}</b></div>
              <div className="kv"><span>Volume ratio / CV</span><b>{liq.volumeRatio}x / {liq.volumeCV}</b></div>
              <div className="kv"><span>Zero-volume days (20D)</span><b>{liq.zeroVolDays20}</b></div>
              <div className="kv"><span>Est. impact / spread</span><b>{liq.impactCostBps} bps / {liq.spreadBps} bps</b></div>
              <div className="kv"><span>Amihud illiquidity</span><b>{liq.amihudIlliquidity}</b></div>
              <div className="kv"><span>Gates</span><b>Intraday {liq.gates.intraday ? '✓' : '✕'} • Swing {liq.gates.swing ? '✓' : '✕'} • F&O proxy {liq.gates.optionsLiquidityProxy ? '✓' : '✕'}</b></div>
              <p className="small muted">{liq.limitations}</p>
            </div>
            <div className="detail-box">
              <h4>Position sizing calculator</h4>
              <div className="calc-grid">
                <label>Capital (₹)<input type="number" value={capital} onChange={e => setCapital(Number(e.target.value))} /></label>
                <label>Risk per trade (%)<input type="number" step="0.1" value={riskPct} onChange={e => setRiskPct(Number(e.target.value))} /></label>
                <label>Stop distance (%)<input type="number" step="0.5" value={stopPct} onChange={e => setStopPct(Number(e.target.value))} /></label>
                <button className="btn" onClick={() => loadDetail(symbol, capital, riskPct, stopPct)}>Calculate</button>
              </div>
              {sz && (
                <>
                  <ScoreBar label="Liquidity score" value={liq.score} />
                  <div className="kv"><span>Max risk amount</span><b>{inr(sz.maxRiskAmount)}</b></div>
                  <div className="kv"><span>Qty by risk</span><b>{sz.qtyByRisk}</b></div>
                  <div className="kv"><span>Qty cap at 5% of ADV</span><b>{sz.qtyByLiquidityCap5PctADV}</b></div>
                  <div className="kv"><span>Recommended quantity</span><b className={scoreColor(sz.recommendedQty > 0 ? 80 : 20)}>{sz.recommendedQty}</b></div>
                  <div className="kv"><span>Order value</span><b>{inr(sz.orderValue)}</b></div>
                  <div className="kv"><span>Participation of 20D ADV</span><b>{fmt(sz.participationOfADVPct)}%</b></div>
                  <div className="kv"><span>Estimated impact cost</span><b>{sz.estimatedImpactBps} bps ≈ {inr(sz.estimatedCostInr)}</b></div>
                  <p className="small warn">{sz.verdict}</p>
                </>
              )}
            </div>
          </div>
        )}
        {detail?.liquidity?.notes?.length > 0 && (
          <ul className="inline-notes">{detail.liquidity.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
        )}
      </Panel>

      <Panel title="Most Liquid NSE Stocks (live scan)" subtitle="Ranked by 20-day average traded value. Click any row for full symbol analysis.">
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Symbol</th><th>Company</th><th>Sector</th><th>LTP</th><th>20D Traded Value</th><th>Impact est.</th><th>Tier</th><th>Liquidity Score</th></tr></thead>
            <tbody>{ranking.slice(0, 30).map(r => (
              <tr key={r.symbol} className="clickable" onClick={() => onSelect(r.symbol)}>
                <td><b>{r.symbol}</b></td><td>{r.name}</td><td><span className="tag">{r.sector}</span></td>
                <td>{inr(r.ltp)}</td><td>₹{r.liq.tradedValue20Cr} Cr</td><td>{r.liq.impactCostBps} bps</td>
                <td>{r.liq.tier}</td><td className={scoreColor(r.score)}><b>{r.score}</b></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
