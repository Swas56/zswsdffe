import React from 'react';
import { Panel } from './Common.jsx';

export default function MethodologyTab() {
  return (
    <div className="tab-stack">
      <Panel title="What MarketSense India Analyzes" subtitle="Full NSE universe + live macro + liquidity + smart money + rules-based recommendations.">
        <div className="method-grid">
          <div className="method-item"><h4>NSE Symbol Master (3,254 stocks)</h4><p>Official NSE EQUITY_L.csv + SME_EQUITY_L.csv snapshots with symbol, company, series (EQ/BE/BZ/ST/SM), ISIN, listing date and sector classification. Refreshable from NSE archives.</p></div>
          <div className="method-item"><h4>Live Price & Technicals</h4><p>Yahoo Finance NSE 1-year daily OHLCV with 6-minute cache; EMA 20/50/200, RSI(14), ATR(14), VWAP(20D), 20D breakout/range, 5D/20D returns and breadth/sector rotation.</p></div>
          <div className="method-item"><h4>Liquidity Engine</h4><p>20D/5D traded value in ₹ Cr, Amihud price-impact ratio, volume CV, zero-volume days, estimated impact & spread in bps, intraday/swing/F&O liquidity gates, and a risk + 5% ADV capped order-size calculator.</p></div>
          <div className="method-item"><h4>Smart Money Engine</h4><p>OBV 20D slope, Chaikin Money Flow (10/20), accumulation/distribution divergence, up/down volume ratio, absorption days, plus real NSE bulk & block deals with client-type classification (FII/MF/Insurance/Prop/HNI).</p></div>
          <div className="method-item"><h4>Fundamentals</h4><p>Curated demo ratios (ROE, ROCE, growth, margins, D/E, pledge, valuation) for 20 blue chips. Full-universe recommendations clearly flag fundamentals as unverified until filings/vendor data is connected.</p></div>
          <div className="method-item"><h4>Options & Regime</h4><p>Direction + indicative IV rank → defined-risk spread/iron condor ideas with payoff numbers; NIFTY trend + India VIX + global macro cues determine regime and risk multiplier.</p></div>
        </div>
      </Panel>

      <Panel title="Stock Scoring (updated with liquidity + smart money)">
        <div className="formula-box">
          <p className="label">With verified fundamentals</p>
          <code>Score = 0.32*Fundamental + 0.22*Technical + 0.10*Liquidity + 0.08*SmartMoney + 0.12*Sentiment + 0.08*RS + 0.08*Risk</code>
          <p className="label" style={{ marginTop: 10 }}>Without fundamentals (rest of NSE universe — conviction capped)</p>
          <code>Score = 0.32*Technical + 0.18*Liquidity + 0.18*SmartMoney + 0.14*Sentiment + 0.10*RS + 0.08*Risk</code>
          <p className="label" style={{ marginTop: 10 }}>Intraday</p>
          <code>Score = 0.24*Setup + 0.22*Liquidity + 0.18*VolumeMomentum + 0.14*IndexAlignment + 0.12*SmartMoney + 0.10*RR</code>
        </div>
      </Panel>

      <Panel title="Risk Rules & Compliance" className="warn-panel">
        <ul className="rules">
          <li><strong>Liquidity gate first:</strong> intraday requires ₹25 Cr+ 20D traded value and estimated impact ≤45 bps; swing requires ₹5 Cr+; illiquid names are flagged AVOID/NO TRADE.</li>
          <li><strong>Fixed-fractional sizing:</strong> 0.5% risk per intraday trade, 0.25–1% for swing; quantity also capped at 5% of 20D average daily volume.</li>
          <li><strong>Mandatory stop-loss:</strong> ATR-based invalidation on every trade; max daily loss 2%; minimum R:R 1:1.5 intraday.</li>
          <li><strong>Options:</strong> defined-risk strategies only; no naked short options; verify live option chain, IV, Greeks, lot sizes and F&O eligibility before trading.</li>
          <li><strong>Honest data labels:</strong> live, cached, estimated, and unavailable fields are explicitly marked — order-book depth, delivery %, FII/DII holdings, fundamentals (outside 20 names) and option chain need broker/vendor feeds.</li>
          <li><strong>Regulation:</strong> educational / personal decision-support demo. Not SEBI-registered investment advice; SEBI RIA/Research Analyst registration may be required before offering recommendations to others.</li>
        </ul>
      </Panel>
    </div>
  );
}
