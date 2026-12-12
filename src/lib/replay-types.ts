// Wallet Replay: shapes shared by the API route and the UI, plus the pure FIFO helper used while replaying.

export type ReplayTrade = {
  t: number; // unix seconds
  kind: "buy" | "sell";
  usd: number;
  amt: number; // token amount bought or sold
  price: number; // USD per token at the time of the trade
  dex: string;
  tx: string;
};

export type ReplayToken = {
  address: string;
  symbol: string;
  name: string;
  pool: string | null; // the pool this wallet traded the token in most often
  supply: number | null; // tokens in supply (market cap or FDV divided by price today), used to show trades as market cap
  buyUsd: number;
  sellUsd: number;
  trades: ReplayTrade[]; // oldest first
};

export type WalletReplay = {
  wallet: string;
  days: number;
  generatedAt: string;
  coverage: { trades: number; first: string | null; last: string | null; truncated: boolean };
  tokens: ReplayToken[]; // largest traded volume first
  hiddenTokens: number; // tokens beyond the list limit
  upstream: string[];
};

export type ReplayState = {
  position: number; // tokens still held after this step (from trades seen in the window)
  costBasis: number; // USD cost of that position (FIFO)
  realized: number; // realized PnL so far (FIFO)
  invested: number; // total USD bought so far
  lastHoldSec: number | null; // holding time of the lots closed by the latest sell
  unmatchedSell: boolean; // the latest sell was of tokens bought before the window
};

/** Replays trades[0..upto] with FIFO lots. Only uses trades inside the window, so inventory bought earlier is unknown. */
export function replayState(trades: ReplayTrade[], upto: number): ReplayState {
  const lots: { t: number; amt: number; usd: number }[] = [];
  let realized = 0;
  let invested = 0;
  let lastHoldSec: number | null = null;
  let unmatchedSell = false;

  for (let i = 0; i <= upto && i < trades.length; i++) {
    const tr = trades[i];
    lastHoldSec = null;
    unmatchedSell = false;
    if (tr.kind === "buy") {
      invested += tr.usd;
      lots.push({ t: tr.t, amt: tr.amt, usd: tr.usd });
      continue;
    }
    let remaining = tr.amt;
    let heldW = 0;
    let wSum = 0;
    while (remaining > 1e-12 && lots.length) {
      const lot = lots[0];
      const take = Math.min(lot.amt, remaining);
      const cost = lot.usd * (take / lot.amt);
      const proceeds = tr.usd * (take / tr.amt);
      realized += proceeds - cost;
      heldW += (tr.t - lot.t) * proceeds;
      wSum += proceeds;
      lot.usd -= cost;
      lot.amt -= take;
      remaining -= take;
      if (lot.amt <= 1e-12) lots.shift();
    }
    if (wSum > 0) lastHoldSec = heldW / wSum;
    if (remaining > 1e-12) unmatchedSell = true;
  }
  return {
    position: lots.reduce((s, l) => s + l.amt, 0),
    costBasis: lots.reduce((s, l) => s + l.usd, 0),
    realized,
    invested,
    lastHoldSec,
    unmatchedSell,
  };
}
