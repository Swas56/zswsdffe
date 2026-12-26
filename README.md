# MarketSense India (Demo)

A decision-support web app for the **Indian market (NSE demo universe)** that analyzes fundamentals, technicals, sentiment/regime, and options context to produce:

- **Stock recommendations** (swing/positional)
- **Intraday trade setups** (with stop-loss, targets, and position sizing)
- **Options strategy recommendations** (defined-risk, direction + IV based)

> **Important:** This project uses built-in **sample/demo market data** so it runs out of the box. It is for educational/decision-support use only and is **not** SEBI-registered investment advice. Verify with live data before trading.

## What it analyzes

- **Fundamentals:** revenue/EPS growth, ROE/ROCE, margins, debt/equity, promoter pledge, valuation sanity, red flags
- **Technicals:** EMA 20/50/200 trend, RSI, ATR, volume expansion, 20D breakout/range, support/invalidation
- **Sentiment/momentum:** deterministic demo sentiment proxy (replace with real news/sentiment feeds)
- **Market regime:** NIFTY trend + India VIX (demo) to adjust confidence/risk
- **Intraday risk controls:** liquidity filter, ATR-based stop, min R:R, 0.5% risk per trade sizing, daily-loss rule
- **Options:** direction + IV environment selection for defined-risk strategies (debit/credit spreads, iron condor), with max profit/loss/breakeven/exit rules

## Project structure

```text
server/   # Express API (analysis + recommendation engine)
client/   # React + Vite frontend
```

## Open in VS Code

Open the **project root folder** (`C:\Users\ratre\OneDrive\Documents\Default Project`) in VS Code, or double-click `MarketSense-India.code-workspace` (multi-root workspace showing root, `server`, and `client`).

VS Code tasks are preconfigured in `.vscode/tasks.json` (Ctrl+Shift+P → `Tasks: Run Task`):
- `Install dependencies` — installs server packages
- `Start API server (port 5000)` — runs `server/index.js` via `npm.cmd run dev`
- `Start Vite client (port 5173)` — installs client deps and runs Vite
- `Run Full App (API + Client)` — starts both together
- `Generate project PDF` — regenerates `MarketSense-India-Project.pdf`

> `npm.cmd` is used intentionally because `npm.ps1` is blocked by PowerShell execution policy on this machine.

## Run locally (Windows / PowerShell)

### 1) Start the API server

```powershell
cd server
npm.cmd install
npm.cmd run dev
```

Server runs on `http://localhost:5000`.

### 2) Start the frontend

Open a new terminal:

```powershell
cd client
npm.cmd install
npm.cmd run dev
```

Open `http://localhost:5173`.

## API endpoints

- `GET /api/health`
- `GET /api/market/regime`
- `GET /api/recommendations/stocks`
- `GET /api/recommendations/intraday`
- `GET /api/recommendations/options`
- `GET /api/analysis/:symbol` (e.g. `/api/analysis/RELIANCE`)

## Connect real Indian market data (production)

Replace `loadMarketData()` in `server/index.js` with real adapters:

1. **Prices/OHLCV (real-time):** broker/exchange data vendor (Zerodha Kite, Upstox, Angel, Fyers, Dhan, etc.)
2. **Fundamentals/filings:** NSE/BSE filings, Screener/Trendlyne/Tijori or licensed fundamentals provider
3. **Options chain:** NSE option chain / broker API (OI, OI change, IV, bid-ask, Greeks)
4. **News/calendar:** news API + earnings/economic calendar (RBI/CPI/results)
5. **Execution (optional):** broker order adapter only after backtesting + paper trading

## Safety / compliance notes

- Do not present outputs as guaranteed returns.
- Add SEBI-compliance/disclaimer flow before offering to other users.
- Backtest with costs/slippage and paper-trade before live trading.
- Enforce risk limits: stop-loss, position sizing, max daily loss, exposure caps.
- Handle symbol masters, lot sizes, holidays, corporate actions, and data licensing.
