/* eslint-disable @typescript-eslint/no-explicit-any */
import "server-only";
import { cgGet } from "./cg";
import { n } from "./pools";
import { QUOTES, tokenInfo, tokenSupplies } from "./replay";
import type { FollowResponse, FollowTrade } from "./follow-types";

const PER_WALLET = 30;
const MIN_TRADE_USD = 1;
const TTL_MS = 10_000; // several browser tabs or fast polls share one upstream call

const walletCache = new Map<string, { at: number; rows: any[] }>();
const supplyCache = new Map<string, { at: number; v: number | null }>();

async function walletRows(wallet: string): Promise<any[]> {
  const hit = walletCache.get(wallet);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.rows;
  // Newest first. No from/to means the last 7 days, which is plenty for a live feed.
  const res: any = await cgGet(`/onchain/networks/solana/wallets/${wallet}/trades`, { per_page: String(PER_WALLET) });
  const rows: any[] = res?.data ?? [];
  walletCache.set(wallet, { at: Date.now(), rows });
  return rows;
}

export async function buildFollow(wallets: string[]): Promise<FollowResponse> {
  const errors: Record<string, string> = {};
  const raw: { wallet: string; row: any }[] = [];
  await Promise.all(
    wallets.map(async (w) => {
      try {
        for (const row of await walletRows(w)) raw.push({ wallet: w, row });
      } catch (e) {
        errors[w] = e instanceof Error ? e.message : "Request failed";
      }
    }),
  );

  const parsed = raw.flatMap(({ wallet, row }) => {
    const a = row.attributes ?? {};
    if (a.kind !== "buy" && a.kind !== "sell") return [];
    const token: string = a.kind === "buy" ? a.to_token_address : a.from_token_address;
    const amt = n(a.kind === "buy" ? a.to_token_amount : a.from_token_amount);
    const usd = n(a.volume_in_usd);
    if (!token || QUOTES.has(token) || usd < MIN_TRADE_USD || amt <= 0) return [];
    const price = n(a.kind === "buy" ? a.price_to_in_usd : a.price_from_in_usd) || usd / amt;
    return [{ id: String(row.id), wallet, t: Math.floor(new Date(a.block_timestamp).getTime() / 1000), kind: a.kind as "buy" | "sell", token, usd, amt, price, dex: a.pool_dex ?? "?", tx: a.tx_hash ?? "" }];
  });

  const tokens = [...new Set(parsed.map((p) => p.token))];
  const infos = new Map(await Promise.all(tokens.map(async (t) => [t, await tokenInfo(t)] as const)));
  const missing = tokens.filter((t) => !(supplyCache.get(t) && Date.now() - supplyCache.get(t)!.at < 3_600_000));
  for (let i = 0; i < missing.length; i += 30) {
    const chunk = missing.slice(i, i + 30);
    const got = await tokenSupplies(chunk);
    for (const t of chunk) supplyCache.set(t, { at: Date.now(), v: got.get(t) ?? null });
  }

  const seen = new Set<string>();
  const trades: FollowTrade[] = [];
  for (const p of parsed.sort((a, b) => b.t - a.t)) {
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    const supply = supplyCache.get(p.token)?.v ?? null;
    trades.push({ ...p, symbol: infos.get(p.token)?.symbol ?? p.token.slice(0, 4) + "…", mcap: supply ? p.price * supply : null });
  }
  return {
    updatedAt: new Date().toISOString(),
    trades,
    errors,
    upstream: ["/onchain/networks/solana/wallets/{addr}/trades", "/onchain/networks/solana/tokens/{addr}/info", "/onchain/networks/solana/tokens/multi/{addrs}"],
  };
}
