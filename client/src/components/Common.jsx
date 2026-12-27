import React, { useEffect, useState } from 'react';
import { api, fmt, inr, badgeClass, scoreColor } from '../api.js';
import TradingViewChart from './TradingViewChart.jsx';
import FundamentalMandate from './FundamentalMandate.jsx';

export function Panel({ title, subtitle, children, className = '' }) {
  return (
    <div className={`panel ${className}`}>
      {(title || subtitle) && (
        <div className="panel-head">
          <div>
            {title && <h2>{title}</h2>}
            {subtitle && <p className="muted small" style={{ margin: '6px 0 0' }}>{subtitle}</p>}
          </div>
        </div>
      )}
      {children}
    </div>
  );
}

export function ScoreBar({ label, value, max = 100, hint }) {
  const pct = value === null || value === undefined ? 0 : Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="scorebar" title={hint || ''}>
      <div className="scorebar-head"><span>{label}</span><span className={scoreColor(value)}>{value === null || value === undefined ? 'N/A' : fmt(value, 0)}</span></div>
      <div className="scorebar-track"><div className={`scorebar-fill ${scoreColor(value)}`} style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

export function MacroStrip({ regime }) {
  const cues = regime?.macroCues || [];
  if (!cues.length) return null;
  return (
    <div className="macro-strip">
      {cues.map(c => (
        <div className="macro-chip" key={c.key} title={`${c.label} (${c.symbol}) — ${c.source || ''}`}>
          <span className="macro-label">{c.label}</span>
          <span className="macro-value">{fmt(c.value, 2)}</span>
          {c.changePct !== null && c.changePct !== undefined && (
            <span className={`macro-change ${c.changePct >= 0 ? 'good' : 'bad'}`}>{c.changePct >= 0 ? '+' : ''}{fmt(c.changePct)}%</span>
          )}
        </div>
      ))}
    </div>
  );
}

export function RegimeCard({ regime }) {
  if (!regime) return null;
  const tone = regime.label === 'Risk-on' ? 'good' : regime.label === 'Risk-off' ? 'bad' : 'ok';
  return (
    <div className="panel regime">
      <div className="panel-head">
        <div>
          <p className="eyebrow">Live market regime (India)</p>
          <h2 className={tone}>{regime.label}</h2>
        </div>
        <div className={`regime-pill ${tone}`}>Risk multiplier: {regime.riskMultiplier}x</div>
      </div>
      <div className="regime-grid">
        <div className="metric"><span className="label">NIFTY 50</span><span className="value">{fmt(regime.index?.value)} <small className={regime.index?.changePct >= 0 ? 'good' : 'bad'}>{regime.index?.changePct >= 0 ? '+' : ''}{fmt(regime.index?.changePct)}%</small></span></div>
        <div className="metric"><span className="label">India VIX</span><span className="value">{fmt(regime.vix, 2)}</span></div>
        <div className="metric"><span className="label">NIFTY EMA50 / EMA200</span><span className="value">{fmt(regime.ema50, 0)} / {fmt(regime.ema200, 0)}</span></div>
      </div>
      <p className="regime-note">{regime.note}</p>
      {regime.notes?.length > 0 && (
        <ul className="inline-notes">{regime.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
      )}
    </div>
  );
}

export function SymbolDetailModal({ symbol, onClose }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [capital, setCapital] = useState(200000);
  const [riskPct, setRiskPct] = useState(0.5);
  const [mode, setMode] = useState('live');

  async function load(sym, cap, risk, m) {
    setErr('');
    try {
      const d = await api(`/api/analysis/${sym}?capital=${cap}&riskPct=${risk}&mode=${m}`);
      setData(d);
    } catch (e) { setErr(e.message); setData(null); }
  }
  useEffect(() => { if (symbol) load(symbol, capital, riskPct, mode); }, [symbol, mode]);

  if (!symbol) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <p className="eyebrow">Full NSE symbol analysis</p>
            <h2>{symbol} <span className="muted small">{data?.master?.name}</span></h2>
            <p className="small muted">{data?.master?.sector} • {data?.master?.board} • Series {data?.master?.series} • ISIN {data?.master?.isin}</p>
          </div>
          <div className="modal-actions">
            <select className="select small-select" value={mode} onChange={e => setMode(e.target.value)}>
              <option value="live">Live data</option>
              <option value="demo">Demo fallback</option>
            </select>
            <button className="btn-ghost" onClick={onClose}>Close ✕</button>
          </div>
        </div>

        {err && <div className="error-panel panel">{err}</div>}
        {!data && !err && <div className="loading panel">Fetching live NSE data & computing analysis...</div>}

        {data && (
          <div className="modal-body">
            <div className="detail-top">
              <div><span className="label">Last price</span><span className="big-value">{inr(data.stock.ltp)} <small className={data.stock.changePct >= 0 ? 'good' : 'bad'}>{data.stock.changePct >= 0 ? '+' : ''}{fmt(data.stock.changePct)}%</small></span></div>
              <div><span className="label">Action (swing)</span><span className={badgeClass(data.stock.action)}>{data.stock.action}</span><p className="small muted">Confidence {fmt(data.stock.confidence, 0)}</p></div>
              <div><span className="label">Intraday</span><span className={badgeClass(data.intraday.side)}>{data.intraday.side}</span><p className="small muted">{data.intraday.setup}</p></div>
              <div><span className="label">Data source</span><p className="small">{data.liquidity.dataSource}</p><p className="small"><a className="tv-link" href={data.tradingView?.url} target="_blank" rel="noreferrer">Open live chart in TradingView ↗</a></p></div>
            </div>

            <TradingViewChart symbol={symbol} exchange="NSE" height={520} />

            <div className="detail-grid">
              <div className="detail-box">
                <h4>Mandatory Fundamental Recommendation</h4>
                <FundamentalMandate mandate={data.stock.fundamentalMandate || data.fundamentals.mandate} fundamentals={data.fundamentals.metrics} />
              </div>
              <div className="detail-box">
                <h4>Score breakdown</h4>
                <ScoreBar label="Overall stock" value={data.stock.stockScore} />
                <ScoreBar label="Technical" value={data.stock.scores.technical} />
                <ScoreBar label="Liquidity" value={data.liquidity.score} />
                <ScoreBar label="Smart money" value={data.smartMoney.score} />
                <ScoreBar label="Fundamentals" value={data.stock.scores.fundamental} hint={data.fundamentals.status} />
                <p className="small muted" style={{marginTop:8}}>{data.fundamentals.status}</p>
              </div>
              <div className="detail-box">
                <h4>Liquidity & execution</h4>
                <div className="kv"><span>Tier</span><b>{data.liquidity.tier}</b></div>
                <div className="kv"><span>20D traded value</span><b>₹{data.liquidity.tradedValue20Cr} Cr</b></div>
                <div className="kv"><span>Est. impact cost</span><b>{data.liquidity.impactCostBps} bps</b></div>
                <div className="kv"><span>20D avg volume</span><b>{data.liquidity.volume20Avg.toLocaleString('en-IN')}</b></div>
                <div className="kv"><span>Amihud illiquidity</span><b>{data.liquidity.amihudIlliquidity}</b></div>
                <div className="kv"><span>Gates</span><b>Intraday {data.liquidity.gates.intraday ? '✓' : '✕'} • Swing {data.liquidity.gates.swing ? '✓' : '✕'}</b></div>
                <div className="sizing-row">
                  <label>Capital ₹<input type="number" value={capital} onChange={e => setCapital(Number(e.target.value))} /></label>
                  <label>Risk %<input type="number" step="0.1" value={riskPct} onChange={e => setRiskPct(Number(e.target.value))} /></label>
                  <button className="btn-small" onClick={() => load(symbol, capital, riskPct, mode)}>Recalc</button>
                </div>
                {data.liquiditySizing && (
                  <div className="sizing-result small">
                    Qty <b>{data.liquiditySizing.recommendedQty}</b> (risk qty {data.liquiditySizing.qtyByRisk}, 5% ADV cap {data.liquiditySizing.qtyByLiquidityCap5PctADV}) • Order {inr(data.liquiditySizing.orderValue)} • {fmt(data.liquiditySizing.participationOfADVPct)}% of ADV • est. cost {inr(data.liquiditySizing.estimatedCostInr)} — {data.liquiditySizing.verdict}
                  </div>
                )}
              </div>
              <div className="detail-box">
                <h4>Smart money footprint</h4>
                <span className={badgeClass(data.smartMoney.regime)}>{data.smartMoney.regime}</span>
                <div className="kv"><span>CMF(20)</span><b>{data.smartMoney.cmf20}</b></div>
                <div className="kv"><span>OBV 20D slope</span><b>{data.smartMoney.obvSlope20Pct}%</b></div>
                <div className="kv"><span>Up/Down volume</span><b>{data.smartMoney.upDownVolumeRatio}x</b></div>
                <div className="kv"><span>Absorption days</span><b>{data.smartMoney.absorptionDays20}</b></div>
                <div className="kv"><span>Divergence</span><b>{data.smartMoney.divergence}</b></div>
                <div className="kv"><span>NSE bulk/block deals</span><b>{data.smartMoney.deals.count} (net ₹{data.smartMoney.deals.netValueCr} Cr)</b></div>
                <ul className="small muted compact-list">{data.smartMoney.signals.map((s, i) => <li key={i}>{s}</li>)}</ul>
              </div>
            </div>

            <div className="detail-box">
              <h4>Technical context</h4>
              <div className="detail-grid" style={{marginTop:8}}>
                <div><div className="kv"><span>Trend</span><b>{data.technical.trend}</b></div>
                <div className="kv"><span>EMA 20/50/200</span><b>{data.technical.ema20} / {data.technical.ema50} / {data.technical.ema200}</b></div>
                <div className="kv"><span>RSI(14) / ATR</span><b>{data.technical.rsi14} / {inr(data.technical.atr14)}</b></div></div>
                <div><div className="kv"><span>VWAP(20D) / 52W range</span><b>{data.technical.vwap20} / {data.technical.low52}–{data.technical.high52}</b></div>
                <div className="kv"><span>5D / 20D return</span><b>{data.technical.ret5d}% / {data.technical.ret20d}%</b></div>
                <div className="kv"><span>TradingView</span><b><a className="tv-link" href={data.tradingView?.url} target="_blank" rel="noreferrer">{data.tradingView?.symbol} ↗</a></b></div></div>
              </div>
            </div>

            <div className="detail-box">
              <h4>Trade plans</h4>
              <div className="plans-grid">
                <div><p className="label">Swing / Positional</p><p className="small">Entry {data.stock.plan.entry.map(inr).join(' - ')} • Stop <span className="bad">{inr(data.stock.plan.stop)}</span> • Targets <span className="good">{data.stock.plan.targets.map(inr).join(' / ')}</span> • R:R {data.stock.plan.rr}</p><ul className="small compact-list">{data.stock.reasons.map((r, i) => <li key={i}>{r}</li>)}</ul><ul className="small risks compact-list">{data.stock.risks.map((r, i) => <li key={i}>{r}</li>)}</ul></div>
                <div><p className="label">Intraday</p><p className="small">Entry {data.intraday.entry ? inr(data.intraday.entry) : '-'} • Stop <span className="bad">{data.intraday.stop ? inr(data.intraday.stop) : '-'}</span> • Targets <span className="good">{data.intraday.targets.map(inr).join(' / ') || '-'}</span> • Qty {data.intraday.qty}</p><ul className="small compact-list">{data.intraday.reasons.map((r, i) => <li key={i}>{r}</li>)}</ul><ul className="small risks compact-list">{data.intraday.notes.map((r, i) => <li key={i}>{r}</li>)}</ul></div>
                <div><p className="label">Options (indicative)</p><p className="small"><b>{data.options.bias} • {data.options.strategy}</b> • IV {data.options.iv} (IVR {data.options.ivRank}) • Max profit {inr(data.options.maxProfit)} / Max loss {inr(data.options.maxLoss)}</p><p className="small muted">{data.options.legs.map(l => `${l.action} ${l.strike}${l.type}`).join(' | ')}</p><p className="small muted">{data.options.greeksNote}</p></div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
