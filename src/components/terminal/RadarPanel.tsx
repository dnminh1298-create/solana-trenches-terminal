import type { Narrative, NarrativeLabel, RadarResponse } from "@/lib/terminal-types";
import { money, pct, pctColor } from "@/lib/format";
import { Bar, Empty, Panel } from "./Panel";

const LABEL: Record<NarrativeLabel, string> = {
  HOT: "text-orange-400",
  RISING: "text-emerald-400",
  NEUTRAL: "text-zinc-400",
  COOLING: "text-sky-400",
};
const BAR: Record<NarrativeLabel, string> = {
  HOT: "bg-orange-400",
  RISING: "bg-emerald-400",
  NEUTRAL: "bg-zinc-500",
  COOLING: "bg-sky-500",
};

export function RadarPanel({ data, error, loading, selected, onSelect }: {
  data: RadarResponse | null; error: string | null; loading: boolean;
  selected: string | null; onSelect: (n: Narrative) => void;
}) {
  return (
    <Panel title="Narrative Radar · Solana" right={loading ? "scanning…" : data ? `${data.narratives.length} narratives` : ""}>
      {error && <p className="p-3 text-xs text-rose-400">{error}</p>}
      {!data && !error && <Empty>Scanning categories and pools…</Empty>}
      {data && (
        <>
          <table className="w-full text-left text-[11px]">
            <thead className="sticky top-0 bg-zinc-950 text-zinc-500">
              <tr>
                <th className="px-2 py-1 font-normal">#</th>
                <th className="py-1 font-normal">NARRATIVE</th>
                <th className="py-1 font-normal">SCORE</th>
                <th className="py-1 text-right font-normal">VOL 24H</th>
                <th className="py-1 text-right font-normal">ACCEL</th>
                <th className="py-1 text-right font-normal">PX 6H</th>
                <th className="px-2 py-1 text-right font-normal max-2xl:hidden">BUY%</th>
              </tr>
            </thead>
            <tbody>
              {data.narratives.map((n, i) => (
                <tr
                  key={n.id}
                  onClick={() => onSelect(n)}
                  className={`cursor-pointer border-t border-white/5 hover:bg-emerald-500/10 ${selected === n.id ? "bg-emerald-500/15" : ""}`}
                >
                  <td className="px-2 py-1.5 text-zinc-500">{i + 1}</td>
                  <td className="py-1.5">
                    <div className="truncate text-zinc-100" title={n.name}>{n.name}</div>
                    <div className={`text-[10px] ${LABEL[n.label]}`}>{n.label}</div>
                  </td>
                  <td className="w-20 py-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className="w-6 text-right tabular-nums text-zinc-200">{n.score}</span>
                      <Bar value={n.score} className={BAR[n.label]} />
                    </div>
                  </td>
                  <td className="py-1.5 text-right tabular-nums text-zinc-300">{money(n.volH24)}</td>
                  <td className={`py-1.5 text-right tabular-nums ${n.accel >= 1.5 ? "text-emerald-400" : n.accel < 0.7 ? "text-sky-400" : "text-zinc-300"}`}>
                    {n.accel.toFixed(2)}x
                  </td>
                  <td className={`py-1.5 text-right tabular-nums ${pctColor(n.priceH6)}`}>{pct(n.priceH6)}</td>
                  <td className="px-2 py-1.5 text-right tabular-nums text-zinc-300 max-2xl:hidden">{n.buyPct.toFixed(0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </Panel>
  );
}
