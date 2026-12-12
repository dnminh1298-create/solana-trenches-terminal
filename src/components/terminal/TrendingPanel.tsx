"use client";

import { useState } from "react";
import type { FeedResponse, PoolRow, ValueMode } from "@/lib/terminal-types";
import { Empty, Panel } from "./Panel";
import { PoolTable } from "./PoolsPanel";

/** Trending pools (1h) and newly created pools, as tabs under the Narrative Radar. */
export function TrendingPanel({ data, error, loading, onPick, mode, onModeChange }: {
  data: FeedResponse | null; error: string | null; loading: boolean; onPick: (pool: PoolRow) => void; mode: ValueMode; onModeChange: (m: ValueMode) => void;
}) {
  const [tab, setTab] = useState<"trending" | "fresh">("trending");
  const rows = data ? (tab === "trending" ? data.trending : data.fresh) : [];

  return (
    <Panel
      title="Live Pools"
      right={
        <span className="flex items-center gap-3">
          {(["trending", "fresh"] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`uppercase ${tab === t ? "text-emerald-400" : "text-zinc-500 hover:text-zinc-300"}`}>
              {t === "trending" ? "trending 1h" : "new pools"}
            </button>
          ))}
          <span>{loading ? "…" : ""}</span>
        </span>
      }
    >
      {error && <p className="p-3 text-xs text-rose-400">{error}</p>}
      {!data && !error && <Empty>Loading pools…</Empty>}
      {data && <PoolTable pools={rows} onPick={onPick} showAge={tab === "fresh"} mode={mode} onModeChange={onModeChange} compact />}
    </Panel>
  );
}
