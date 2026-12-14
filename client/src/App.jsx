import React, { useEffect, useMemo, useState } from 'react';

const TABS = [
  { id: 'stocks', label: 'Stocks (Swing/Positional)' },
  { id: 'intraday', label: 'Intraday' },
  { id: 'options', label: 'Options' },
  { id: 'method', label: 'Methodology & Risk' },
];

const fmt = (n, d = 2) => (n === null || n === undefined || Number.isNaN(n) ? '-' : Number(n).toFixed(d));
const inr = (n) => (n === null || n === undefined ? '-' : `₹${Number(n).toLocaleString('en-IN')}`);

function badgeClass(action) {
  if (action === 'BUY' || action === 'LONG') return 'badge buy';
  if (action === 'ACCUMULATE') return 'badge acc';
  if (action === 'SHORT') return 'badge short';
  if (action === 'AVOID' || action === 'NO TRADE') return 'badge avoid';
  return 'badge watch';
}

function scoreColor(v) {
  if (v >= 70) return 'good';
  if (v >= 55) return 'ok';
  return 'bad';
}

function ScoreBar({ label, value, max = 100 }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="scorebar">
      <div className="scorebar-head"><span>{label}</span><span className={scoreColor(value)}>{fmt(value, 0)}</span></div>
      <div className="scorebar-track"><div className={`scorebar-fill ${scoreColor(value)}`} style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

function RegimeCard({ regime }) {
  if (!regime) return null;
  const tone = regime.label === 'Risk-on' ? 'good' : regime.label === 'Risk-off' ? 'bad' : 'ok';
  return (
    <div className="panel regime">
      <div className="panel-head">
        <div>
          <p className="eyebrow">Market regime (India)</p>
          <h2 className={tone}>{regime.label}</h2>
        </div>
        <div className={`regime-pill ${tone}`}>Risk multiplier: {regime.riskMultiplier}x</div>
      </div>
      <div className="regime-grid">
        <div className="metric"><span className="label">{regime.index?.name}</span><span className="value">{fmt(regime.index?.value, 2)} <small className={regime.index?.changePct >= 0 ? 'good' : 'bad'}>{regime.index?.changePct >= 0 ? '+' : ''}{fmt(regime.index?.changePct)}%</small></span></div>
        <div className="metric"><span className="label">India VIX (demo)</span><span className="value">{fmt(regime.vix, 2)}</span></div>
        <div className="metric"><span className="label">Index EMA50 / EMA200</span><span className="value">{fmt(regime.ema50,0)} / {fmt(regime.ema200,0)}</span></div>
      </div>
      <p className="regime-note">{regime.note}</p>
    </div>
  );
}

function StockCard({ p }) {
  return (
    <div className="card">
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
        <div className="score-grid">
          <ScoreBar label="Fundamental" value={p.scores.fundamental} />
          <ScoreBar label="Technical" value={p.scores.technical} />
          <ScoreBar label="Risk quality" value={p.scores.risk} />
        </div>
      </div>

      <div className="plan">
        <div><span className="label">Entry zone</span><span className="value">{inr(p.plan.entry[0])} - {inr(p.plan.entry[1])}</span></div>
        <div><span className="label">Stop / invalidation</span><span className="value bad">{inr(p.plan.stop)}</span></div>
        <div><span className="label">Targets</span><span className="value good">{inr(p.plan.targets[0])} / {inr(p.plan.targets[1])}</span></div>
        <div><span className="label">Pos. size / max loss</span><span className="value">{fmt(p.position.capitalPct,2)}% capital / {fmt(p.position.maxLossPct,2)}%</span></div>
      </div>

      <div className="tags">
        <span className="tag">Trend: {p.metrics.trend}</span>
        <span className="tag">RSI: {fmt(p.metrics.rsi14,1)}</span>
        <span className="tag">ROE: {fmt(p.metrics.roe,1)}%</span>
        <span className="tag">D/E: {fmt(p.metrics.de,2)}</span>
        <span className="tag">R:R {p.plan.rr}</span>
      </div>

      <div className="reasons">
        <div>
          <p className="label">Why</p>
          <ul>{p.reasons.map((r, i) => <li key={i}>{r}</li>)}</ul>
        </div>
        <div>
          <p className="label">Risks</p>
          <ul className="risks">{p.risks.map((r, i) => <li key={i}>{r}</li>)}</ul>
        </div>
      </div>
    </div>
  );
}

function IntradayCard({ p }) {
  return (
    <div className="card">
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
      </div>
      <div className="plan">
        <div><span className="label">Setup</span><span className="value">{p.setup}</span></div>
        <div><span className="label">Entry / Stop</span><span className="value">{p.entry ? inr(p.entry) : '-'} <span className="bad">/ {p.stop ? inr(p.stop) : '-'}</span></span></div>
        <div><span className="label">Targets</span><span className="value good">{p.targets?.length ? p.targets.map(inr).join(' / ') : '-'}</span></div>
        <div><span className="label">Qty (₹2L ref, 0.5% risk)</span><span className="value">{p.qty || '-'} (max loss {inr(p.maxRiskAmount)})</span></div>
      </div>
      <div className="tags">
        <span className="tag">VWAP~ {fmt(p.indicators.vwapProxy,0)}</span>
        <span className="tag">RSI {fmt(p.indicators.rsi14,1)}</span>
        <span className="tag">ATR {fmt(p.indicators.atr14,1)}</span>
        <span className="tag">Vol x{fmt(p.indicators.volRatio,2)}</span>
        <span className="tag">R:R {p.rr}</span>
      </div>
      <p className="small muted time-window">Valid: {p.timeWindow}</p>
      <div className="reasons">
        <div>
          <p className="label">Signals</p>
          <ul>{(p.reasons.length ? p.reasons : ['No strong supportive signals']).map((r, i) => <li key={i}>{r}</li>)}</ul>
        </div>
        <div>
          <p className="label">Avoid / cautions</p>
          <ul className="risks">{(p.notes.length ? p.notes : ['Use stop-loss']).map((r, i) => <li key={i}>{r}</li>)}</ul>
        </div>
      </div>
    </div>
  );
}

function OptionsCard({ p }) {
  return (
    <div className="card">
      <div className="card-top">
        <div>
          <div className="symbol-row">
            <h3>{p.symbol}</h3>
            <span className={badgeClass(p.bias === 'Bullish' ? 'BUY' : p.bias === 'Bearish' ? 'SHORT' : 'WATCH')}>{p.bias}</span>
            <span className="muted small">Expiry: {p.expiry}</span>
          </div>
          <p className="name">{p.name} • {p.strategy}</p>
        </div>
        <div className="price-block">
          <div className="ltp">{inr(p.ltp)}</div>
          <div className="small muted">IV {fmt(p.iv,1)} | IVR {p.ivRank}</div>
        </div>
      </div>
      <div className="scores"><ScoreBar label="Confidence" value={p.confidence} /></div>
      <div className="legs">
        <p className="label">Legs (lot: {p.lotSize})</p>
        <div className="legs-table">
          {p.legs.map((leg, i) => (
            <div className="leg-row" key={i}>
              <span className={leg.action === 'BUY' ? 'good' : 'bad'}>{leg.action}</span>
              <span>{leg.strike} {leg.type}</span>
              <span className="muted">Δ {leg.delta}</span>
            </div>
          ))}
        </div>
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
    </div>
  );
}

function Methodology() {
  return (
    <div className="method">
      <div className="panel">
        <h3>What this app analyzes (Indian market)</h3>
        <div className="method-grid">
          <div className="method-item"><h4>Fundamentals</h4><p>Revenue/EPS growth, ROE/ROCE, margins, debt/equity, promoter pledge, valuation sanity. Produces a Fundamental Score and red flags.</p></div>
          <div className="method-item"><h4>Technicals</h4><p>Trend (EMA 20/50/200), RSI, ATR, volume expansion, 20D breakout/range, support/invalidation. Produces a Technical Score and setup.</p></div>
          <div className="method-item"><h4>Derivatives / Options</h4><p>Direction + IV environment to select defined-risk strategies (spreads/iron condor). Shows indicative delta, max profit/loss, breakeven, and exit rules.</p></div>
          <div className="method-item"><h4>Sentiment & Regime</h4><p>Momentum/news proxy and market regime (NIFTY trend + India VIX demo) to adjust confidence and position size.</p></div>
          <div className="method-item"><h4>Risk & Execution</h4><p>Liquidity filter, ATR-based stops, fixed-fraction risk sizing, max daily loss, R:R minimum, and no-trade conditions.</p></div>
          <div className="method-item"><h4>Transparency</h4><p>Every recommendation includes reasons, risks, score breakdown, and an invalidation/stop level. No guaranteed-return claims.</p></div>
        </div>
      </div>

      <div className="panel warn-panel">
        <h3>Risk rules (built into the recommendations)</h3>
        <ul className="rules">
          <li><strong>Max risk per trade:</strong> 0.5% of capital (intraday) / 0.25–1% (swing) — position size is calculated from stop distance.</li>
          <li><strong>Max daily loss:</strong> stop trading after 2% daily drawdown.</li>
          <li><strong>Mandatory stop-loss:</strong> every trade has an invalidation level; no averaging down on losers.</li>
          <li><strong>Minimum R:R:</strong> 1:1.5 for intraday, 1:2+ preferred for swing.</li>
          <li><strong>Options:</strong> defined-risk strategies only by default, avoid illiquid strikes, avoid event risk unless planned.</li>
          <li><strong>No-trade filter:</strong> low liquidity, choppy regime, major event pending, or poor risk-reward = no recommendation.</li>
        </ul>
      </div>

      <div className="panel">
        <h3>How to connect real Indian market data (production)</h3>
        <p className="muted">This build runs on realistic <strong>demo data</strong> so it works immediately. To go live, replace the server's <code>loadMarketData()</code> with adapters:</p>
        <ol className="rules">
          <li><strong>Prices/OHLCV:</strong> NSE/BSE vendor or broker API (Zerodha Kite, Upstox, Angel, Fyers, Dhan, etc.). Use websockets for intraday.</li>
          <li><strong>Fundamentals:</strong> Screener/Trendlyne/Tijori or exchange filings (BSE/NSE corporate filings), quarterly results.</li>
          <li><strong>Options chain:</strong> NSE option chain/broker API for OI, OI change, IV, bid-ask, Greeks.</li>
          <li><strong>News/events:</strong> news API + earnings/economic calendar (RBI policy, CPI, results dates).</li>
          <li><strong>Execution:</strong> add a broker adapter for paper/live orders only after backtesting and risk controls.</li>
        </ol>
        <p className="small muted">Also handle: symbol master/lot sizes, corporate actions, exchange holidays, rate limits, and SEBI compliance if offering to others.</p>
      </div>
    </div>
  );
}

export default function App() {
  const [tab, setTab] = useState('stocks');
  const [stocks, setStocks] = useState(null);
  const [intraday, setIntraday] = useState(null);
  const [options, setOptions] = useState(null);
  const [regime, setRegime] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [sRes, iRes, oRes] = await Promise.all([
        fetch('/api/recommendations/stocks'),
        fetch('/api/recommendations/intraday'),
        fetch('/api/recommendations/options'),
      ]);
      if (!sRes.ok || !iRes.ok || !oRes.ok) throw new Error('API request failed. Make sure the server is running on port 5000.');
      const [sData, iData, oData] = await Promise.all([sRes.json(), iRes.json(), oRes.json()]);
      setStocks(sData);
      setIntraday(iData);
      setOptions(oData);
      setRegime(sData.regime);
    } catch (e) {
      setError(e.message || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  const filteredStocks = useMemo(() => {
    const list = stocks?.picks || [];
    return list.filter(p => {
      const q = query.trim().toLowerCase();
      const matchQ = !q || p.symbol.toLowerCase().includes(q) || p.name.toLowerCase().includes(q) || p.sector.toLowerCase().includes(q);
      const matchA = actionFilter === 'ALL' || p.action === actionFilter;
      return matchQ && matchA;
    });
  }, [stocks, query, actionFilter]);

  const filteredIntraday = useMemo(() => {
    const list = intraday?.picks || [];
    return list.filter(p => {
      const q = query.trim().toLowerCase();
      const matchQ = !q || p.symbol.toLowerCase().includes(q) || p.name.toLowerCase().includes(q);
      const matchA = actionFilter === 'ALL' || p.side === actionFilter;
      return matchQ && matchA;
    });
  }, [intraday, query, actionFilter]);

  const filteredOptions = useMemo(() => {
    const list = options?.picks || [];
    return list.filter(p => {
      const q = query.trim().toLowerCase();
      const matchQ = !q || p.symbol.toLowerCase().includes(q) || p.name.toLowerCase().includes(q);
      const matchA = actionFilter === 'ALL' || p.bias.toUpperCase() === actionFilter;
      return matchQ && matchA;
    });
  }, [options, query, actionFilter]);

  const summary = stocks?.summary;

  return (
    <div className="app">
      <header className="header">
        <div className="brand">
          <div className="logo">MS</div>
          <div>
            <p className="eyebrow">Indian Market Decision Support</p>
            <h1>MarketSense <span className="accent">India</span></h1>
            <p className="sub">Fundamentals + technicals + options analytics for stock, intraday & F&O recommendations.</p>
          </div>
        </div>
        <div className="header-actions">
          <button className="btn" onClick={load} disabled={loading}>{loading ? 'Refreshing...' : 'Refresh analysis'}</button>
          <div className="asof">As of: {stocks?.asOf ? new Date(stocks.asOf).toLocaleString('en-IN') : '-'}</div>
        </div>
      </header>

      <div className="disclaimer-bar">
        <strong>Demo / educational only.</strong> Not SEBI-registered investment advice. Recommendations are rule-based on sample data; verify with live NSE/broker data before any trade. Trading involves substantial risk.
      </div>

      {error && (
        <div className="panel error-panel">
          <strong>Could not load recommendations.</strong>
          <p>{error}</p>
          <p className="small muted">Start the server: <code>cd server</code> then <code>npm.cmd install</code> then <code>npm.cmd run dev</code> (port 5000). Then start the client on port 5173.</p>
        </div>
      )}

      <RegimeCard regime={regime} />

      {summary && (
        <div className="summary-row">
          <div className="summary-card"><span className="label">BUY</span><span className="value good">{summary.buy}</span></div>
          <div className="summary-card"><span className="label">ACCUMULATE</span><span className="value" style={{color:'#7dd3a8'}}>{summary.accumulate}</span></div>
          <div className="summary-card"><span className="label">WATCH</span><span className="value ok">{summary.watch}</span></div>
          <div className="summary-card"><span className="label">AVOID</span><span className="value bad">{summary.avoid}</span></div>
          <div className="summary-card"><span className="label">Universe</span><span className="value">{stocks?.picks?.length || 0} NSE stocks</span></div>
        </div>
      )}

      <div className="tabs">
        {TABS.map(t => (
          <button key={t.id} className={`tab ${tab === t.id ? 'active' : ''}`} onClick={() => { setTab(t.id); setActionFilter('ALL'); setQuery(''); }}>
            {t.label}
          </button>
        ))}
      </div>

      {tab !== 'method' && (
        <div className="filters">
          <input className="search" placeholder="Search symbol, name, sector..." value={query} onChange={e => setQuery(e.target.value)} />
          {tab === 'stocks' && (
            <select className="select" value={actionFilter} onChange={e => setActionFilter(e.target.value)}>
              <option value="ALL">All actions</option>
              <option value="BUY">BUY</option>
              <option value="ACCUMULATE">ACCUMULATE</option>
              <option value="WATCH">WATCH</option>
              <option value="AVOID">AVOID</option>
            </select>
          )}
          {tab === 'intraday' && (
            <select className="select" value={actionFilter} onChange={e => setActionFilter(e.target.value)}>
              <option value="ALL">All sides</option>
              <option value="LONG">LONG</option>
              <option value="SHORT">SHORT</option>
              <option value="NO TRADE">NO TRADE</option>
            </select>
          )}
          {tab === 'options' && (
            <select className="select" value={actionFilter} onChange={e => setActionFilter(e.target.value)}>
              <option value="ALL">All bias</option>
              <option value="BULLISH">BULLISH</option>
              <option value="BEARISH">BEARISH</option>
              <option value="NEUTRAL">NEUTRAL</option>
            </select>
          )}
          <div className="filter-note muted small">
            {tab === 'stocks' && 'Ranked by confidence (fundamentals 40%, technicals 25%, sentiment 15%, RS 10%, risk 10%).'}
            {tab === 'intraday' && 'Liquid NSE setups only. Uses stop-loss + 0.5% risk/trade sizing. Reference capital: ₹2,00,000.'}
            {tab === 'options' && 'Defined-risk strategies selected by direction + IV environment. Verify live option chain/Greeks before execution.'}
          </div>
        </div>
      )}

      <main className="content">
        {loading && <div className="panel loading">Analyzing market data...</div>}

        {!loading && tab === 'stocks' && (
          <div className="cards">
            {filteredStocks.map(p => <StockCard key={p.symbol} p={p} />)}
            {filteredStocks.length === 0 && <div className="panel">No stocks match the filter.</div>}
          </div>
        )}

        {!loading && tab === 'intraday' && (
          <div className="cards">
            {filteredIntraday.map(p => <IntradayCard key={p.symbol} p={p} />)}
            {filteredIntraday.length === 0 && <div className="panel">No intraday setups match the filter.</div>}
          </div>
        )}

        {!loading && tab === 'options' && (
          <div className="cards">
            {filteredOptions.map(p => <OptionsCard key={p.symbol} p={p} />)}
            {filteredOptions.length === 0 && <div className="panel">No options ideas match the filter.</div>}
          </div>
        )}

        {!loading && tab === 'method' && <Methodology />}
      </main>

      <footer className="footer">
        <p><strong>MarketSense India</strong> — decision-support tool for Indian markets (NSE). Built for analysis transparency and risk control.</p>
        <p className="small muted">Not investment advice. No guaranteed returns. Backtest and paper-trade before using real capital. Data shown is demo/sample unless connected to live providers.</p>
      </footer>
    </div>
  );
}
