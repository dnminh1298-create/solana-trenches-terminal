import type { Portfolio, TokenCheck } from "./types";

// SAMPLE DATA ONLY: invented numbers used to design the UI before API access.
// It is always labelled "Sample data" on screen and must never be shown as real results.
export const SAMPLE_PORTFOLIO: Portfolio = {
  wallet: "SampleWallet1111111111111111111111111111111",
  source: "sample",
  positions: [
    { address: "SAMPLE_AAA", symbol: "AAA", name: "Sample Alpha", balance: 1_250_000, priceUsd: 0.0042, valueUsd: 5250, pnl: { realizedUsd: 320, unrealizedUsd: 2180, avgEntryUsd: 0.0024 } },
    { address: "SAMPLE_BBB", symbol: "BBB", name: "Sample Beta", balance: 84_000, priceUsd: 0.011, valueUsd: 924, pnl: { realizedUsd: 0, unrealizedUsd: -410, avgEntryUsd: 0.0158 } },
    { address: "SAMPLE_CCC", symbol: "CCC", name: "Sample Gamma", balance: 3_100, priceUsd: 1.9, valueUsd: 5890, pnl: { realizedUsd: null, unrealizedUsd: null, avgEntryUsd: null } },
  ],
};

export const SAMPLE_CHECKS: Record<string, TokenCheck> = {
  SAMPLE_AAA: {
    address: "SAMPLE_AAA", topHoldersPct: 38, holderCount: 4120, liquidityUsd: 210_000,
    signals: [
      { id: "mint", label: "Mint authority", value: "Revoked", level: "ok" },
      { id: "freeze", label: "Freeze authority", value: "Revoked", level: "ok" },
      { id: "top10", label: "Top 10 holders", value: "38%", level: "warn", note: "Concentrated supply" },
      { id: "liq", label: "Liquidity", value: "$210K", level: "ok" },
      { id: "holders", label: "Holders", value: "4,120", level: "ok" },
    ],
  },
  SAMPLE_BBB: {
    address: "SAMPLE_BBB", topHoldersPct: 71, holderCount: 312, liquidityUsd: 8_400,
    signals: [
      { id: "mint", label: "Mint authority", value: "Active", level: "bad", note: "Supply can be increased" },
      { id: "freeze", label: "Freeze authority", value: "Revoked", level: "ok" },
      { id: "top10", label: "Top 10 holders", value: "71%", level: "bad" },
      { id: "liq", label: "Liquidity", value: "$8.4K", level: "bad", note: "Thin: exits may move price" },
      { id: "holders", label: "Holders", value: "312", level: "warn" },
    ],
  },
  SAMPLE_CCC: {
    address: "SAMPLE_CCC", topHoldersPct: null, holderCount: null, liquidityUsd: null,
    signals: [
      { id: "mint", label: "Mint authority", value: "Unknown", level: "unknown" },
      { id: "top10", label: "Top 10 holders", value: "Unknown", level: "unknown" },
    ],
  },
};
