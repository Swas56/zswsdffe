import React, { useEffect, useState } from 'react';
import { api, fmt } from '../api.js';
import { Panel } from './Common.jsx';

export default function KnowledgeTab() {
  const [data, setData] = useState(null);
  const [articles, setArticles] = useState([]);
  const [selected, setSelected] = useState(null);
  const [category, setCategory] = useState('ALL');
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');

  async function load() {
    setErr('');
    try {
      const [k, a] = await Promise.all([api('/knowledge'), api('/knowledge/articles')]);
      setData(k); setArticles(a.articles);
      if (!selected && a.articles.length) setSelected(a.articles[0].id);
    } catch (e) { setErr(e.message); }
  }
  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (!selected) return;
    api(`/knowledge/articles/${selected}`).then(setSelectedArticle => setFullArticle(setSelectedArticle)).catch(() => {});
  }, [selected]);
  const [fullArticle, setFullArticle] = useState(null);

  const filtered = articles.filter(a => (category === 'ALL' || a.category === category) && (!q || (a.title + a.summary).toLowerCase().includes(q.toLowerCase())));

  return (
    <div className="tab-stack">
      {err && <div className="panel error-panel">{err}</div>}
      {data && (
        <>
          <Panel title="Global & Domestic Macro Cues (live)" subtitle="Prices and % change from Yahoo Finance indices/FX/commodities; interpretation notes update with the market.">
            <div className="macro-grid">{data.macro.cues.map(c => (
              <div className="macro-card" key={c.key}>
                <span className="label">{c.label} <small className="muted">{c.group}</small></span>
                <span className="macro-card-val">{fmt(c.value)} <small className={c.changePct >= 0 ? 'good' : 'bad'}>{c.changePct !== null ? `${c.changePct >= 0 ? '+' : ''}${fmt(c.changePct)}%` : ''}</small></span>
              </div>
            ))}</div>
            <ul className="inline-notes">{data.macro.interpretation.map((n, i) => <li key={i}>{n}</li>)}</ul>
          </Panel>

          <div className="two-col">
            <Panel title="Market Breadth" subtitle={`Based on ${data.scannedSymbols} scanned NSE symbols`}>
              {data.breadth ? (
                <>
                  <div className="kv"><span>Advancers / Decliners</span><b><span className="good">{data.breadth.advancers}</span> / <span className="bad">{data.breadth.decliners}</span> (A/D {data.breadth.advanceDeclineRatio})</b></div>
                  <div className="kv"><span>Breadth (advancers %)</span><b>{data.breadth.breadthPct}%</b></div>
                  <div className="kv"><span>Above EMA20 / EMA50 / EMA200</span><b>{data.breadth.pctAboveEma20}% / {data.breadth.pctAboveEma50}% / {data.breadth.pctAboveEma200}%</b></div>
                  <div className="kv"><span>New 20D highs / lows</span><b>{data.breadth.new20DayHighs} / {data.breadth.new20DayLows}</b></div>
                  <p className="small warn">{data.breadth.note}</p>
                </>
              ) : <p className="small muted">Run a full universe scan to compute breadth across all NSE stocks.</p>}
            </Panel>
            <Panel title="Upcoming Events & Calendar" subtitle="Indicative dates — verify with NSE/BSE/MoSPI/RBI/US BLS calendars.">
              <div className="table-wrap"><table className="data-table">
                <thead><tr><th>Date</th><th>Event</th><th>Type</th><th>Why it matters</th></tr></thead>
                <tbody>{data.events.map((e, i) => <tr key={i}><td className="small">{e.date}</td><td><b>{e.title}</b></td><td><span className="tag">{e.category}</span></td><td className="small muted">{e.note}</td></tr>)}</tbody>
              </table></div>
            </Panel>
          </div>

          <Panel title="Sector Rotation (20-day average return of scanned stocks)" subtitle="Strong sectors + strong stock fundamentals + accumulation = higher probability setups.">
            <div className="sector-bars">{data.sectorRotation.slice(0, 20).map(s => (
              <div className="sector-row" key={s.sector}>
                <span className="sector-name">{s.sector}</span>
                <div className="sector-track"><div className={`sector-fill ${s.avg20dPct >= 0 ? 'good-bg' : 'bad-bg'}`} style={{ width: `${Math.min(100, Math.abs(s.avg20dPct) * 5)}%` }} /></div>
                <span className={s.avg20dPct >= 0 ? 'good' : 'bad'}>{s.avg20dPct >= 0 ? '+' : ''}{s.avg20dPct}%</span>
                <span className="small muted">1D {s.avg1dPct >= 0 ? '+' : ''}{s.avg1dPct}% • {s.stocks} stocks • breadth {s.breadthPct}%</span>
              </div>
            ))}</div>
          </Panel>

          <Panel title="Data Sources & Transparency" subtitle="What is live, what is estimated, and what needs a paid vendor/broker adapter.">
            <div className="table-wrap"><table className="data-table">
              <thead><tr><th>Source</th><th>Role</th><th>Status</th><th>Refresh</th></tr></thead>
              <tbody>{data.sources.map((s, i) => (
                <tr key={i}><td><b>{s.name}</b><br/><a className="small muted" href={s.url} target="_blank" rel="noreferrer">{s.url}</a></td><td className="small">{s.role}</td><td className="small">{s.status}</td><td className="small muted">{s.refresh}</td></tr>
              ))}</tbody>
            </table></div>
          </Panel>
        </>
      )}

      <Panel title="Trading Knowledge Library" subtitle="Liquidity, smart money, fundamentals, technicals, intraday, options, macro, risk and Indian market structure.">
        <div className="filters">
          <select className="select" value={category} onChange={e => setCategory(e.target.value)}>
            <option value="ALL">All categories</option>
            {(data?.categories || []).map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <input className="search" placeholder="Search articles..." value={q} onChange={e => setQ(e.target.value)} />
        </div>
        <div className="knowledge-layout">
          <div className="article-list">
            {filtered.map(a => (
              <button key={a.id} className={`article-item ${selected === a.id ? 'active' : ''}`} onClick={() => setSelected(a.id)}>
                <span className="tag">{a.category}</span>
                <b>{a.title}</b>
                <span className="small muted">{a.level}</span>
              </button>
            ))}
          </div>
          <div className="article-content">
            {fullArticle && (
              <>
                <p className="eyebrow">{fullArticle.category} • {fullArticle.level}</p>
                <h3>{fullArticle.title}</h3>
                <p>{fullArticle.summary}</p>
                {fullArticle.sections.map((s, i) => (
                  <div key={i} className="article-section"><h4>{s.heading}</h4><p>{s.body}</p></div>
                ))}
                {fullArticle.formulas?.length > 0 && (
                  <div className="formula-box"><p className="label">Key formulas</p>{fullArticle.formulas.map((f, i) => <code key={i}>{f}</code>)}</div>
                )}
              </>
            )}
          </div>
        </div>
      </Panel>
    </div>
  );
}
