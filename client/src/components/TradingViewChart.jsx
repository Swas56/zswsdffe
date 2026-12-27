import React, { useEffect, useRef, useState } from 'react';

const TV_INTERVALS = [
  { label: '5m', value: '5' },
  { label: '15m', value: '15' },
  { label: '1H', value: '60' },
  { label: '1D', value: 'D' },
  { label: '1W', value: 'W' },
];

function tvSymbol(symbol, exchange = 'NSE') {
  // TradingView uses underscores for some chars (e.g. M&M -> M_M, L&TFH -> L_TFH)
  const clean = String(symbol || '').replace(/&/g, '_').replace(/-/g, '_');
  return exchange + ':' + clean;
}

export default function TradingViewChart({ symbol, exchange = 'NSE', height = 520 }) {
  const ref = useRef(null);
  const [interval, setInterval] = useState('D');

  useEffect(() => {
    if (!ref.current || !symbol) return;
    ref.current.innerHTML = '';
    const container = document.createElement('div');
    container.className = 'tradingview-widget-container';
    container.style.height = height + 'px';
    container.style.width = '100%';

    const widget = document.createElement('div');
    widget.className = 'tradingview-widget-container__widget';
    widget.style.height = height + 'px';
    widget.style.width = '100%';
    container.appendChild(widget);

    const script = document.createElement('script');
    script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';
    script.type = 'text/javascript';
    script.async = true;
    script.text = JSON.stringify({
      autosize: true,
      symbol: tvSymbol(symbol, exchange),
      interval: interval,
      timezone: 'Asia/Kolkata',
      theme: 'dark',
      style: '1',
      locale: 'en',
      allow_symbol_change: true,
      withdateranges: true,
      hide_side_toolbar: false,
      save_image: true,
      details: true,
      hotlist: false,
      calendar: false,
      support_host: 'https://www.tradingview.com',
      studies: ['STD;EMA', 'STD;RSI', 'STD;MACD', 'STD;Volume'],
      backgroundColor: 'rgba(19, 28, 38, 1)',
      gridColor: 'rgba(36, 50, 67, 0.6)',
    });
    container.appendChild(script);
    ref.current.appendChild(container);
  }, [symbol, exchange, height, interval]);

  const tvUrl = 'https://www.tradingview.com/chart/?symbol=' + encodeURIComponent(tvSymbol(symbol, exchange));

  return (
    <div className="tv-wrap">
      <div className="tv-toolbar">
        <div>
          <p className="eyebrow">TradingView live chart</p>
          <p className="small muted">Real-time / delayed per TradingView data policy for {exchange}:{symbol}. Use for live price action; our engine uses Yahoo/NSE EOD + live quote for scoring.</p>
        </div>
        <div className="tv-intervals">
          {TV_INTERVALS.map(i => (
            <button key={i.value} className={'btn-ghost tv-int ' + (interval === i.value ? 'active' : '')} onClick={() => setInterval(i.value)}>{i.label}</button>
          ))}
          <a className="btn-ghost" href={tvUrl} target="_blank" rel="noreferrer">Open in TradingView ↗</a>
        </div>
      </div>
      <div ref={ref} style={{ height: height, width: '100%' }} />
    </div>
  );
}
