# MarketSense India — Full NSE Decision-Support Platform

A decision-support web app + API for the **Indian market (NSE)** covering the **entire listed equity universe (3,254 main-board + SME symbols)** with live price/volume data, liquidity analytics, smart-money footprints, broad market knowledge, and rules-based **stock (swing/positional), intraday, and options** ideas.

> **Important:** Educational / personal decision-support tool only. **Not SEBI-registered investment advice.** Live/cached/estimated fields are labeled explicitly. Verify with official exchange data, filings, option chains, and your risk limits before trading.

## Highlights

- **All NSE stocks (3,254 symbols):** official NSE `EQUITY_L.csv` + `SME_EQUITY_L.csv` snapshots with symbol, company, board, series (EQ/BE/BZ/ST/SM), ISIN, listing date, and sector classification. Refreshable from NSE archives (`POST /api/refresh/master`).
- **Live data with honest fallback:** Yahoo Finance NSE 1-year daily OHLCV (`SYMBOL.NS`) + global indices/FX/commodities (NIFTY, BANKNIFTY, India VIX, USD/INR, crude, gold, S&P500, Nasdaq, US10Y, DXY), 6-minute disk cache, concurrency-limited pool, deterministic demo fallback if a feed fails.
- **Full-universe scan:** `POST /api/scan/start` scans all 3,254 symbols in batches and persists results to `data/cache/full_scan.json`; progress via `GET /api/scan/status`. Powers breadth and sector rotation.
- **Liquidity engine:** 20D/5D traded value (₹ Cr), Amihud illiquidity ratio, volume CV, zero-volume days, estimated impact cost & spread in bps, intraday/swing/F&O liquidity gates, and a **position-sizing calculator** that caps quantity at 5% of 20D ADV and estimates execution cost.
- **Smart-money engine:** OBV 20D slope, Chaikin Money Flow (10/20), accumulation/distribution divergence, up/down volume ratio, absorption days, plus **live NSE bulk & block deal archives** with disclosed client names classified into FII, Mutual Fund/AMC, Insurance/Pension, Domestic Broker/Prop, Corporate/Promoter, or Individual/HNI.
- **Knowledge & macro hub:** live macro strip, breadth, sector rotation, indicative events calendar, source registry (live vs estimated vs vendor-required), and a 12-article library covering liquidity, smart money, fundamentals, technicals, intraday, options/OI/PCR, market regime, risk management, Indian market structure, events, and a glossary.
- **Recommendations (rules-based):** swing/positional stock picks, intraday setups with ATR stops and 0.5% risk sizing, and defined-risk options strategies (debit/credit spreads, iron condor) with payoff math — all with explicit reasons, risks, and data-quality labels.

## What it analyzes

| Layer | Inputs | Output |
|---|---|---|
| Fundamentals | Curated ratios for 20 blue chips (ROE, ROCE, growth, margins, D/E, pledge, P/E); flagged as *not connected* for the rest of NSE | Fundamental score + red flags |
| Technicals | EMA 20/50/200, RSI(14), ATR(14), VWAP(20D), 20D breakout/range, 5D/20D returns | Trend, setup, invalidation, targets, R:R |
| Liquidity | 20D/5D traded value, Amihud, volume CV, zero-volume days | Tier, impact/spread bps, gates, risk+ADV-capped qty |
| Smart money | OBV, CMF, U/D volume, absorption, NSE bulk/block deals | Accumulation/distribution regime + institutional net flow |
| Macro/regime | NIFTY trend, India VIX, global cues | Risk-on / Neutral / Risk-off + risk multiplier |
| Options | Direction, indicative IV rank, smart-money confirmation | Defined-risk strategy, legs, max profit/loss, breakeven, exit |

## Project structure

```text
server/
  index.js                 # Express API, scan orchestration, regime, endpoints
  data/
    csv.js                 # CSV parser/number helper
    master.js              # NSE main + SME symbol master, sector classifier, refresh
    providers.js           # Yahoo chart, macro cues, bulk/block deals, disk cache, pool
  engines/
    indicators.js          # EMA, RSI, ATR, OBV, AD, CMF, VWAP, Amihud helpers
    liquidity.js           # Liquidity analytics + position sizing
    smartMoney.js          # Smart-money footprint + deal summarization
    recommend.js           # Stock, intraday, options builders + curated demo fundamentals
    knowledge.js           # Articles, macro interpretation, breadth, sector rotation, events, sources
  knowledge/articles.json  # 12 educational articles
client/
  src/App.jsx              # Dashboard tabs, filters, summary, modal
  src/api.js               # Fetch helper + formatting
  src/components/          # Common, RecommendationCards, UniverseTab, LiquidityTab,
                           # SmartMoneyTab, KnowledgeTab, MethodologyTab
  vite.config.js           # Dev proxy /api -> localhost:5000
data/
  nse_equity_master.csv    # Official NSE main-board master snapshot (2,663 equities)
  nse_sme_master.csv       # Official NSE SME master snapshot (591 equities)
  nse_bulk_deals.csv       # Latest NSE bulk deals snapshot
  nse_block_deals.csv      # Latest NSE block deals snapshot
  cache/                   # Runtime price/macro/deal/full-scan cache (gitignored)
docs/generate_project_pdf.py
MarketSense-India-Project.pdf
MarketSense-India.code-workspace
```

## Open in VS Code

Open the project root (`C:\Users\ratre\OneDrive\Documents\Default Project`) in VS Code, or double-click `MarketSense-India.code-workspace` (multi-root workspace showing root, `server`, and `client`).

VS Code tasks in `.vscode/tasks.json` (`Ctrl+Shift+P` → `Tasks: Run Task`):
- `Install dependencies` — installs server packages
- `Start API server (port 5000)` — runs `server/index.js` via `npm.cmd run dev`
- `Start Vite client (port 5173)` — installs client deps and runs Vite
- `Run Full App (API + Client)` — starts both together
- `Generate project PDF` — regenerates `MarketSense-India-Project.pdf`

> `npm.cmd` is used intentionally because `npm.ps1` is blocked by PowerShell execution policy on this machine.

## Run locally (Windows / PowerShell)

```powershell
cd server
npm.cmd install
npm.cmd run dev
```

In a second terminal:

```powershell
cd client
npm.cmd install
npm.cmd run dev
```

Open `http://localhost:5173` (Vite proxies `/api` → `http://localhost:5000`).

To populate breadth/sector rotation across the entire NSE universe, click **All NSE Universe → Scan full universe (live)** or call `POST /api/scan/start` with `{}`. A full scan of ~3,254 symbols takes several minutes depending on Yahoo rate limits; progress is saved continuously.

## API endpoints

| Endpoint | Description |
|---|---|
| `GET /api/health` | Health + universe size |
| `GET /api/universe?q=&sector=&board=&series=&page=&limit=` | Search/paginate all NSE symbols + sector counts + cached scan values |
| `POST /api/refresh/master` | Refresh official NSE main + SME CSV masters |
| `GET /api/market/regime` | Live NIFTY/VIX/macro regime, risk multiplier, macro cues |
| `GET /api/market/macro` | Global & domestic macro cues |
| `GET /api/recommendations/stocks?limit=&mode=&refresh=` | Swing/positional picks (with liquidity + smart-money scores) |
| `GET /api/recommendations/intraday?limit=&mode=` | Intraday setups |
| `GET /api/recommendations/options?limit=&mode=` | Indicative defined-risk options ideas |
| `GET /api/analysis/:symbol?capital=&riskPct=&stopPct=&mode=` | Full single-symbol analysis (all engines + plans + sizing) |
| `GET /api/liquidity/:symbol?capital=&riskPct=&stopPct=` | Liquidity profile + position sizing + article |
| `GET /api/smart-money/:symbol` | OBV/CMF/absorption/deals footprint + articles |
| `GET /api/smart-money/deals?refresh=&limit=` | NSE bulk/block deals, raw + aggregated by symbol |
| `GET /api/knowledge` | Macro, breadth, sector rotation, events, source registry, article index |
| `GET /api/knowledge/articles?category=&q=` / `GET /api/knowledge/articles/:id` | Full knowledge articles |
| `GET /api/scan/status` / `POST /api/scan/start` | Full-universe scan status / start (`{mode:"live",max:0}`) |

## Known data gaps & production adapters

Free public feeds do **not** provide the following; they are explicitly labeled in the UI and API rather than silently faked:

1. **Fundamentals for all 3,254 symbols** — curated demo metrics exist for 20 blue chips only. Connect NSE/BSE filings, Screener/Trendlyne/Tijori, or a licensed fundamentals vendor.
2. **Order-book depth, bid-ask, delivery %, order-flow sweeps** — estimated from EOD OHLCV (Amihud/impact/spread proxies). Connect a broker/NSE market-depth feed.
3. **Options chain, OI build-up, PCR, IV rank, Greeks, max pain, F&O lot sizes & eligibility** — modeled indicatively. Connect NSE option chain / broker vendor.
4. **News & earnings calendar** — indicative recurring dates; connect a news/events feed.
5. **Execution** — no order placement; backtest and paper-trade before using real capital.

## Safety / compliance notes

- Liquidity gates and fixed-fractional sizing (0.5% intraday risk, 5% ADV cap) are enforced before any trade idea is emitted.
- Never widen a stop; respect daily max loss (2%) and market regime risk multiplier.
- No guaranteed returns; past performance does not predict future results.
- SEBI RIA / Research Analyst registration may be required before publishing personalized recommendations to others.
