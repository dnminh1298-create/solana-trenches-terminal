import { forwardRef } from "react";
import type { ScanResult } from "@/lib/terminal-types";
import { money, price, short } from "@/lib/format";

const DOT = { ok: "bg-emerald-400", warn: "bg-amber-400", bad: "bg-rose-500", unknown: "bg-white/30" } as const;
const GRADE = {
  LOW: "text-emerald-400",
  MODERATE: "text-amber-400",
  HIGH: "text-orange-400",
  EXTREME: "text-rose-500",
} as const;
const GRADE_BAR = { LOW: "bg-emerald-400", MODERATE: "bg-amber-400", HIGH: "bg-orange-500", EXTREME: "bg-rose-500" } as const;

/** Shareable Ape Check card for a token contract address. Exported to PNG by the scanner panel. */
export const ApeCard = forwardRef<HTMLDivElement, { result: ScanResult }>(function ApeCard({ result: r }, ref) {
  return (
    <div ref={ref} className="w-full rounded-2xl border border-white/10 bg-gradient-to-br from-zinc-900 to-zinc-950 p-5 text-white">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-widest text-emerald-400">Ape Check · Solana</p>
          <h2 className="truncate text-3xl font-bold">{r.symbol}</h2>
          <p className="truncate text-xs text-white/50">
            {r.name} · {short(r.address)}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-mono text-lg">{price(r.priceUsd)}</p>
          <p className="text-[10px] text-white/50">
            FDV {money(r.fdvUsd)} · LIQ {money(r.liquidityUsd)}
          </p>
        </div>
      </div>

      <div className="mt-4 rounded-xl bg-white/5 p-3">
        <div className="flex items-end justify-between">
          <span className="text-[10px] uppercase tracking-widest text-white/50">Risk score</span>
          <span className={`text-2xl font-bold ${GRADE[r.grade]}`}>
            {r.riskScore}
            <span className="text-xs text-white/40">/100</span> <span className="text-sm">{r.grade}</span>
          </span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded bg-white/10">
          <div className={`h-full ${GRADE_BAR[r.grade]}`} style={{ width: `${r.riskScore}%` }} />
        </div>
      </div>

      <ul className="mt-4 space-y-1.5">
        {r.signals.map((s) => (
          <li key={s.id} className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-2">
              <span className={`h-2 w-2 rounded-full ${DOT[s.level]}`} />
              {s.label}
            </span>
            <span className="font-mono text-white/80">{s.value}</span>
          </li>
        ))}
      </ul>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-white/10 pt-3 text-[10px] text-white/40">
        <span>Data: CoinGecko API · Solana</span>
      </div>
    </div>
  );
});
