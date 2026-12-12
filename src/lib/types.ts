// Normalized shapes the UI renders. A mapper in src/lib/normalize.ts will convert
// real CoinGecko responses into these once response fields are verified with a live key.

export type Position = {
  address: string;
  symbol: string;
  name: string;
  imageUrl?: string;
  balance: number;
  priceUsd: number;
  valueUsd: number;
  pnl: {
    realizedUsd: number | null;
    unrealizedUsd: number | null;
    avgEntryUsd: number | null;
  };
};

export type RiskSignal = {
  id: string;
  label: string;
  value: string;
  level: "ok" | "warn" | "bad" | "unknown";
  note?: string;
};

export type TokenCheck = {
  address: string;
  signals: RiskSignal[];
  topHoldersPct: number | null; // share held by top 10 holders
  holderCount: number | null;
  liquidityUsd: number | null;
};

export type Portfolio = {
  wallet: string;
  source: "live" | "sample";
  positions: Position[];
};
