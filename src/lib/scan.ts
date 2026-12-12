/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-expressions */
import "server-only";
import { cgGet } from "./cg";
import { n } from "./pools";
import type { HolderRow, RiskLevel, ScanResult, ScanSignal } from "./terminal-types";

const WSOL = "So11111111111111111111111111111111111111112";
const SYSTEM = "11111111111111111111111111111111";

const compact = (x: number) =>
  x >= 1e9 ? `$${(x / 1e9).toFixed(2)}B` : x >= 1e6 ? `$${(x / 1e6).toFixed(2)}M` : x >= 1e3 ? `$${(x / 1e3).toFixed(1)}K` : `$${x.toFixed(0)}`;

const opt = (v: unknown): number | null => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));

/**
 * Token risk scan. The score is the sum of points for each red flag found (0..100, higher = riskier).
 * Thresholds are this app's own heuristics, not a CoinGecko rating and not advice.
 * A missing data point contributes 0 points and is shown as "Unknown" rather than guessed.
 */
export async function scanToken(requested: string): Promise<ScanResult> {
  const address = requested === SYSTEM ? WSOL : requested;
  const upstream = [
    `/onchain/networks/solana/tokens/{addr}/info`,
    `/onchain/networks/solana/tokens/multi/{addr}`,
    `/onchain/networks/solana/tokens/{addr}/top_holders`,
    `/onchain/networks/solana/tokens/{addr}/pools`,
  ];
  const [info, multi, holdersRes, poolsRes] = await Promise.all([
    cgGet(`/onchain/networks/solana/tokens/${address}/info`),
    cgGet(`/onchain/networks/solana/tokens/multi/${address}`).catch(() => null),
    cgGet(`/onchain/networks/solana/tokens/${address}/top_holders`).catch(() => null),
    cgGet(`/onchain/networks/solana/tokens/${address}/pools`, { sort: "h24_volume_usd_desc" }).catch(() => null),
  ]);

  const a = info?.data?.attributes ?? {};
  const m = multi?.data?.[0]?.attributes ?? {};
  const holders: HolderRow[] = (holdersRes?.data?.attributes?.holders ?? []).slice(0, 10).map((h: any) => ({
    rank: h.rank,
    address: h.address,
    label: h.label ?? null,
    pct: n(h.percentage),
  }));

  const pool = poolsRes?.data?.[0]?.attributes;
  const ageHours = pool?.pool_created_at ? (Date.now() - new Date(pool.pool_created_at).getTime()) / 3_600_000 : null;

  const top10 = opt(a.holders?.distribution_percentage?.top_10);
  const top1 = holders[0]?.pct ?? null;
  const holderCount = opt(a.holders?.count);
  const liq = opt(m.total_reserve_in_usd);
  const fdv = opt(m.fdv_usd);
  const dev = opt(a.developer_holding_percentage);
  const gt = opt(a.gt_score);

  const signals: ScanSignal[] = [];
  const add = (id: string, label: string, value: string, level: RiskLevel, points: number, note?: string) =>
    signals.push({ id, label, value, level, points: level === "unknown" ? 0 : points, note });

  const auth = (id: string, label: string, v: unknown, pts: number, note: string) =>
    v === "no" ? add(id, label, "Revoked", "ok", 0)
    : v === "yes" ? add(id, label, "Active", "bad", pts, note)
    : add(id, label, "Unknown", "unknown", 0);

  auth("mint", "Mint authority", a.mint_authority, 25, "Supply can be increased");
  auth("freeze", "Freeze authority", a.freeze_authority, 20, "Accounts can be frozen");
  a.is_honeypot === "no" ? add("honeypot", "Honeypot flag", "No", "ok", 0)
  : a.is_honeypot === "yes" ? add("honeypot", "Honeypot flag", "Yes", "bad", 40, "Flagged as unsellable")
  : add("honeypot", "Honeypot flag", "Unknown", "unknown", 0);

  top10 == null ? add("top10", "Top 10 holders", "Unknown", "unknown", 0)
  : add("top10", "Top 10 holders", `${top10.toFixed(1)}%`, top10 >= 50 ? "bad" : top10 >= 30 ? "warn" : "ok", top10 >= 50 ? 20 : top10 >= 30 ? 10 : 0);

  top1 == null ? add("top1", "Largest holder", "Unknown", "unknown", 0)
  : add("top1", "Largest holder", `${top1.toFixed(1)}%`, top1 >= 20 ? "bad" : top1 >= 10 ? "warn" : "ok", top1 >= 20 ? 10 : top1 >= 10 ? 5 : 0, "May include pools, exchanges or burn wallets");

  liq == null ? add("liq", "Pool liquidity", "Unknown", "unknown", 0)
  : add("liq", "Pool liquidity", compact(liq), liq < 10_000 ? "bad" : liq < 50_000 ? "warn" : "ok", liq < 10_000 ? 20 : liq < 50_000 ? 10 : 0);

  holderCount == null ? add("holders", "Holders", "Unknown", "unknown", 0)
  : add("holders", "Holders", holderCount.toLocaleString("en-US"), holderCount < 300 ? "bad" : holderCount < 1000 ? "warn" : "ok", holderCount < 300 ? 15 : holderCount < 1000 ? 7 : 0);

  dev == null ? add("dev", "Developer holds", "Unknown", "unknown", 0)
  : add("dev", "Developer holds", `${dev.toFixed(1)}%`, dev >= 20 ? "bad" : dev >= 5 ? "warn" : "ok", dev >= 20 ? 10 : dev >= 5 ? 4 : 0);

  ageHours == null ? add("age", "Main pool age", "Unknown", "unknown", 0)
  : add("age", "Main pool age", ageHours < 48 ? `${Math.max(1, Math.round(ageHours))}h` : `${Math.round(ageHours / 24)}d`, ageHours < 24 ? "bad" : ageHours < 24 * 7 ? "warn" : "ok", ageHours < 24 ? 10 : ageHours < 24 * 7 ? 4 : 0);

  gt == null ? add("gt", "GT Score", "Unknown", "unknown", 0)
  : add("gt", "GT Score", `${gt.toFixed(0)}/100`, gt >= 60 ? "ok" : gt >= 40 ? "warn" : "bad", gt >= 60 ? 0 : gt >= 40 ? 3 : 8, "CoinGecko GeckoTerminal score");

  const riskScore = Math.min(100, signals.reduce((s, x) => s + x.points, 0));
  const grade = riskScore < 20 ? "LOW" : riskScore < 45 ? "MODERATE" : riskScore < 70 ? "HIGH" : "EXTREME";

  return {
    address,
    name: a.name ?? m.name ?? "Unknown token",
    symbol: a.symbol ?? m.symbol ?? "?",
    imageUrl: a.image_url ?? null,
    priceUsd: opt(m.price_usd),
    fdvUsd: fdv,
    liquidityUsd: liq,
    vol24: opt(m.volume_usd?.h24),
    riskScore,
    grade,
    signals,
    holders,
    topPool: pool
      ? { address: pool.address, name: pool.name, ageHours, buys24: n(pool.transactions?.h24?.buys), sells24: n(pool.transactions?.h24?.sells) }
      : null,
    upstream,
  };
}
