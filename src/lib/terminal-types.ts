// Shapes shared by the API routes and the terminal UI.

import type { Position } from "./types";

export type PoolRow = {
  address: string;
  name: string;
  tokenAddress: string | null;
  createdAt: string | null;
  priceUsd: number;
  fdvUsd: number;
  mcapUsd: number | null; // market cap when CoinGecko has it, otherwise null (the table then falls back to FDV)
  reserveUsd: number;
  vol: { h1: number; h6: number; h24: number };
  chg: { h1: number; h6: number; h24: number };
  buys: { h1: number; h6: number };
  sells: { h1: number; h6: number };
};

export type ValueMode = "price" | "mcap";

export type NarrativeLabel = "HOT" | "RISING" | "NEUTRAL" | "COOLING";

export type Narrative = {
  id: string;
  name: string;
  score: number;
  label: NarrativeLabel;
  pools: number;
  volH1: number;
  volH6: number;
  volH24: number;
  accel: number; // volume run-rate vs 24h average (1.0 = flat)
  priceH6: number; // liquidity-weighted 6h price change, %
  buyPct: number; // buys / (buys + sells) over 6h, 0..100
  liquidity: number;
  parts: { accel: number; price: number; buy: number; depth: number }; // each 0..1
  top: PoolRow[];
};

export type RadarResponse = { updatedAt: string; narratives: Narrative[]; upstream: string[] };

export type FeedResponse = {
  updatedAt: string;
  sol: { priceUsd: number | null; change24h: number | null };
  trending: PoolRow[];
  fresh: PoolRow[];
  upstream: string[];
};

export type Candle = { t: number; o: number; h: number; l: number; c: number; v: number };
export type ChartTf = "5m" | "1h" | "4h" | "1d" | "15m";
export type ChartResponse = { pool: string; tf: ChartTf; candles: Candle[]; upstream: string[] };

export type RiskLevel ="ok" | "warn" | "bad" | "unknown";

export type ScanSignal = {
  id: string;
  label: string;
  value: string;
  level: RiskLevel;
  points: number; // contribution to the risk score
  note?: string;
};

export type HolderRow = { rank: number; address: string; label: string | null; pct: number };

export type ScanResult = {
  address: string;
  name: string;
  symbol: string;
  imageUrl: string | null;
  priceUsd: number | null;
  fdvUsd: number | null;
  liquidityUsd: number | null;
  vol24: number | null;
  riskScore: number; // 0..100, higher = riskier
  grade: "LOW" | "MODERATE" | "HIGH" | "EXTREME";
  signals: ScanSignal[];
  holders: HolderRow[];
  topPool: { address: string; name: string; ageHours: number | null; buys24: number; sells24: number } | null;
  upstream: string[];
};

/** What the token popup is showing: a token, optionally with the pool row it came from and a wallet position. */
export type ModalTarget = { tokenAddress: string; pool?: PoolRow; position?: Position; wallet?: string };

export type CheckHistoryItem = {
  address: string;
  symbol: string;
  name: string;
  score: number;
  grade: ScanResult["grade"];
  at: number;
};
