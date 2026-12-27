import React from 'react';
import { badgeClass } from '../api.js';

export default function FundamentalMandate({ mandate, fundamentals, compact = false }) {
  if (!mandate) return null;
  const tone = mandate.verdict === 'STRONG' ? 'good' : mandate.verdict === 'GOOD' ? 'good' : mandate.verdict === 'MIXED' ? 'ok' : mandate.verdict === 'WEAK' ? 'bad' : 'ok';
  return (
    <div className={mandate }>
      <div className="mandate-head">
        <div>
          <p className="eyebrow">Mandatory Fundamental Check</p>
          <h4 className={tone} style={{ margin: '2px 0' }}>{mandate.verdict}</h4>
          <p className="small muted" style={{ margin: 0 }}>{mandate.action}</p>
        </div>
        <span className={badgeClass(mandate.verdict === 'STRONG' || mandate.verdict === 'GOOD' ? 'BUY' : mandate.verdict === 'WEAK' ? 'AVOID' : 'WATCH')}>
          {mandate.gates?.verified ? 'Verified snapshot' : 'Unverified'}
        </span>
      </div>
      <p className="small" style={{ marginTop: 8 }}>{mandate.summary}</p>
      <div className="mandate-metrics">
        <div><span className="label">Quality</span><b className={mandate.quality >= 65 ? 'good' : mandate.quality !== null ? 'ok' : 'muted'}>{mandate.quality ?? 'N/A'}</b></div>
        <div><span className="label">Valuation</span><b className={mandate.valuation >= 60 ? 'good' : mandate.valuation !== null ? 'ok' : 'muted'}>{mandate.valuation ?? 'N/A'}</b></div>
        <div><span className="label">Safety</span><b className={mandate.safety >= 60 ? 'good' : mandate.safety !== null ? 'bad' : 'muted'}>{mandate.safety ?? 'N/A'}</b></div>
        <div><span className="label">Growth</span><b className={mandate.growth >= 60 ? 'good' : mandate.growth !== null ? 'ok' : 'muted'}>{mandate.growth ?? 'N/A'}</b></div>
      </div>
      {fundamentals && (
        <p className="small muted" style={{ marginTop: 8 }}>
          ROE {fundamentals.roe}% • ROCE {fundamentals.roce}% • D/E {fundamentals.de} • Rev {fundamentals.revG}% • EPS {fundamentals.epsG}% • OPM {fundamentals.opm}% • P/E {fundamentals.pe} • P/B {fundamentals.pb} • Pledge {fundamentals.pledge}%
        </p>
      )}
      {!!mandate.positives?.length && <p className="small good">+ {mandate.positives.join(' • ')}</p>}
      {!!mandate.concerns?.length && <p className="small bad">- {mandate.concerns.join(' • ')}</p>}
      {!compact && !!mandate.checklist?.length && (
        <ul className="small muted compact-list">{mandate.checklist.map((c, i) => <li key={i}>{c}</li>)}</ul>
      )}
    </div>
  );
}
