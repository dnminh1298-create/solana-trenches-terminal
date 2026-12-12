/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Portfolio, Position, RiskSignal, TokenCheck } from "./types";

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const MIN_VALUE_USD = 1; // hide dust

/** /onchain/wallets/{addr}/balances + /pnl  ->  Portfolio */
export function toPortfolio(wallet: string, balancesRes: any, pnlRes: any): Portfolio {
  const stats = new Map<string, any>();
  for (const s of pnlRes?.data?.attributes?.token_stats ?? []) stats.set(s.address, s);

  const positions: Position[] = (balancesRes?.data?.attributes?.balances ?? [])
    .filter((b: any) => (num(b.value_usd) ?? 0) >= MIN_VALUE_USD)
    .map((b: any): Position => {
      const s = stats.get(b.address);
      return {
        address: b.address,
        symbol: b.symbol,
        name: b.name,
        balance: num(b.balance) ?? 0,
        priceUsd: num(b.price_usd) ?? 0,
        valueUsd: num(b.value_usd) ?? 0,
        pnl: {
          realizedUsd: s ? num(s.realized_pnl_usd) : null,
          unrealizedUsd: s ? num(s.unrealized_pnl_usd) : null,
          avgEntryUsd: s ? num(s.average_buy_price_usd) : null,
        },
      };
    })
    .sort((a: Position, b: Position) => b.valueUsd - a.valueUsd)
    .slice(0, 40);

  return { wallet, source: "live", positions };
}

const fmtCompact = (n: number) =>
  n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `$${(n / 1e3).toFixed(1)}K` : `$${n.toFixed(0)}`;

const authority = (v: unknown): { value: string; level: RiskSignal["level"] } =>
  v === "no" ? { value: "Revoked", level: "ok" } : v === "yes" ? { value: "Active", level: "bad" } : { value: "Unknown", level: "unknown" };

/** /tokens/{addr}/info + /tokens/multi/{addr}  ->  TokenCheck.
 *  Level thresholds are this app's own heuristics, not CoinGecko ratings. */
export function toTokenCheck(address: string, infoRes: any, multiRes: any): TokenCheck {
  const a = infoRes?.data?.attributes ?? {};
  const m = multiRes?.data?.[0]?.attributes ?? {};

  const top10 = num(a.holders?.distribution_percentage?.top_10);
  const holders = num(a.holders?.count);
  const liq = num(m.total_reserve_in_usd);
  const gt = num(a.gt_score);
  const dev = num(a.developer_holding_percentage);

  const mint = authority(a.mint_authority);
  const freeze = authority(a.freeze_authority);
  const honeypot: { value: string; level: RiskSignal["level"] } =
    a.is_honeypot === "no"
      ? { value: "No", level: "ok" }
      : a.is_honeypot === "yes"
        ? { value: "Yes", level: "bad" }
        : { value: "Unknown", level: "unknown" };

  const signals: RiskSignal[] = [
    { id: "mint", label: "Mint authority", ...mint, note: mint.level === "bad" ? "Supply can be increased" : undefined },
    { id: "freeze", label: "Freeze authority", ...freeze, note: freeze.level === "bad" ? "Accounts can be frozen" : undefined },
    { id: "honeypot", label: "Honeypot flag", ...honeypot },
    {
      id: "top10",
      label: "Top 10 holders",
      value: top10 == null ? "Unknown" : `${top10.toFixed(1)}%`,
      level: top10 == null ? "unknown" : top10 >= 50 ? "bad" : top10 >= 30 ? "warn" : "ok",
    },
    {
      id: "liq",
      label: "Pool liquidity",
      value: liq == null ? "Unknown" : fmtCompact(liq),
      level: liq == null ? "unknown" : liq < 10_000 ? "bad" : liq < 50_000 ? "warn" : "ok",
    },
    {
      id: "holders",
      label: "Holders",
      value: holders == null ? "Unknown" : holders.toLocaleString("en-US"),
      level: holders == null ? "unknown" : holders < 300 ? "bad" : holders < 1000 ? "warn" : "ok",
    },
  ];
  if (dev != null)
    signals.push({ id: "dev", label: "Developer holds", value: `${dev.toFixed(1)}%`, level: dev >= 20 ? "bad" : dev >= 5 ? "warn" : "ok" });
  if (gt != null)
    signals.push({ id: "gt", label: "GT Score", value: `${gt.toFixed(0)}/100`, level: gt >= 60 ? "ok" : gt >= 40 ? "warn" : "bad", note: "CoinGecko GeckoTerminal score" });

  return { address, signals, topHoldersPct: top10, holderCount: holders, liquidityUsd: liq };
}
