# Solana Trenches Terminal

A live, terminal-style dashboard for Solana traders, powered by the CoinGecko API. It shows which narratives are heating up, checks a token's risk before you buy, profiles how any wallet really trades, replays a wallet's trades on a chart, and follows wallets live as they trade.

Built for the CoinGecko × Superteam **"Long Tail: A Solana Hackathon"** (track: Trading and Financial Markets).

Informational only. Not financial advice, no price predictions. The app does not connect a wallet, sign transactions or trade.

## What it does

| Panel / feature | What you get |
| --- | --- |
| **Narrative Radar** | CoinGecko categories on Solana ranked by a 0–100 momentum score (HOT / RISING / NEUTRAL / COOLING). Refreshes every 60 s. |
| **Pools** | The most active pools of the selected narrative: price or market cap, liquidity, volume, 1h / 6h / 24h change, buy/sell counts. |
| **Live Pools** | Trending pools (1h) and newly created pools. Refreshes every 30 s. |
| **Ape Check** | Token risk scanner: candlestick chart, 0–100 risk score (LOW / MODERATE / HIGH / EXTREME), signal list (mint and freeze authority, honeypot flag, top-10 and largest holder share, liquidity, holders, developer holding, pool age, GT Score) and top holders. |
| **Wallet** | A wallet's priced positions with entry price and unrealized PnL; click a position for a PnL card next to that token's Ape Check. |
| **Investigate** | A 29-day report on how a wallet trades: archetype (Scalper / Day trader / Swing trader / Position holder / Bot-like), bot-likeness score, win rate, holding-time buckets, best and worst tokens, results by CoinGecko category, and recent-vs-earlier change. |
| **Replay** | Step through a wallet's last 7 days of trades on a 15-minute candle chart, with buy and sell markers, play / pause at 1x / 2x / 4x, and a card for every step (hold time, position, realized PnL). |
| **Wallet Feed (Follow)** | New buys and sells of followed wallets, polled every 30 s. New rows light up for 10 s. Up to 40 wallets, saved in your browser. A first visit follows 30 default wallets (see below). |
| **Command bar + API log** | Terminal commands and a log of every API call the app makes. |

### Commands

Press `/` to focus the command bar.

```
scan <token address>      run Ape Check
wallet <address>          load a wallet's positions and PnL
intel <address>           open Investigate
replay <address>          open Replay
follow <address>          follow a wallet (max 40)
unfollow <address>        stop following a wallet
radar                     refresh the Narrative Radar now
<address>                 shortcut for scan
log   clear   help
```

### Default followed wallets

On a first visit the Wallet Feed follows 30 wallets: the top 20 of the pump.fun trader leaderboard (snapshot of the "$1M Christmas Comp" standings, 12 Dec 2026) plus 10 added by hand. They are public on-chain addresses and live in `src/lib/leaderboard.ts`. Change that list to follow different wallets.

## Run it

1. Copy `.env.example` to `.env.local` and set `COINGECKO_API_KEY` (never commit it).
2. `npm install`
3. `npm run dev` and open http://localhost:3000 (Windows: double-click `start.bat`).

The key is only read on the server. It is never sent to the browser and `.env*` is git-ignored.

### Deploy to Vercel

1. Import the project in Vercel.
2. Add the environment variable `COINGECKO_API_KEY` (Settings → Environment Variables).
3. Deploy. There are no websockets or background workers: the page polls the app's own API routes, which run as ordinary serverless functions. The Investigate and Replay routes set `maxDuration = 60` because they make many sequential CoinGecko calls.

Server-side caches (seconds to minutes) are in memory and per instance, so on Vercel they help less than locally. All visitors share one CoinGecko key and its rate limit.

## How the CoinGecko API is used

All calls are made server-side through `src/lib/cg.ts` (Pro API, header `x-cg-pro-api-key`). The browser only talks to this app's own `/api/*` routes. Everything on screen comes from the on-chain (GeckoTerminal) endpoints for the Solana network:

| Feature | Endpoints |
| --- | --- |
| Narrative Radar | `/onchain/categories`, `/onchain/categories/{id}/pools`, `/onchain/networks/solana/pools/multi/{pools}` |
| Live Pools | `/onchain/networks/solana/trending_pools`, `/onchain/networks/solana/new_pools` |
| SOL price (header) | `/onchain/simple/networks/solana/token_price/{SOL}` |
| Charts (Ape Check, Replay) | `/onchain/networks/solana/pools/{pool}/ohlcv/{minute\|hour\|day}` |
| Ape Check | `/onchain/networks/solana/tokens/{address}/info`, `/tokens/multi/{address}`, `/tokens/{address}/top_holders`, `/tokens/{address}/pools` |
| Wallet positions and PnL | `/onchain/wallets/{address}/balances?networks=solana`, `/onchain/wallets/{address}/pnl?networks=solana` |
| Investigate | `/onchain/networks/solana/wallets/{address}/trades` (29 days, paginated), `/onchain/wallets/{address}/pnl`, token info for categories |
| Replay | `/onchain/networks/solana/wallets/{address}/trades` (7 days), token info, `/tokens/multi` (supply, for market cap), pool OHLCV |
| Wallet Feed | `/onchain/networks/solana/wallets/{address}/trades`, token info, `/tokens/multi` |

The app's own routes: `/api/radar`, `/api/feed`, `/api/scan/{token}`, `/api/wallet/{address}`, `/api/intel/{address}`, `/api/replay/{address}`, `/api/follow`, `/api/chart/{pool}`.

### Numbers that are the app's own, not CoinGecko's

- **Narrative score (0–100)**: 40% volume acceleration (last hour vs the 24h pace), 25% 6h price change weighted by liquidity, 15% buy pressure, 20% liquidity depth. HOT ≥ 70, RISING ≥ 55, NEUTRAL ≥ 40, otherwise COOLING.
- **Risk score (0–100)**: points per red flag from the Ape Check signals, thresholds in `src/lib/normalize.ts` and `src/lib/scan.ts`. Unknown data adds nothing. It is not a security audit or a rating.
- **Bot-likeness (0–100) and archetype** (Investigate): points for a very high trade count per day, very short median holds, very many distinct tokens, a near-perfect win rate over many sells, and activity around the clock over several days. Bot-like at 50 or more; otherwise the archetype follows the weighted median holding time (under 1 h, 1 day, 7 days).
- **Realized PnL, win rate and holding time** (Investigate, Replay): FIFO lot matching per token over the wallet's trades. SOL, wSOL, USDC, USDT, USDG and PYUSD are quote tokens and ignored, as are trades under $1. Sells of tokens bought before the window are excluded from PnL.
- **Market cap in Replay and the Wallet Feed**: price at the time × the token's current supply (market cap ÷ price, or FDV ÷ price when market cap is missing). Exact for fixed-supply tokens, an estimate otherwise.
- **The findings lines in Investigate** are produced by fixed rules, not by an AI model.

### Data limits

- Wallet trade data is about 1 minute behind the chain, so "live" means a poll every 30 s on top of that delay.
- Replay covers the last 7 days and the 25 most-traded tokens of the wallet. Investigate covers the last 29 days.
- Wallet PnL from CoinGecko exists only for tokens the wallet swapped; transferred-in tokens show `n/a`.
- Positions in the Wallet panel are priced holdings of $1 or more.

## How Solana is used

- Every feature reads the **Solana network**: Solana pools and DEX trades (for example PumpSwap and Pump.fun, as reported by CoinGecko), Solana token mints and Solana wallet addresses (base58 validated).
- Risk signals are Solana-specific: **mint authority**, **freeze authority**, holder concentration and pool liquidity.
- Wallet features read real on-chain swaps made by Solana wallets (side, size, DEX, price, transaction hash) and turn them into profiles, replays and a live feed.
- The integration is data-level. The app does not connect a wallet, sign transactions or execute trades.

## Tech

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4. The candlestick chart is hand-written SVG. No database: followed wallets are stored in the browser's local storage, and recent checks live in memory for the session.

```
src/app/api/…            server routes that call CoinGecko
src/lib/cg.ts            CoinGecko client (server only, holds the key)
src/lib/radar.ts         narrative scoring
src/lib/scan.ts          token risk scanner
src/lib/intel.ts         Investigate engine
src/lib/replay.ts        Replay engine
src/lib/follow.ts        Wallet Feed engine
src/lib/leaderboard.ts   default followed wallets
src/components/terminal  UI panels and popups
```

## Data attribution

Data: CoinGecko API (stated on the Ape Check card). Default followed wallets: public pump.fun leaderboard addresses.
