"use client";

import { useState } from "react";
import type { FollowResponse } from "@/lib/follow-types";
import type { FeedResponse, PoolRow, ValueMode } from "@/lib/terminal-types";
import { money, price, short } from "@/lib/format";
import { Empty, Panel } from "./Panel";
import { PoolTable } from "./PoolsPanel";

type Tab = "trending" | "fresh" | "wallets";
const utc = (t: number) => new Date(t * 1000).toISOString().slice(11, 19);

export function FeedPanel({ data, error, loading, onPick, mode, onModeChange, following, follow, followError, fresh, onSeen, onUnfollow, onPickToken }: {
  data: FeedResponse | null; error: string | null; loading: boolean; onPick: (pool: PoolRow) => void; mode: ValueMode; onModeChange: (m: ValueMode) => void;
  following: string[]; follow: FollowResponse | null; followError: string | null; fresh: Set<string>;
  onSeen: () => void; onUnfollow: (wallet: string) => void; onPickToken: (tokenAddress: string) => void;
}) {
  const [tab, setTab] = useState<Tab>("trending");
  const rows = data ? (tab === "trending" ? data.trending : data.fresh) : [];

  const tabs: { id: Tab; label: string }[] = [
    { id: "trending", label: "trending 1h" },
    { id: "fresh", label: "new pools" },
    { id: "wallets", label: "wallets" },
  ];

  return (
    <Panel
      title="Live Feed"
      right={
        <span className="flex items-center gap-3">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => {
                setTab(t.id);
                if (t.id === "wallets") onSeen();
              }}
              className={`uppercase ${tab === t.id ? "text-emerald-400" : "text-zinc-500 hover:text-zinc-300"}`}
            >
              {t.label}
              {t.id === "wallets" && following.length > 0 && (
                <span className={`ml-1 ${fresh.size > 0 && tab !== "wallets" ? "animate-pulse text-amber-300" : "text-zinc-600"}`}>
                  {fresh.size > 0 && tab !== "wallets" ? `+${fresh.size}` : following.length}
                </span>
              )}
            </button>
          ))}
          <span>{loading ? "…" : ""}</span>
        </span>
      }
    >
      {tab !== "wallets" && (
        <>
          {error && <p className="p-3 text-xs text-rose-400">{error}</p>}
          {!data && !error && <Empty>Loading pools…</Empty>}
          {data && <PoolTable pools={rows} onPick={onPick} showAge={tab === "fresh"} mode={mode} onModeChange={onModeChange} />}
        </>
      )}

      {tab === "wallets" && (
        <div className="text-[11px]">
          {following.length === 0 ? (
            <Empty>No wallets followed. Use ☆ in Recent wallets, or type follow &lt;address&gt;.</Empty>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-1 border-b border-white/10 px-2 py-1.5">
                {following.map((w) => (
                  <span key={w} className="flex items-center gap-1 border border-amber-400/40 bg-amber-400/10 px-1.5 py-0.5 text-amber-200" title={w}>
                    {short(w)}
                    <button onClick={() => onUnfollow(w)} className="text-amber-300/70 hover:text-white" aria-label={`Unfollow ${short(w)}`}>✕</button>
                  </span>
                ))}
                <span className="ml-auto text-[10px] text-zinc-600">updates every 20s · ~1 min delay</span>
              </div>
              {followError && <p className="p-2 text-rose-400">{followError}</p>}
              {follow && Object.entries(follow.errors).map(([w, e]) => (
                <p key={w} className="px-2 pt-1 text-rose-400">{short(w)}: {e}</p>
              ))}
              {!follow && !followError && <Empty>Loading trades…</Empty>}
              {follow && follow.trades.length === 0 && <Empty>No token trades in the last 7 days.</Empty>}
              {follow && follow.trades.length > 0 && (
                <table className="w-full text-left">
                  <thead className="sticky top-0 bg-zinc-950 text-zinc-500">
                    <tr>
                      <th className="px-2 py-1 font-normal">TIME</th>
                      <th className="py-1 font-normal">WALLET</th>
                      <th className="py-1 font-normal">SIDE</th>
                      <th className="py-1 font-normal">TOKEN</th>
                      <th className="py-1 text-right font-normal">USD</th>
                      <th className="px-2 py-1 text-right font-normal">
                        <button onClick={() => onModeChange(mode === "price" ? "mcap" : "price")} className="uppercase text-emerald-400/80 hover:text-emerald-300" title="Switch between price and market cap">
                          {mode === "price" ? "PRICE" : "MCAP"} ⇄
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {follow.trades.map((t) => (
                      <tr
                        key={t.id}
                        onClick={() => onPickToken(t.token)}
                        title="Click for the chart and risk scan"
                        className={`cursor-pointer border-t border-white/5 hover:bg-emerald-500/10 ${fresh.has(t.id) ? "bg-amber-400/10" : ""}`}
                      >
                        <td className="px-2 py-1.5 tabular-nums text-zinc-500">{utc(t.t)}</td>
                        <td className="py-1.5 text-zinc-400">{short(t.wallet)}</td>
                        <td className={`py-1.5 font-bold uppercase ${t.kind === "buy" ? "text-emerald-400" : "text-rose-400"}`}>{t.kind}</td>
                        <td className="max-w-24 truncate py-1.5 text-zinc-100">{t.symbol}</td>
                        <td className="py-1.5 text-right tabular-nums text-zinc-300">{money(t.usd)}</td>
                        <td className={`px-2 py-1.5 text-right tabular-nums ${mode === "mcap" && t.mcap == null ? "text-zinc-600" : "text-zinc-300"}`} title={mode === "mcap" && t.mcap == null ? "Market cap not available, showing price" : undefined}>{mode === "mcap" && t.mcap != null ? money(t.mcap) : price(t.price)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )}
        </div>
      )}
    </Panel>
  );
}
