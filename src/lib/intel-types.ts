// Shapes for Wallet Intelligence (Investigate): a behaviour report for one wallet. Shared by the API route and the UI.

export type Archetype =
  | "Bot-like"
  | "Scalper"
  | "Day trader"
  | "Swing trader"
  | "Position holder"
  | "Insufficient data";

export type TokenOutcome = {
  address: string;
  symbol: string;
  name: string;
  category: string | null; // primary CoinGecko category (the first one listed), if any
  buyUsd: number;
  sellUsd: number;
  realizedUsd: number; // FIFO within the observed window
  trades: number;
  closed: boolean; // most of the bought amount was sold inside the window
};

export type CategoryOutcome = { name: string; realizedUsd: number; buyUsd: number; tokens: number };

export type Period = {
  label: string;
  trades: number;
  tradesPerDay: number;
  medianHoldSec: number | null;
  medianEntryUsd: number | null;
  realizedUsd: number;
  topCategory: string | null;
};

export type Finding = {
  id: string;
  tone: "info" | "good" | "watch";
  text: string;
  metrics: string[]; // ids of the metrics this sentence is computed from
};

export type IntelMetrics = {
  trades: number; // token trades after filtering quote-to-quote swaps and dust
  activeDays: number;
  tradesPerDay: number;
  distinctTokens: number;
  medianHoldSec: number | null;
  holdBuckets: { label: string; pct: number }[]; // share of sold volume by holding time
  medianEntryUsd: number | null;
  totalBuyUsd: number;
  totalSellUsd: number;
  realizedUsd: number;
  winRate: number | null; // share of sold tokens with positive realized PnL, 0..1
  profitFactor: number | null;
  top1BuyShare: number | null; // largest token's share of buy volume, 0..1
  top3ProfitShare: number | null; // top 3 winners' share of total gross profit, 0..1
  topDex: string | null;
  unmatchedSells: number; // sells of inventory bought before the window (excluded from PnL and hold time)
};

export type WalletIntel = {
  wallet: string;
  windowDays: number;
  generatedAt: string;
  coverage: { trades: number; first: string | null; last: string | null; truncated: boolean };
  archetype: Archetype;
  botScore: number;
  botReasons: string[];
  metrics: IntelMetrics;
  winners: TokenOutcome[];
  losers: TokenOutcome[];
  categories: CategoryOutcome[];
  unclassifiedBuyShare: number | null; // share of buy volume in tokens with no category
  recent: { last7: Period; prior: Period; shifts: string[] };
  findings: Finding[];
  apiPnl: { realizedUsd: number; unrealizedUsd: number; tokens: number } | null;
  notes: string[];
  upstream: string[];
};
