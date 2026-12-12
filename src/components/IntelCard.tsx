import { forwardRef } from "react";
import type { WalletIntel } from "@/lib/intel-types";
import { duration, money, short, signedUsd } from "@/lib/format";

const TONE: Record<string, string> = {
  "Bot-like": "text-amber-300 border-amber-400/50",
  "Insufficient data": "text-zinc-400 border-zinc-500/50",
};

/** Shareable card. Every figure is read from the computed report, none is typed in by hand. */
export const IntelCard = forwardRef<HTMLDivElement, { intel: WalletIntel }>(function IntelCard({ intel }, ref) {
  const m = intel.metrics;
  const stats: [string, string, string?][] = [
    ["TRADES", m.trades.toLocaleString("en-US")],
    ["TOKENS", String(m.distinctTokens)],
    ["MEDIAN HOLD", duration(m.medianHoldSec)],
    ["WIN RATE", m.winRate == null ? "n/a" : `${Math.round(m.winRate * 100)}%`],
    ["REALIZED PNL", signedUsd(Math.round(m.realizedUsd)), m.realizedUsd >= 0 ? "text-emerald-400" : "text-rose-400"],
    ["TOP-3 PROFIT SHARE", m.top3ProfitShare == null ? "n/a" : `${Math.round(m.top3ProfitShare * 100)}%`],
  ];

  return (
    <div ref={ref} className="w-full max-w-[26rem] border border-emerald-500/40 bg-black p-4 font-mono text-zinc-200">
      <div className="flex items-center justify-between text-[10px] uppercase tracking-widest">
        <span className="text-emerald-400">Wallet intelligence</span>
        <span className="text-zinc-500">last {intel.windowDays} days</span>
      </div>
      <div className="mt-3 flex items-end justify-between gap-2">
        <div>
          <div className="text-[10px] text-zinc-500">{short(intel.wallet)}</div>
          <div className={`mt-1 inline-block border px-2 py-0.5 text-sm font-bold ${TONE[intel.archetype] ?? "text-emerald-300 border-emerald-400/50"}`}>
            {intel.archetype}
          </div>
        </div>
        <div className="text-right text-[10px] text-zinc-500">
          <div>bot-likeness</div>
          <div className="text-sm text-zinc-200">{intel.botScore}/100</div>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-px bg-white/10 text-[10px]">
        {stats.map(([k, v, c]) => (
          <div key={k} className="bg-black px-2 py-1.5">
            <div className="text-zinc-500">{k}</div>
            <div className={`tabular-nums text-xs ${c ?? "text-zinc-100"}`}>{v}</div>
          </div>
        ))}
      </div>

      <ul className="mt-3 space-y-1.5 text-[11px] leading-snug text-zinc-300">
        {intel.findings.map((f) => (
          <li key={f.id} className="flex gap-1.5">
            <span className={f.tone === "watch" ? "text-amber-400" : f.tone === "good" ? "text-emerald-400" : "text-zinc-600"}>›</span>
            <span>{f.text}</span>
          </li>
        ))}
      </ul>

      {m.realizedUsd !== 0 && (
        <div className="mt-3 text-[10px] text-zinc-500">
          Bought {money(m.totalBuyUsd)} · sold {money(m.totalSellUsd)}
        </div>
      )}
    </div>
  );
});
