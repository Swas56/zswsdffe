import React from 'react';
import { fmt, inr, badgeClass } from '../api.js';
import { ScoreBar } from './Common.jsx';
import FundamentalMandate from './FundamentalMandate.jsx';

export function StockCard({ p, onSelect }) {
  return (
    <div className="card" onClick={() => onSelect(p.symbol)}>
      <div className="card-top">
        <div>
          <div className="symbol-row">
            <h3>{p.symbol}</h3>
            <span className={badgeClass(p.action)}>{p.action}</span>
            <span className="muted small">{p.sector}</span>
          </div>
          <p className="name">{p.name}</p>
        </div>
        <div className="price-block">
          <div className="ltp">{inr(p.ltp)}</div>
          <div className={p.changePct >= 0 ? 'good small' : 'bad small'}>{p.changePct >= 0 ? '+' : ''}{fmt(p.changePct)}%</div>
        </div>
      </div>

      <div className="scores">
        <ScoreBar label="Overall confidence" value={p.confidence} />
        <div className="score-grid-4">
          <ScoreBar label="Technical" value={p.scores.technical} />
          <ScoreBar label="Liquidity" value={p.scores.liquidity} />
          <ScoreBar label="Smart money" value={p.scores.smartMoney} />
          <ScoreBar label="Fundamental" value={p.scores.fundamental} hint={p.fundamentalStatus} />
        </div>
      </div>
      <FundamentalMandate mandate={p.fundamentalMandate} fundamentals={p.metrics} compact />

      <div className="plan">
        <div><span className="label">Entry zone</span><span className="value">{inr(p.plan.entry[0])} - {inr(p.plan.entry[1])}</span></div>
        <div><span className="label">Stop / invalidation</span><span className="value bad">{inr(p.plan.stop)}</span></div>
        <div><span className="label">Targets</span><span className="value good">{inr(p.plan.targets[0])} / {inr(p.plan.targets[1])}</span></div>
        <div><span className="label">Pos. size / max loss</span><span className="value">{fmt(p.position.capitalPct, 2)}% / {fmt(p.position.maxLossPct, 2)}%</span></div>
      </div>

      <div className="tags">
        <span className="tag">Trend: {p.metrics.trend}</span>
        <span className="tag">₹{p.liquiditySnapshot.tradedValue20Cr} Cr/day ({p.liquiditySnapshot.tier})</span>
        <span className="tag">Impact ~{p.liquiditySnapshot.impactCostBps} bps</span>
        <span className="tag">{p.smartMoneySnapshot.regime}</span>
        <span className="tag">RSI {fmt(p.metrics.rsi14, 1)}</span>
        <span className="tag">R:R {p.plan.rr}</span>
      </div>

      <div className="reasons">
        <div><p className="label">Why</p><ul>{p.reasons.map((r, i) => <li key={i}>{r}</li>)}</ul></div>
        <div><p className="label">Risks / gates</p><ul className="risks">{p.risks.map((r, i) => <li key={i}>{r}</li>)}</ul></div>
      </div>
      <p className="small muted source-line">Source: {p.source} • {p.fundamentalStatus} • Click for full analysis</p>
    </div>
  );
}

export function IntradayCard({ p, onSelect }) {
  return (
    <div className="card" onClick={() => onSelect(p.symbol)}>
      <div className="card-top">
        <div>
          <div className="symbol-row">
            <h3>{p.symbol}</h3>
            <span className={badgeClass(p.side)}>{p.side}</span>
            <span className="muted small">{p.sector}</span>
          </div>
          <p className="name">{p.name}</p>
        </div>
        <div className="price-block">
          <div className="ltp">{inr(p.ltp)}</div>
          <div className={p.changePct >= 0 ? 'good small' : 'bad small'}>{p.changePct >= 0 ? '+' : ''}{fmt(p.changePct)}%</div>
        </div>
      </div>
      <div className="scores">
        <ScoreBar label="Setup score" value={p.score} />
        <div className="score-grid-3">
          <ScoreBar label="Liquidity" value={p.liquidity.score} />
          <ScoreBar label="Smart money" value={p.smartMoney.score} />
        </div>
      </div>
      <div className="plan">
        <div><span className="label">Setup</span><span className="value">{p.setup}</span></div>
        <div><span className="label">Entry / Stop</span><span className="value">{p.entry ? inr(p.entry) : '-'} <span className="bad">/ {p.stop ? inr(p.stop) : '-'}</span></span></div>
        <div><span className="label">Targets</span><span className="value good">{p.targets?.length ? p.targets.map(inr).join(' / ') : '-'}</span></div>
        <div><span className="label">Qty (₹2L, 0.5% risk)</span><span className="value">{p.qty || '-'} <span className="small muted">(ADV cap {p.qtyByLiqCap})</span></span></div>
      </div>
      <div className="tags">
        <span className="tag">VWAP~ {fmt(p.indicators.vwap, 0)}</span>
        <span className="tag">RSI {fmt(p.indicators.rsi14, 1)}</span>
        <span className="tag">ATR {fmt(p.indicators.atr14, 1)}</span>
        <span className="tag">Vol x{fmt(p.indicators.volRatio, 2)}</span>
        <span className="tag">CMF {fmt(p.indicators.cmf20, 2)}</span>
        <span className="tag">₹{p.liquidity.tier === 'Highly Liquid' ? 'High liquidity' : p.liquidity.tier}</span>
      </div>
      <p className="small muted time-window">Valid: {p.timeWindow}</p>
      <div className="reasons">
        <div><p className="label">Signals</p><ul>{(p.reasons.length ? p.reasons : ['No strong supportive signals']).map((r, i) => <li key={i}>{r}</li>)}</ul></div>
        <div><p className="label">Avoid / cautions</p><ul className="risks">{(p.notes.length ? p.notes : ['Use stop-loss']).map((r, i) => <li key={i}>{r}</li>)}</ul></div>
      </div>
    </div>
  );
}

export function OptionsCard({ p, onSelect }) {
  return (
    <div className="card" onClick={() => onSelect(p.symbol)}>
      <div className="card-top">
        <div>
          <div className="symbol-row">
            <h3>{p.symbol}</h3>
            <span className={badgeClass(p.bias)}>{p.bias}</span>
            <span className="muted small">Expiry: {p.expiry}</span>
          </div>
          <p className="name">{p.name} • {p.strategy}</p>
        </div>
        <div className="price-block">
          <div className="ltp">{inr(p.ltp)}</div>
          <div className="small muted">Est. IV {fmt(p.iv, 1)} | IVR {p.ivRank}</div>
        </div>
      </div>
      <div className="scores"><ScoreBar label="Confidence" value={p.confidence} /></div>
      <div className="legs">
        <p className="label">Legs (demo lot: {p.lotSize})</p>
        <div className="legs-table">{p.legs.map((leg, i) => (
          <div className="leg-row" key={i}>
            <span className={leg.action === 'BUY' ? 'good' : 'bad'}>{leg.action}</span>
            <span>{leg.strike} {leg.type}</span>
            <span className="muted">Δ {leg.delta}</span>
          </div>
        ))}</div>
      </div>
      <div className="plan">
        <div><span className="label">Max profit</span><span className="value good">{inr(p.maxProfit)}</span></div>
        <div><span className="label">Max loss</span><span className="value bad">{inr(p.maxLoss)}</span></div>
        <div><span className="label">Breakeven</span><span className="value">{p.breakeven}</span></div>
        <div><span className="label">IV environment</span><span className="value">{p.ivEnv}</span></div>
      </div>
      <p className="small"><span className="label">Thesis: </span>{p.thesis}</p>
      <p className="small"><span className="label">Exit: </span>{p.exit}</p>
      <p className="small warn"><span className="label">Event/risk: </span>{p.eventRisk}</p>
      <p className="small muted">{p.greeksNote}</p>
      <p className="small muted">{p.liquidityGate}</p>
    </div>
  );
}
