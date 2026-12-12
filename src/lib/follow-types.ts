// Follow wallets: a live feed of the latest trades of wallets the user follows.

export type FollowTrade = {
  id: string;
  wallet: string;
  t: number; // unix seconds
  kind: "buy" | "sell";
  token: string;
  symbol: string;
  usd: number;
  amt: number;
  price: number; // USD per token at the time
  mcap: number | null; // price x today's supply, when CoinGecko has the supply
  dex: string;
  tx: string;
};

export type FollowResponse = {
  updatedAt: string;
  trades: FollowTrade[]; // newest first, up to 30 per wallet
  errors: Record<string, string>; // per-wallet failures
  upstream: string[];
};
