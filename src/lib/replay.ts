/* eslint-disable @typescript-eslint/no-explicit-any */
import "server-only";
import { cgGet } from "./cg";
import { n } from "./pools";
import type { ReplayToken, ReplayTrade, WalletReplay } from "./replay-types";

const MAX_PAGES = 8; // 300 trades per page; without from/to CoinGecko returns the last 7 days
const MAX_TOKENS = 25;
const MIN_TRADE_USD = 1;

// SOL, wrapped SOL and the main stablecoins are the money side of a swap, not a position.
export const QUOTES = new Set([
  "11111111111111111111111111111111",
  "So11111111111111111111111111111111111111112",
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
  "2u1tszSeqZ3qBWF3uNGPFc8TzMk2tdiwknnRMWGWjGWH",
  "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo",
]);

const infoCache = new Map<string, { at: number; v: { symbol: string; name: string } }>();
export async function tokenInfo(addr: string) {
  const hit = infoCache.get(addr);
  if (hit && Date.now() - hit.at < 3_600_000) return hit.v;
  let v = { symbol: addr.slice(0, 4) + "…", name: "Unknown token" };
  try {
    const a = (await cgGet(`/onchain/networks/solana/tokens/${addr}/info`))?.data?.attributes ?? {};
    v = { symbol: a.symbol ?? v.symbol, name: a.name ?? v.name };
  } catch {
    /* keep the placeholder */
  }
  infoCache.set(addr, { at: Date.now(), v });
  return v;
}

/** Supply per token = (market cap, else FDV) / price, from one multi-token call. Missing data gives no entry. */
export async function tokenSupplies(addrs: string[]) {
  const out = new Map<string, number>();
  try {
    const res: any = await cgGet(`/onchain/networks/solana/tokens/multi/${addrs.join(",")}`);
    for (const d of res?.data ?? []) {
      const a = d.attributes ?? {};
      const px = n(a.price_usd);
      const cap = n(a.market_cap_usd) > 0 ? n(a.market_cap_usd) : n(a.fdv_usd);
      if (a.address && px > 0 && cap > 0) out.set(a.address, cap / px);
    }
  } catch {
    /* without supply the UI keeps showing prices */
  }
  return out;
}

export async function buildReplay(wallet: string): Promise<WalletReplay> {
  const rows: any[] = [];
  let cursor: string | null = null;
  let pages = 0;
  while (pages < MAX_PAGES) {
    const res: any = await cgGet(`/onchain/networks/solana/wallets/${wallet}/trades`, {
      per_page: "300",
      ...(cursor ? { cursor } : {}),
    });
    rows.push(...(res.data ?? []));
    pages++;
    cursor = res.meta?.next_cursor ?? null;
    if (!cursor || !(res.data ?? []).length) break;
  }
  const truncated = !!cursor;

  const seen = new Set<string>();
  const byToken = new Map<string, { trades: ReplayTrade[]; pools: Map<string, number> }>();
  let counted = 0;
  for (const r of rows) {
    if (seen.has(r.id)) continue;
    seen.add(r.id);
    const a = r.attributes ?? {};
    if (a.kind !== "buy" && a.kind !== "sell") continue;
    const token: string = a.kind === "buy" ? a.to_token_address : a.from_token_address;
    const amt = n(a.kind === "buy" ? a.to_token_amount : a.from_token_amount);
    const usd = n(a.volume_in_usd);
    if (!token || QUOTES.has(token) || usd < MIN_TRADE_USD || amt <= 0) continue;
    const px = n(a.kind === "buy" ? a.price_to_in_usd : a.price_from_in_usd) || usd / amt;
    const entry: { trades: ReplayTrade[]; pools: Map<string, number> } = byToken.get(token) ?? { trades: [], pools: new Map() };
    entry.trades.push({ t: Math.floor(new Date(a.block_timestamp).getTime() / 1000), kind: a.kind, usd, amt, price: px, dex: a.pool_dex ?? "?", tx: a.tx_hash ?? "" });
    if (a.pool_address) entry.pools.set(a.pool_address, (entry.pools.get(a.pool_address) ?? 0) + 1);
    byToken.set(token, entry);
    counted++;
  }

  const ranked = [...byToken].map(([address, e]) => {
    e.trades.sort((x, y) => x.t - y.t);
    const buyUsd = e.trades.filter((t) => t.kind === "buy").reduce((s, t) => s + t.usd, 0);
    const sellUsd = e.trades.filter((t) => t.kind === "sell").reduce((s, t) => s + t.usd, 0);
    const pool = [...e.pools].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    return { address, pool, buyUsd, sellUsd, trades: e.trades };
  }).sort((a, b) => b.buyUsd + b.sellUsd - (a.buyUsd + a.sellUsd));

  const shown = ranked.slice(0, MAX_TOKENS);
  const [infos, supplies] = await Promise.all([Promise.all(shown.map((t) => tokenInfo(t.address))), tokenSupplies(shown.map((t) => t.address))]);
  const tokens: ReplayToken[] = shown.map((t, i) => ({ ...t, symbol: infos[i].symbol, name: infos[i].name, supply: supplies.get(t.address) ?? null }));

  const all = tokens.flatMap((t) => t.trades.map((x) => x.t));
  return {
    wallet,
    days: 7,
    generatedAt: new Date().toISOString(),
    coverage: {
      trades: counted,
      first: all.length ? new Date(Math.min(...all) * 1000).toISOString() : null,
      last: all.length ? new Date(Math.max(...all) * 1000).toISOString() : null,
      truncated,
    },
    tokens,
    hiddenTokens: Math.max(0, ranked.length - shown.length),
    upstream: ["/onchain/networks/solana/wallets/{addr}/trades", "/onchain/networks/solana/tokens/{addr}/info", "/onchain/networks/solana/tokens/multi/{addrs}", "/onchain/networks/solana/pools/{pool}/ohlcv (on demand)"],
  };
}
