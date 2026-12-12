# Solana Trenches Terminal — Product Overview

A plain-language description of what the product is, what it does, and how it works. Everything here describes features that exist in the app today.

---

## 1. One-line summary

**Solana Trenches Terminal** is a live, terminal-style web dashboard for Solana traders. It uses CoinGecko's on-chain (GeckoTerminal) API to show which narratives are heating up, check a token's risk before buying, inspect any wallet's trading behaviour, replay a wallet's trades on a chart, and follow wallets live as they trade.

It was built for the **CoinGecko × Superteam "Long Tail: A Solana Hackathon"**, and all of its data comes from the CoinGecko API.

## 2. What problem it solves

On Solana, hundreds of new tokens launch every day. A trader normally has to jump between many tabs to answer a few basic questions:

- What is moving right now, and which *theme* (AI, dogs, Pump.fun, tokenized stocks…) is it part of?
- Is this token a rug waiting to happen? Who holds it? Can the mint be changed?
- Is this wallet any good? Is it a human or a bot? What does it actually do?
- What did a profitable wallet buy and sell, and when?
- What is that wallet doing *right now*?

Solana Trenches Terminal puts all of this in one screen, with every number traceable to a CoinGecko API call (the app even shows its own API calls in a log).

## 3. Product at a glance

| Area | What it is |
|---|---|
| **Narrative Radar** | Ranks Solana narratives (CoinGecko categories) by a 0–100 momentum score |
| **Pools** | Most active pools inside the selected narrative |
| **Live Pools** | Trending pools (1h) and brand-new pools |
| **Ape Check** | Token risk scanner with chart, risk score and signal list |
| **Wallet** | Wallet positions and PnL, with a PnL card per token |
| **Investigate** | "How does this wallet actually trade?" report (29 days) |
| **Replay** | Step through a wallet's last 7 days of trades on a candle chart |
| **Wallet Feed (Follow)** | Live feed of new trades from wallets you follow |
| **Command bar + API log** | Terminal commands, and a visible log of every API call |

The interface is a dense, dark, monospace "trading terminal" layout: three columns of panels, a header bar with SOL price and a LIVE indicator, a command bar at the bottom, and popups for deep dives.

---

## 4. Features in detail

### 4.1 Narrative Radar
- Scans Solana categories from CoinGecko's on-chain categories endpoint and the pools inside each one (about 18 narratives are shown, e.g. Defi, Pump Fun, Pepe, Doge, Inu, Ai, Tokenized Stocks, Perpetuals Platforms, Space Themed…).
- Each narrative gets a **score from 0 to 100** and a label: **HOT** (70+), **RISING** (55+), **NEUTRAL** (40+), **COOLING** (below 40).
- The score is the app's own heuristic (not a CoinGecko metric), a weighted mix of:
  - 40% **volume acceleration** (recent hourly volume versus the pace of the last 24h)
  - 25% **price change over 6h**, weighted by liquidity
  - 15% **buy pressure** (share of buys versus sells)
  - 20% **liquidity depth**
- Columns: narrative, score (with a bar), 24h volume, acceleration (e.g. `5.75x`), 6h price change, buy %.
- Refreshes automatically every 60 seconds.
- Clicking a narrative fills the **Pools** panel with that narrative's most active pools.

### 4.2 Pools and Live Pools
- **Pools panel**: for the selected narrative, shows the top pools with price (or market cap), liquidity, 24h volume, 1h / 6h / 24h price change, and 1h buy/sell counts. A summary strip shows the narrative's 1h/6h/24h volume and total liquidity.
- **Live Pools panel**: two tabs — **trending 1h** and **new pools**. Refreshes every 30 seconds.
- The price column header is a toggle: click **PRICE ⇄** to switch the whole table to **market cap** (MCAP). If a pool has no market cap from CoinGecko, FDV is shown instead, dimmed.
- Clicking any pool opens the token popup (see Ape Check).

### 4.3 Ape Check — token risk scanner
Paste a token contract address, click a pool, or click a token in any table. A popup opens with:
- A **candlestick chart** (5m / 1h / 4h / 1d), built from CoinGecko pool OHLCV data, plus liquidity, 24h volume, FDV and pool age.
- An **Ape Check card** with the token's price, FDV and liquidity, and a **risk score from 0 to 100** graded **LOW / MODERATE / HIGH / EXTREME**.
- A **signal list**, each with a colour (green / amber / red / grey for unknown):
  - Mint authority (revoked or not)
  - Freeze authority (revoked or not)
  - Honeypot flag
  - Top 10 holders share
  - Largest holder share
  - Pool liquidity
  - Number of holders
  - Developer holdings
  - Main pool age
  - GT Score (CoinGecko's own score)
- The **top 10 holders** list with percentage bars, and the main pool's 24h buys vs sells.
- A **Copy** icon next to the token's contract address.
- The risk points per red flag are the app's own heuristics. Unknown data adds nothing to the score. It is not a security audit.
- The Ape Check panel keeps a **Recent checks** list.

### 4.4 Wallet — positions and PnL
Paste a Solana wallet address to load:
- The wallet's **priced holdings** (tokens worth $1 or more) with position value, entry price and **unrealized PnL**, using CoinGecko's wallet balance and PnL endpoints.
- Click a position to open the token popup with a **PnL card** (position value, unrealized PnL, realized PnL, average entry) next to the **Ape Check** tab for that token.
- PnL only exists for tokens the wallet swapped; tokens received by transfer show `n/a`.
- A **Recent wallets** list remembers the last wallets checked, with quick **Inv** and **▶** buttons.

### 4.5 Investigate — "how does this wallet actually trade?"
Opens a full report for any wallet, built from its last **29 days** of DEX trades on Solana (CoinGecko wallet trades endpoint, fetched in parallel windows).

Under the hood the engine matches buys to sells per token using **FIFO** (first-in-first-out) lots to get realized PnL and holding time. SOL, wSOL, USDC, USDT, USDG and PYUSD are treated as quote tokens and ignored, as are trades under $1.

The report shows:
- A shareable-looking **card**: wallet, **archetype**, **bot-likeness score (0–100)**, and key stats — trades, tokens traded, median hold, win rate, realized PnL, and top-3 profit share — followed by plain-English **findings**.
- **Archetype**, assigned by median holding time: **Scalper** (under 1h), **Day trader** (under 1 day), **Swing trader** (under 7 days), **Position holder**, or **Bot-like** when the bot score reaches 50.
- **Bot-likeness score**: points for very high trades per day, very short median holds, a very large number of distinct tokens, a near-perfect win rate over many sells, and activity spread across nearly every hour of the day over several days.
- A **metrics grid** (trades per day, active days, median entry size, profit factor and more).
- **Holding-time buckets**: under 1 min, 1–60 min, 1–24 h, 1–7 d, over 7 d.
- **Best and worst realized** tokens.
- **By CoinGecko category**: which narratives the wallet made or lost money in.
- **Recent change**: the last 7 days compared with the 21 days before (trade frequency, holding time, entry size, best category). Shown only when there is enough earlier activity to compare.
- The findings are generated by deterministic rules, not by an AI model. They are short lines such as trades per day, profit factor, concentration of buys, largest realized gain and loss.

### 4.6 Replay — step through a wallet's trades
Pick any wallet and replay its **last 7 days** of token trades on a chart.
- Left: the wallet's tokens (top 25 by traded volume) with trade count, volume and FIFO realized PnL.
- Right: a **15-minute candle chart** for the selected token with every trade drawn on it — **▲ buys** below the candle, **▼ sells** above it (several trades in one candle show as ×N).
- A **play/pause** control that steps through trades one by one (1x / 2x / 4x), plus previous/next buttons and a slider. Candles after the current step are dimmed.
- A **step card** describing the current trade: side, USD size, token amount, price/market cap, time, DEX, time since the previous trade, how long a sold position was held, remaining position, and cumulative realized PnL and invested amount.
- A clickable **trade list** for the token.
- Values are shown as **market cap** by default (price at the time × the token's current supply, which is exact for fixed-supply tokens and an estimate for tokens whose supply changed).
- Header buttons: copy the wallet address, and jump to Investigate for the same wallet.

### 4.7 Follow wallets — live wallet feed
Follow any wallet and its new buys and sells appear in the **Wallet Feed** panel and in the terminal log.
- Each row: time (UTC), wallet, **BUY/SELL**, token, USD size, and price (or market cap, with the same PRICE ⇄ MCAP toggle). Clicking a row opens that token's chart and risk scan.
- **New trades light up** in green for 10 seconds, then fade, and a log line such as `◆ wallet SELL TOKEN $8 @ $6.6K mcap` is written to the terminal log.
- The first load of a wallet is treated as a baseline: its existing recent trades are shown but not announced as new.
- Polls every **30 seconds**. CoinGecko's wallet data runs about **1 minute behind** the chain.
- **Followed wallets popup**: click "N followed ▾" in the panel header to see the whole list, add a wallet by address, copy an address, open Investigate or Replay for a wallet, or unfollow it.
- Follow also works from the Investigate and Replay popups (☆ Follow button) and the `follow <address>` command. Up to **40** wallets.
- The list is saved in the user's browser.
- **Default list**: on a first visit the app follows **30 wallets** — the **top 20 of the pump.fun trader leaderboard** (snapshot from the "$1M Christmas Comp" standings on 12 Dec 2026) plus 10 wallets added by hand.

### 4.8 Command bar and API log
- A command bar at the bottom (press `/` to focus):
  - `scan <token address>` — run Ape Check
  - `wallet <address>` — load positions and PnL
  - `intel <address>` — open Investigate
  - `replay <address>` — open Replay
  - `follow <address>` / `unfollow <address>` — manage the Wallet Feed
  - `radar` — refresh the Narrative Radar now
  - `<address>` alone — shortcut for scan
  - `log`, `clear`, `help`
- The **LOG** toggle in the header shows every API request the app makes (route, status, time, and which CoinGecko endpoints were used behind it).

---

## 5. How the CoinGecko API is used

All calls are made **server-side** through the app's own API routes, so the API key is never exposed to the browser. The app uses CoinGecko's on-chain (GeckoTerminal) endpoints for the Solana network (Analyst plan, Pro API):

| Feature | CoinGecko endpoints |
|---|---|
| Narrative Radar | `/onchain/categories`, `/onchain/categories/{id}/pools`, `/onchain/networks/solana/pools/multi/{pools}` |
| Live Pools | `/onchain/networks/solana/trending_pools`, `/onchain/networks/solana/new_pools` |
| SOL price in the header | `/onchain/simple/networks/solana/token_price/{SOL}` |
| Chart (Ape Check, Replay) | `/onchain/networks/solana/pools/{pool}/ohlcv/{minute\|hour\|day}` |
| Ape Check | `/onchain/networks/solana/tokens/{addr}/info`, `/tokens/multi/{addr}`, `/tokens/{addr}/top_holders`, `/tokens/{addr}/pools` |
| Wallet positions and PnL | `/onchain/wallets/{addr}/balances`, `/onchain/wallets/{addr}/pnl` |
| Investigate | `/onchain/networks/solana/wallets/{addr}/trades` (29 days, paginated), `/onchain/wallets/{addr}/pnl`, token info for categories |
| Replay | `/onchain/networks/solana/wallets/{addr}/trades` (7 days), token info, `/tokens/multi` (supply for market cap), pool OHLCV |
| Follow | `/onchain/networks/solana/wallets/{addr}/trades`, token info, `/tokens/multi` |

Everything the product shows is derived from this data. Where the app computes its own numbers (narrative score, risk score, bot-likeness score, FIFO PnL, archetype), they are labelled as the app's own heuristics, not CoinGecko metrics.

## 6. How Solana is used

- Every feature runs on the **Solana network**: Solana pools and DEX trades (for example PumpSwap and Pump.fun, as reported by CoinGecko), Solana token addresses, and Solana wallet addresses.
- Risk signals are Solana-specific: **mint authority**, **freeze authority**, holder concentration, and liquidity-pool data.
- Wallet features read real on-chain swaps made by Solana wallets (buys, sells, DEX, transaction hash).
- Address validation follows Solana's base58 address format.
- The integration is **data-level**. The app does **not** connect a wallet, sign transactions, or execute trades.

## 7. Data limits and how things are calculated

- **Data delay:** CoinGecko's wallet trade data is about 1 minute behind the chain. Followed wallets are checked every 30 seconds; the radar every 60 seconds; pools every 30 seconds.
- **Replay window:** last 7 days; the 25 most-traded tokens per wallet.
- **Investigate window:** last 29 days.
- **Realized PnL** in Investigate and Replay is computed with FIFO lot matching from the wallet's trades. Sells of tokens bought before the window are excluded from PnL.
- **Ignored trades:** trades under $1, and swaps of quote tokens (SOL, wSOL, USDC, USDT, USDG, PYUSD).
- **Market cap in Replay and the Wallet Feed** = price at the time × the token's current supply (market cap ÷ price, or FDV ÷ price when market cap is missing). Exact for fixed-supply tokens, an estimate otherwise.
- **Narrative, risk and bot scores** are the app's own heuristics. They are not security audits, ratings, or advice.
- Wallet and token results are cached briefly on the server (seconds to minutes) to save API calls.

## 8. What the product does not do

- It does not trade, swap, hold funds, or connect to a wallet.
- It does not give financial advice or price predictions. It shows data and heuristic signals.
- It does not use an AI model to write its wallet findings; they come from fixed rules over the data.
- There are no accounts or logins. Followed wallets and history are stored in the user's own browser.

## 9. Tech summary

- **Framework:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4.
- **Charts:** hand-written SVG candlestick chart.
- **Architecture:** a single-page terminal UI that polls the app's own server routes (`/api/radar`, `/api/feed`, `/api/scan/…`, `/api/wallet/…`, `/api/intel/…`, `/api/replay/…`, `/api/follow`, `/api/chart/…`). The routes call CoinGecko with a server-side key and return trimmed JSON. No websockets or background workers are used, so it deploys as a standard Vercel project.
- **Storage:** none on the server. Browser local storage holds the followed wallets, and recent wallet and token checks live in memory for the session.

## 10. Example things a user can do (all work today)

- Open the radar, see which narrative is **HOT**, click it, and see its most active pools with market caps.
- Paste a token address and see its risk score and which signals are red, such as top-10 holders at 86% or a 63% single holder.
- Paste a wallet and get a one-glance profile: "Scalper, median hold 26 min, win rate 19%, realized PnL negative," with the best and worst tokens and the categories it traded.
- Replay a wallet's week on a token chart and watch each buy and sell land on the candles in order, with the market cap at each step.
- Follow 30 top Pump.fun traders and watch their buys and sells appear in one feed, with new trades lighting up as they arrive.
- Open the LOG to see exactly which CoinGecko endpoints each action used.

## 11. Context

- Built for the **CoinGecko × Superteam "Long Tail: A Solana Hackathon"** (submission deadline 15 Dec 2026, 23:59 UTC).
- The default followed wallets come from the public pump.fun leaderboard and are public on-chain addresses.
- Product name in the interface: **Solana Trenches Terminal** ("powered by CoinGecko API"). The project folder and package name are `apecheck`, the original name of the token risk scanner that the terminal grew out of.
