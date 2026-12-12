"use client";

import { useEffect, useState } from "react";
import { IntelCard } from "@/components/IntelCard";
import { api, type LogKind } from "@/lib/api";
import { duration, money, short, signedUsd } from "@/lib/format";
import type { TokenOutcome, WalletIntel } from "@/lib/intel-types";
import { CopyButton } from "./CopyButton";
import { Bar } from "./Panel";

function Stat({ k, v, c = "text-zinc-100", id }: { k: string; v: string; c?: string; id?: string }) {
  return (
    <div className="bg-black px-2 py-1.5" data-metric={id}>
      <div className="text-[10px] text-zinc-500">{k}</div>
      <div className={`tabular-nums text-xs ${c}`}>{v}</div>
    </div>
  );
}

function Outcomes({ title, rows }: { title: string; rows: TokenOutcome[] }) {
  return (
    <div>
      <div className="mb-1 text-[10px] uppercase tracking-widest text-zinc-500">{title}</div>
      {rows.length === 0 ? (
        <p className="text-[11px] text-zinc-600">None in this window.</p>
      ) : (
        <ul className="space-y-1">
          {rows.map((r) => (
            <li key={r.address} className="flex items-center justify-between gap-2 text-[11px]">
              <span className="min-w-0 truncate text-zinc-300" title={r.name}>
                {r.symbol}
                {r.category && <span className="ml-1 text-zinc-600">· {r.category}</span>}
              </span>
              <span className={`shrink-0 tabular-nums ${r.realizedUsd >= 0 ? "text-emerald-400" : "text-rose-400"}`}>{signedUsd(Math.round(r.realizedUsd))}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function IntelModal({ wallet, onClose, onReplay, followed, onToggleFollow, log }: {
  wallet: string; onClose: () => void; onReplay: (wallet: string) => void; followed: boolean; onToggleFollow: () => void; log: (m: string, k?: LogKind) => void;
}) {
  const [intel, setIntel] = useState<WalletIntel | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    api<WalletIntel>(`/api/intel/${wallet}`, log)
      .then((r) => live && setIntel(r))
      .catch((e) => live && setError(e instanceof Error ? e.message : "Analysis failed"));
    return () => {
      live = false;
    };
  }, [wallet, log]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const m = intel?.metrics;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 backdrop-blur-sm" onClick={onClose}>
      <div
        className="flex max-h-full w-full max-w-5xl flex-col border border-emerald-500/40 bg-black font-mono text-zinc-200 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Wallet intelligence report"
      >
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-500/25 bg-emerald-500/5 px-3 py-2">
          <div className="flex items-center gap-3 text-xs">
            <span className="font-bold tracking-widest text-emerald-400">WALLET INTELLIGENCE</span>
            <span className="text-zinc-400" title={wallet}>{short(wallet)}</span>
            <CopyButton value={wallet} />
            <button
              onClick={onToggleFollow}
              title={followed ? "Unfollow this wallet" : "Follow: new trades appear in Live Feed › wallets"}
              className={`flex h-[22px] items-center border px-2 text-[10px] uppercase tracking-widest ${followed ? "border-amber-400/60 text-amber-300" : "border-white/15 text-zinc-400 hover:border-amber-400/50 hover:text-amber-300"}`}
            >
              {followed ? "★ Following" : "☆ Follow"}
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onReplay(wallet)}
              className="flex h-[22px] items-center border border-sky-400/40 bg-sky-400/10 px-3 text-[11px] font-bold uppercase tracking-widest text-sky-300 hover:bg-sky-400/20"
              title="Step through this wallet's last 7 days of trades on the chart"
            >
              ▶ Replay trades
            </button>
            <button onClick={onClose} className="px-2 text-zinc-400 hover:text-white" aria-label="Close">✕</button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-auto p-3">
          {!intel && !error && (
            <div className="space-y-2" aria-busy>
              <p className="text-xs text-zinc-400">Reading 29 days of on-chain trades from CoinGecko and matching buys to sells…</p>
              {[0, 1, 2, 3].map((i) => <div key={i} className="h-12 animate-pulse border border-white/10 bg-white/[0.04]" />)}
            </div>
          )}
          {error && <p className="text-xs text-rose-400">{error}</p>}

          {intel && m && (
            <div className="grid gap-4 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
              <div className="space-y-3">
                <IntelCard intel={intel} />
              </div>

              <div className="min-w-0 space-y-4 text-xs">
                {intel.archetype === "Bot-like" && (
                  <div className="border border-amber-400/40 bg-amber-400/5 p-2 text-[11px] leading-relaxed text-amber-200">
                    Automated-looking wallet ({intel.botReasons.join("; ")}). Style labels and PnL here describe a bot or market maker, not a manual trader.
                  </div>
                )}

                <section>
                  <h3 className="mb-1 text-[10px] uppercase tracking-widest text-zinc-500">Metrics (computed from {m.trades.toLocaleString("en-US")} trades)</h3>
                  <div className="grid grid-cols-2 gap-px bg-white/10 sm:grid-cols-4">
                    <Stat id="tradesPerDay" k="TRADES / DAY" v={m.tradesPerDay.toFixed(1)} />
                    <Stat id="medianHoldSec" k="MEDIAN HOLD" v={duration(m.medianHoldSec)} />
                    <Stat id="medianEntryUsd" k="MEDIAN ENTRY" v={m.medianEntryUsd == null ? "n/a" : money(m.medianEntryUsd)} />
                    <Stat id="winRate" k="WIN RATE" v={m.winRate == null ? "n/a" : `${Math.round(m.winRate * 100)}%`} />
                    <Stat id="realizedUsd" k="REALIZED (FIFO)" v={signedUsd(Math.round(m.realizedUsd))} c={m.realizedUsd >= 0 ? "text-emerald-400" : "text-rose-400"} />
                    <Stat id="profitFactor" k="PROFIT FACTOR" v={m.profitFactor == null ? "n/a" : m.profitFactor.toFixed(2)} />
                    <Stat id="top1BuyShare" k="TOP TOKEN SHARE" v={m.top1BuyShare == null ? "n/a" : `${Math.round(m.top1BuyShare * 100)}%`} />
                    <Stat id="topDex" k="MAIN DEX" v={m.topDex ?? "n/a"} />
                  </div>
                </section>

                {m.holdBuckets.length > 0 && (
                  <section>
                    <h3 className="mb-1 text-[10px] uppercase tracking-widest text-zinc-500">Holding time · share of sold volume</h3>
                    <ul className="space-y-1">
                      {m.holdBuckets.map((b) => (
                        <li key={b.label} className="grid grid-cols-[4.5rem_1fr_2.5rem] items-center gap-2 text-[11px]">
                          <span className="text-zinc-400">{b.label}</span>
                          <Bar value={b.pct * 100} />
                          <span className="text-right tabular-nums text-zinc-300">{Math.round(b.pct * 100)}%</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <Outcomes title="Best realized" rows={intel.winners} />
                  <Outcomes title="Worst realized" rows={intel.losers} />
                </div>

                {intel.categories.length > 0 && (
                  <section>
                    <h3 className="mb-1 text-[10px] uppercase tracking-widest text-zinc-500">By CoinGecko category (classified tokens)</h3>
                    <ul className="space-y-1">
                      {intel.categories.map((c) => (
                        <li key={c.name} className="flex justify-between gap-2 text-[11px]">
                          <span className="truncate text-zinc-300">{c.name} <span className="text-zinc-600">· {c.tokens} tokens · bought {money(c.buyUsd)}</span></span>
                          <span className={`tabular-nums ${c.realizedUsd >= 0 ? "text-emerald-400" : "text-rose-400"}`}>{signedUsd(Math.round(c.realizedUsd))}</span>
                        </li>
                      ))}
                    </ul>
                    {intel.unclassifiedBuyShare != null && (
                      <p className="mt-1 text-[10px] text-zinc-600">{Math.round(intel.unclassifiedBuyShare * 100)}% of buy volume is in tokens with no category.</p>
                    )}
                  </section>
                )}

                <section>
                  <h3 className="mb-1 text-[10px] uppercase tracking-widest text-zinc-500">Recent change · last 7 days vs before</h3>
                  <div className="grid grid-cols-3 gap-px bg-white/10 text-[11px]">
                    {[
                      ["", "Last 7d", "Before"],
                      ["Trades / day", intel.recent.last7.tradesPerDay.toFixed(1), intel.recent.prior.tradesPerDay.toFixed(1)],
                      ["Median hold", duration(intel.recent.last7.medianHoldSec), duration(intel.recent.prior.medianHoldSec)],
                      ["Median entry", intel.recent.last7.medianEntryUsd == null ? "n/a" : money(intel.recent.last7.medianEntryUsd), intel.recent.prior.medianEntryUsd == null ? "n/a" : money(intel.recent.prior.medianEntryUsd)],
                      ["Best category", intel.recent.last7.topCategory ?? "n/a", intel.recent.prior.topCategory ?? "n/a"],
                    ].flat().map((c, i) => (
                      <div key={i} className={`bg-black px-2 py-1 ${i % 3 === 0 ? "text-zinc-500" : "truncate tabular-nums text-zinc-200"}`}>{c}</div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
