/* eslint-disable @typescript-eslint/no-explicit-any */
import type { PoolRow } from "./terminal-types";

export const n = (v: unknown): number => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};

/** One GeckoTerminal pool object -> PoolRow. */
export function parsePool(p: any): PoolRow {
  const a = p?.attributes ?? {};
  const tok: string | undefined = p?.relationships?.base_token?.data?.id;
  const tx = a.transactions ?? {};
  return {
    address: a.address ?? String(p?.id ?? "").replace(/^solana_/, ""),
    name: a.name ?? "?",
    tokenAddress: tok ? tok.replace(/^solana_/, "") : null,
    createdAt: a.pool_created_at ?? null,
    priceUsd: n(a.base_token_price_usd),
    fdvUsd: n(a.fdv_usd),
    mcapUsd: n(a.market_cap_usd) > 0 ? n(a.market_cap_usd) : null,
    reserveUsd: n(a.reserve_in_usd),
    vol: { h1: n(a.volume_usd?.h1), h6: n(a.volume_usd?.h6), h24: n(a.volume_usd?.h24) },
    chg: {
      h1: n(a.price_change_percentage?.h1),
      h6: n(a.price_change_percentage?.h6),
      h24: n(a.price_change_percentage?.h24),
    },
    buys: { h1: n(tx.h1?.buys), h6: n(tx.h6?.buys) },
    sells: { h1: n(tx.h1?.sells), h6: n(tx.h6?.sells) },
  };
}

export const isSolana = (p: any) => typeof p?.id === "string" && p.id.startsWith("solana_");
