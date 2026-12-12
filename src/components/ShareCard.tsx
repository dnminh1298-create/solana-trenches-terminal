import { forwardRef } from "react";
import type { Position, TokenCheck } from "@/lib/types";
import { short, signedUsd, usd } from "@/lib/format";

const DOT = { ok: "bg-emerald-400", warn: "bg-amber-400", bad: "bg-rose-500", unknown: "bg-white/30" } as const;

export const ShareCard = forwardRef<HTMLDivElement, {
  wallet: string; position: Position; check: TokenCheck | undefined; sample: boolean;
}>(function ShareCard({ wallet, position: p, check, sample }, ref) {
  const pnlRows: [string, number | null][] = [
    ["Unrealized", p.pnl.unrealizedUsd],
    ["Realized", p.pnl.realizedUsd],
  ];
  return (
    <div ref={ref} className="w-full max-w-xl rounded-2xl border border-white/10 bg-gradient-to-br from-zinc-900 to-zinc-950 p-6 text-white">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs uppercase tracking-widest text-emerald-400">Ape Check</p>
          <h2 className="text-3xl font-bold">{p.symbol}</h2>
          <p className="text-sm text-white/50">{p.name} · wallet {short(wallet)}</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-white/50">Position value</p>
          <p className="font-mono text-xl">{usd(p.valueUsd)}</p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3">
        {pnlRows.map(([label, v]) => (
          <div key={label} className="rounded-xl bg-white/5 p-3">
            <p className="text-xs text-white/50">{label} PnL</p>
            <p className={`font-mono text-lg ${v == null ? "text-white/40" : v >= 0 ? "text-emerald-400" : "text-rose-400"}`}>{signedUsd(v)}</p>
          </div>
        ))}
        <div className="rounded-xl bg-white/5 p-3">
          <p className="text-xs text-white/50">Avg entry</p>
          <p className="font-mono text-lg">{usd(p.pnl.avgEntryUsd)}</p>
        </div>
      </div>

      <div className="mt-5">
        <p className="mb-2 text-xs uppercase tracking-widest text-white/40">Token signals</p>
        {check ? (
          <ul className="space-y-1.5">
            {check.signals.map((s) => (
              <li key={s.id} className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${DOT[s.level]}`} />
                  {s.label}
                </span>
                <span className="font-mono text-white/80">{s.value}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-white/40">No signal data loaded.</p>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-white/10 pt-3 text-[11px] text-white/40">
        <span>Data: CoinGecko API · Solana{sample ? " · SAMPLE DATA" : ""}</span>
      </div>
    </div>
  );
});
