import type { Narrative, PoolRow, ValueMode } from "@/lib/terminal-types";
import { age, money, pct, pctColor, price } from "@/lib/format";
import { Empty, Panel } from "./Panel";

export function PoolTable({ pools, onPick, showAge = false, mode, onModeChange, compact = false }: {
  pools: PoolRow[]; onPick: (pool: PoolRow) => void; showAge?: boolean; mode: ValueMode; onModeChange: (m: ValueMode) => void; compact?: boolean; // compact hides LIQ and 6H for narrow columns
}) {
  return (
    <table className="w-full text-left text-[11px]">
      <thead className="sticky top-0 bg-zinc-950 text-zinc-500">
        <tr>
          <th className="px-2 py-1 font-normal">POOL</th>
          <th className="py-1 text-right font-normal">
            <button
              onClick={() => onModeChange(mode === "price" ? "mcap" : "price")}
              title={mode === "price" ? "Click to show market cap" : "Click to show price. Market cap falls back to FDV (dimmed) when CoinGecko has no market cap."}
              className="uppercase text-emerald-400/80 hover:text-emerald-300"
            >
              {mode === "price" ? "PRICE" : "MCAP"} ⇄
            </button>
          </th>
          <th className={`py-1 text-right font-normal ${compact ? "hidden" : ""}`}>LIQ</th>
          <th className="py-1 text-right font-normal">VOL 24H</th>
          <th className="py-1 text-right font-normal">1H</th>
          <th className={`py-1 text-right font-normal ${compact ? "hidden" : ""}`}>6H</th>
          <th className="py-1 text-right font-normal">{showAge ? "AGE" : "24H"}</th>
          <th className="px-2 py-1 text-right font-normal max-2xl:hidden">B/S 1H</th>
        </tr>
      </thead>
      <tbody>
        {pools.map((p) => (
          <tr
            key={p.address}
            onClick={() => p.tokenAddress && onPick(p)}
            title="Click for the chart and risk scan"
            className="cursor-pointer border-t border-white/5 hover:bg-emerald-500/10"
          >
            <td className="max-w-40 truncate px-2 py-1.5 text-zinc-100">{p.name}</td>
            {mode === "price" ? (
              <td className="py-1.5 text-right tabular-nums text-zinc-300">{price(p.priceUsd)}</td>
            ) : (
              <td className={`py-1.5 text-right tabular-nums ${p.mcapUsd != null ? "text-zinc-300" : "text-zinc-500"}`} title={p.mcapUsd != null ? "Market cap" : "FDV (market cap not available)"}>
                {money(p.mcapUsd ?? (p.fdvUsd > 0 ? p.fdvUsd : null))}
              </td>
            )}
            <td className={`py-1.5 text-right tabular-nums text-zinc-300 ${compact ? "hidden" : ""}`}>{money(p.reserveUsd)}</td>
            <td className="py-1.5 text-right tabular-nums text-zinc-300">{money(p.vol.h24)}</td>
            <td className={`py-1.5 text-right tabular-nums ${pctColor(p.chg.h1)}`}>{pct(p.chg.h1)}</td>
            <td className={`py-1.5 text-right tabular-nums ${pctColor(p.chg.h6)} ${compact ? "hidden" : ""}`}>{pct(p.chg.h6)}</td>
            {showAge ? (
              <td className="py-1.5 text-right tabular-nums text-zinc-400">{age(p.createdAt)}</td>
            ) : (
              <td className={`py-1.5 text-right tabular-nums ${pctColor(p.chg.h24)}`}>{pct(p.chg.h24)}</td>
            )}
            <td className="px-2 py-1.5 text-right tabular-nums text-zinc-400 max-2xl:hidden">
              {p.buys.h1}/{p.sells.h1}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function PoolsPanel({ narrative, onPick, mode, onModeChange }: { narrative: Narrative | null; onPick: (pool: PoolRow) => void; mode: ValueMode; onModeChange: (m: ValueMode) => void }) {
  return (
    <Panel title={narrative ? `Pools · ${narrative.name}` : "Pools"} right={narrative ? `${narrative.label} · score ${narrative.score}` : ""}>
      {!narrative ? (
        <Empty>Select a narrative in the radar to see its most active Solana pools.</Empty>
      ) : (
        <>
          <div className="grid grid-cols-4 gap-px border-b border-white/10 bg-white/5 text-[10px]">
            {[
              ["VOL 1H", money(narrative.volH1)],
              ["VOL 6H", money(narrative.volH6)],
              ["VOL 24H", money(narrative.volH24)],
              ["LIQUIDITY", money(narrative.liquidity)],
            ].map(([k, v]) => (
              <div key={k} className="bg-black/70 px-2 py-1">
                <div className="text-zinc-500">{k}</div>
                <div className="tabular-nums text-zinc-100">{v}</div>
              </div>
            ))}
          </div>
          <PoolTable pools={narrative.top} onPick={onPick} mode={mode} onModeChange={onModeChange} />
        </>
      )}
    </Panel>
  );
}
