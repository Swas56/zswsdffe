import React, { useEffect, useMemo, useState } from 'react';
import { api, fmt, badgeClass, scoreColor } from './api.js';
import { Panel, MacroStrip, RegimeCard, SymbolDetailModal } from './components/Common.jsx';
import { StockCard, IntradayCard, OptionsCard } from './components/RecommendationCards.jsx';
import UniverseTab from './components/UniverseTab.jsx';
import LiquidityTab from './components/LiquidityTab.jsx';
import SmartMoneyTab from './components/SmartMoneyTab.jsx';
import KnowledgeTab from './components/KnowledgeTab.jsx';
import MethodologyTab from './components/MethodologyTab.jsx';

const TABS = [
  { id: 'stocks', label: 'Stocks (Swing/Positional)' },
  { id: 'intraday', label: 'Intraday' },
  { id: 'options', label: 'Options' },
  { id: 'universe', label: 'All NSE Universe (3,254)' },
  { id: 'liquidity', label: 'Liquidity' },
  { id: 'smartmoney', label: 'Smart Money & Deals' },
  { id: 'knowledge', label: 'Knowledge & Macro' },
  { id: 'method', label: 'Methodology & Risk' },
];

export default function App() {
  const [tab, setTab] = useState('stocks');
  const [mode, setMode] = useState('live');
  const [stocks, setStocks] = useState(null);
  const [intraday, setIntraday] = useState(null);
  const [options, setOptions] = useState(null);
  const [regime, setRegime] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [limit, setLimit] = useState(60);
  const [selected, setSelected] = useState(null);

  async function load(refresh = false) {
    setLoading(true); setError('');
    try {
      const suffix = `?limit=${limit}&mode=${mode}${refresh ? '&refresh=1' : ''}`;
      const [s, i, o, r] = await Promise.all([
        api(`/recommendations/stocks${suffix}`),
        api(`/recommendations/intraday${suffix}`),
        api(`/recommendations/options?limit=40&mode=${mode}${refresh ? '&refresh=1' : ''}`),
        api(`/market/regime${refresh ? '?refresh=1' : ''}`),
      ]);
      setStocks(s); setIntraday(i); setOptions(o); setRegime(r);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, [mode, limit]);

  const fStocks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (stocks?.picks || []).filter(p => (!q || p.symbol.toLowerCase().includes(q) || p.name.toLowerCase().includes(q) || p.sector.toLowerCase().includes(q)) && (actionFilter === 'ALL' || p.action === actionFilter));
  }, [stocks, query, actionFilter]);
  const fIntraday = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (intraday?.picks || []).filter(p => (!q || p.symbol.toLowerCase().includes(q) || p.name.toLowerCase().includes(q)) && (actionFilter === 'ALL' || p.side === actionFilter));
  }, [intraday, query, actionFilter]);
  const fOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (options?.picks || []).filter(p => (!q || p.symbol.toLowerCase().includes(q) || p.name.toLowerCase().includes(q)) && (actionFilter === 'ALL' || p.bias.toUpperCase() === actionFilter));
  }, [options, query, actionFilter]);

  const summary = stocks?.summary;

  return (
    <div className="app">
      <header className="header">
        <div className="brand">
          <div className="logo">MS</div>
          <div>
            <p className="eyebrow">Indian Market Decision Support • Live NSE Data</p>
            <h1>MarketSense <span className="accent">India</span></h1>
            <p className="sub">All 3,254 NSE equities + live macro, liquidity, smart money, fundamentals, intraday & options analytics.</p>
          </div>
        </div>
        <div className="header-actions">
          <select className="select small-select" value={mode} onChange={e => setMode(e.target.value)} title="Live Yahoo/NSE data or offline demo mode">
            <option value="live">Live data (NSE/Yahoo)</option>
            <option value="demo">Demo / offline mode</option>
          </select>
          <select className="select small-select" value={limit} onChange={e => setLimit(Number(e.target.value))} title="Number of priority NSE stocks to scan">
            <option value={40}>Scan 40 stocks</option>
            <option value={60}>Scan 60 stocks</option>
            <option value={100}>Scan 100 stocks</option>
            <option value={141}>Scan 141 priority</option>
          </select>
          <button className="btn" onClick={() => load(true)} disabled={loading}>{loading ? 'Analyzing...' : 'Refresh analysis'}</button>
          <div className="asof">As of: {stocks?.asOf ? new Date(stocks.asOf).toLocaleString('en-IN') : '-'}</div>
        </div>
      </header>

      <div className="disclaimer-bar">
        <strong>Educational / decision-support only.</strong> Not SEBI-registered investment advice. Live prices & NSE deal archives are combined with estimated indicators; verify fundamentals, order-book depth, option chain and costs before trading. No guaranteed returns.
      </div>

      <MacroStrip regime={regime} />
      {error && <div className="panel error-panel"><strong>Could not load recommendations.</strong><p>{error}</p><p className="small muted">Start the API server: <code>cd server</code> → <code>npm.cmd run dev</code> (port 5000), then <code>cd client</code> → <code>npm.cmd run dev</code> (port 5173).</p></div>}
      <RegimeCard regime={regime} />

      {summary && (
        <div className="summary-row">
          <div className="summary-card"><span className="label">BUY</span><span className="value good">{summary.buy}</span></div>
          <div className="summary-card"><span className="label">ACCUMULATE</span><span className="value" style={{ color: '#7dd3a8' }}>{summary.accumulate}</span></div>
          <div className="summary-card"><span className="label">WATCH</span><span className="value ok">{summary.watch}</span></div>
          <div className="summary-card"><span className="label">AVOID</span><span className="value bad">{summary.avoid}</span></div>
          <div className="summary-card"><span className="label">Scanned / NSE Universe</span><span className="value">{stocks.scanned} / {stocks.universeTotal?.toLocaleString('en-IN')}</span></div>
        </div>
      )}

      <div className="tabs">
        {TABS.map(t => <button key={t.id} className={`tab ${tab === t.id ? 'active' : ''}`} onClick={() => { setTab(t.id); setActionFilter('ALL'); setQuery(''); }}>{t.label}</button>)}
      </div>

      {['stocks', 'intraday', 'options'].includes(tab) && (
        <div className="filters">
          <input className="search" placeholder="Search symbol, name, sector..." value={query} onChange={e => setQuery(e.target.value)} />
          {tab === 'stocks' && <select className="select" value={actionFilter} onChange={e => setActionFilter(e.target.value)}><option value="ALL">All actions</option><option>BUY</option><option>ACCUMULATE</option><option>WATCH</option><option>AVOID</option></select>}
          {tab === 'intraday' && <select className="select" value={actionFilter} onChange={e => setActionFilter(e.target.value)}><option value="ALL">All sides</option><option>LONG</option><option>SHORT</option><option>NO TRADE</option></select>}
          {tab === 'options' && <select className="select" value={actionFilter} onChange={e => setActionFilter(e.target.value)}><option value="ALL">All bias</option><option>BULLISH</option><option>BEARISH</option><option>NEUTRAL</option></select>}
          <div className="filter-note muted small">
            {tab === 'stocks' && 'Scores include technical + liquidity + smart money + sentiment + RS + risk (fundamentals where available). Click a card for full symbol analysis.'}
            {tab === 'intraday' && 'Liquidity gate + OBV/CMF + ATR stops + 0.5% risk sizing (5% ADV cap). Reference capital ₹2,00,000.'}
            {tab === 'options' && 'Indicative defined-risk strategies from EOD data. Verify live NSE option chain, IV, Greeks and F&O eligibility.'}
          </div>
        </div>
      )}

      <main className="content">
        {loading && ['stocks', 'intraday', 'options'].includes(tab) && <div className="panel loading">Analyzing live NSE data (first load fetches ~1 year of daily OHLCV per priority symbol)...</div>}
        {!loading && tab === 'stocks' && <div className="cards">{fStocks.map(p => <StockCard key={p.symbol} p={p} onSelect={setSelected} />)}{!fStocks.length && <div className="panel">No stocks match the filter.</div>}</div>}
        {!loading && tab === 'intraday' && <div className="cards">{fIntraday.map(p => <IntradayCard key={p.symbol} p={p} onSelect={setSelected} />)}{!fIntraday.length && <div className="panel">No intraday setups match the filter.</div>}</div>}
        {!loading && tab === 'options' && <div className="cards">{fOptions.map(p => <OptionsCard key={p.symbol} p={p} onSelect={setSelected} />)}{!fOptions.length && <div className="panel">No options ideas match the filter.</div>}</div>}
        {tab === 'universe' && <UniverseTab onSelect={setSelected} />}
        {tab === 'liquidity' && <LiquidityTab onSelect={setSelected} />}
        {tab === 'smartmoney' && <SmartMoneyTab onSelect={setSelected} />}
        {tab === 'knowledge' && <KnowledgeTab />}
        {tab === 'method' && <MethodologyTab />}
      </main>

      <footer className="footer">
        <p><strong>MarketSense India</strong> — full NSE universe decision-support tool for Indian markets.</p>
        <p className="small muted">Not investment advice. Backtest and paper-trade before using real capital. Live data from Yahoo Finance & NSE archives; estimated fields are labeled as such.</p>
      </footer>

      <SymbolDetailModal symbol={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
