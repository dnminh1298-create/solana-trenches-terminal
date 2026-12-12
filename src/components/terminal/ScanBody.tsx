"use client";

import { ApeCard } from "@/components/ApeCard";
import type { ScanResult } from "@/lib/terminal-types";
import { short } from "@/lib/format";
import { Bar } from "./Panel";

/** Ape Check card + holders + main pool. Used by the scanner panel and the token popup. */
export function ScanBody({ result, loading }: { result: ScanResult; loading: boolean }) {
  return (
    <div className={`space-y-3 text-xs ${loading ? "opacity-60" : ""}`}>
      <ApeCard result={result} />

      <div>
        <div className="mb-1 text-[10px] uppercase tracking-widest text-zinc-500">Top holders</div>
        {result.holders.length === 0 ? (
          <p className="text-zinc-500">No holder data.</p>
        ) : (
          <ul className="space-y-1">
            {result.holders.map((h) => (
              <li key={h.rank} className="grid grid-cols-[1.2rem_5.5rem_1fr_3.2rem] items-center gap-2">
                <span className="text-zinc-500">{h.rank}</span>
                <span className="truncate text-zinc-300" title={h.address}>{h.label ?? short(h.address)}</span>
                <Bar value={Math.min(100, h.pct * 3)} className={h.pct >= 10 ? "bg-amber-400" : "bg-emerald-400"} />
                <span className="text-right tabular-nums text-zinc-100">{h.pct.toFixed(1)}%</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {result.topPool && (
        <div>
          <div className="mb-1 text-[10px] uppercase tracking-widest text-zinc-500">Main pool · {result.topPool.name}</div>
          <div className="flex items-center gap-2">
            <span className="tabular-nums text-emerald-400">{result.topPool.buys24} buys</span>
            <Bar value={(result.topPool.buys24 / Math.max(1, result.topPool.buys24 + result.topPool.sells24)) * 100} className="bg-emerald-400" />
            <span className="tabular-nums text-rose-400">{result.topPool.sells24} sells</span>
          </div>
        </div>
      )}
    </div>
  );
}
