/* eslint-disable @typescript-eslint/no-explicit-any */
import "server-only";
import { cgGet } from "./cg";
import { isSolana, n, parsePool } from "./pools";
import type { Narrative, NarrativeLabel, PoolRow, RadarResponse } from "./terminal-types";

const TTL_MS = 60_000;
const CATEGORY_COUNT = 24;
const MIN_POOL_LIQUIDITY = 1_000; // USD

let cache: { at: number; data: RadarResponse } | null = null;
let inflight: Promise<RadarResponse> | null = null;

export function getRadar(): Promise<RadarResponse> {
  if (cache && Date.now() - cache.at < TTL_MS) return Promise.resolve(cache.data);
  if (!inflight) {
    inflight = build()
      .then((d) => {
        cache = { at: Date.now(), data: d };
        return d;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));

/**
 * Narrative score, 0..100. Heuristic of this app, not a CoinGecko metric.
 *   40%  volume acceleration: Solana pool volume run-rate (1h and 6h) vs the 24h average
 *   25%  price action: liquidity-weighted 6h price change
 *   15%  buy pressure: buys / (buys + sells) over 6h
 *   20%  liquidity depth: log-scaled pooled liquidity, so thin narratives cannot top the board
 */
export function scoreNarrative(pools: PoolRow[]) {
  const volH1 = sum(pools, (p) => p.vol.h1);
  const volH6 = sum(pools, (p) => p.vol.h6);
  const volH24 = sum(pools, (p) => p.vol.h24);
  const liquidity = sum(pools, (p) => p.reserveUsd);

  const avgHour = volH24 / 24;
  const r1 = avgHour > 0 ? volH1 / avgHour : 0;
  const r6 = avgHour > 0 ? volH6 / 6 / avgHour : 0;
  const accel = 0.5 * r1 + 0.5 * r6;

  const priceH6 = liquidity > 0 ? sum(pools, (p) => clamp(p.chg.h6, -100, 500) * p.reserveUsd) / liquidity : 0;

  const buys = sum(pools, (p) => p.buys.h6);
  const sells = sum(pools, (p) => p.sells.h6);
  const buyShare = buys + sells > 0 ? buys / (buys + sells) : 0.5;

  const parts = {
    accel: accel > 0 ? clamp(0.5 + Math.log2(accel) / 4) : 0,
    price: clamp((clamp(priceH6, -50, 100) + 50) / 150),
    buy: clamp((buyShare - 0.4) / 0.25),
    depth: liquidity > 0 ? clamp((Math.log10(liquidity) - 4.5) / 2.5) : 0,
  };
  const score = Math.round(100 * (0.4 * parts.accel + 0.25 * parts.price + 0.15 * parts.buy + 0.2 * parts.depth));
  const label: NarrativeLabel = score >= 70 ? "HOT" : score >= 55 ? "RISING" : score >= 40 ? "NEUTRAL" : "COOLING";
  return { score, label, parts, volH1, volH6, volH24, liquidity, accel, priceH6, buyPct: buyShare * 100 };
}

function sum<T>(xs: T[], f: (x: T) => number) {
  return xs.reduce((s, x) => s + f(x), 0);
}

async function build(): Promise<RadarResponse> {
  const pages = await Promise.all(
    [1, 2, 3].map((p) => cgGet("/onchain/categories", { page: String(p) }).catch(() => ({ data: [] }))),
  );
  const cats: any[] = pages
    .flatMap((p) => p.data ?? [])
    .filter((c) => n(c.attributes?.h24_volume_usd) > 0)
    .sort((a, b) => n(b.attributes.h24_volume_usd) - n(a.attributes.h24_volume_usd))
    .slice(0, CATEGORY_COUNT);

  // 1) top pools per category (these carry only h24 volume)
  const perCat = await Promise.all(
    cats.map(async (c) => {
      try {
        const res = await cgGet(`/onchain/categories/${c.id}/pools`, { sort: "h24_volume_usd_desc", page: "1" });
        return { cat: c, raw: (res.data ?? []).filter(isSolana) as any[] };
      } catch {
        return { cat: c, raw: [] as any[] };
      }
    }),
  );

  // 2) enrich every distinct pool with h1/h6/h24 volume and buy/sell counts
  const addrs = [...new Set(perCat.flatMap((x) => x.raw.map((p) => p.attributes?.address as string)))].filter(Boolean);
  const chunks: string[][] = [];
  for (let i = 0; i < addrs.length; i += 20) chunks.push(addrs.slice(i, i + 20));
  const enriched = new Map<string, any>();
  await Promise.all(
    chunks.map(async (ch) => {
      try {
        const res = await cgGet(`/onchain/networks/solana/pools/multi/${ch.join(",")}`);
        for (const p of res.data ?? []) enriched.set(p.attributes?.address, p);
      } catch {
        /* fall back to the category payload for this chunk */
      }
    }),
  );

  const results = await Promise.all(
    perCat.map(async ({ cat: c, raw }): Promise<Narrative | null> => {
      try {
        // Ignore drained pools: near-zero liquidity with large volume is not a real narrative signal.
        const pools: PoolRow[] = raw
          .map((p) => parsePool(enriched.get(p.attributes?.address) ?? p))
          .filter((p) => p.reserveUsd >= MIN_POOL_LIQUIDITY);
        if (pools.length < 2) return null; // too few Solana pools to call it a narrative
        const s = scoreNarrative(pools);
        return {
          id: c.id,
          name: c.attributes.name,
          score: s.score,
          label: s.label,
          pools: pools.length,
          volH1: s.volH1,
          volH6: s.volH6,
          volH24: s.volH24,
          accel: s.accel,
          priceH6: s.priceH6,
          buyPct: s.buyPct,
          liquidity: s.liquidity,
          parts: s.parts,
          top: pools.sort((a, b) => b.vol.h24 - a.vol.h24).slice(0, 8),
        };
      } catch {
        return null;
      }
    }),
  );

  // Different categories can hold the same pools (e.g. "Donald Trump" and "US Presidential Election"):
  // keep the first one seen after sorting so each narrative on the board is distinct.
  const seen = new Set<string>();
  const narratives = results
    .filter((r): r is Narrative => r !== null && r.volH24 >= 1_000) // drop dormant narratives (e.g. closed-market stocks)
    .sort((a, b) => b.score - a.score)
    .filter((r) => {
      const sig = r.top.slice(0, 5).map((p) => p.address).sort().join("|");
      if (seen.has(sig)) return false;
      seen.add(sig);
      return true;
    });

  return {
    updatedAt: new Date().toISOString(),
    narratives,
    upstream: [
      "/onchain/categories?page=1..3",
      `/onchain/categories/{id}/pools x${cats.length}`,
      `/onchain/networks/solana/pools/multi x${chunks.length}`,
    ],
  };
}
