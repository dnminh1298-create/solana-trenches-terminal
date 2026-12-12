import type { Position } from "@/lib/types";
import { signedUsd, usd } from "@/lib/format";

export function Holdings({ positions, selected, onSelect }: {
  positions: Position[]; selected: string | null; onSelect: (address: string) => void;
}) {
  return (
    <ul className="space-y-2">
      {positions.map((p) => {
        const u = p.pnl.unrealizedUsd;
        const active = p.address === selected;
        return (
          <li key={p.address}>
            <button
              onClick={() => onSelect(p.address)}
              className={`w-full rounded-xl border px-4 py-3 text-left transition ${
                active ? "border-emerald-400/60 bg-emerald-400/10" : "border-white/10 bg-white/5 hover:border-white/25"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold">{p.symbol}</span>
                <span className="font-mono text-sm">{usd(p.valueUsd)}</span>
              </div>
              <div className="mt-0.5 flex items-center justify-between text-xs text-white/50">
                <span>{p.name}</span>
                <span className={u == null ? "" : u >= 0 ? "text-emerald-400" : "text-rose-400"}>{signedUsd(u)}</span>
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
