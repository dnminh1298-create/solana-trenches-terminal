"use client";

import type { FollowResponse } from "@/lib/follow-types";
import type { ValueMode } from "@/lib/terminal-types";
import { money, price, short } from "@/lib/format";

import { Empty, Panel } from "./Panel";

const utc = (t: number) => new Date(t * 1000).toISOString().slice(11, 19);

/** Live trades of the wallets the user follows. Wallets are followed from the Investigate and Replay popups. */
export function WalletFeedPanel({ following, follow, error, loading, fresh, mode, onModeChange, onManage, onPickToken }: {
  following: string[]; follow: FollowResponse | null; error: string | null; loading: boolean; fresh: Set<string>;
  mode: ValueMode; onModeChange: (m: ValueMode) => void; onManage: () => void; onPickToken: (tokenAddress: string) => void;
}) {
  return (
    <Panel title="Wallet Feed" right={
        <button onClick={onManage} className="uppercase text-amber-300/80 hover:text-amber-200" title="Manage followed wallets">
          {following.length} followed{loading ? " …" : ""} ▾
        </button>
      }>
      <div className="text-[11px]">
        {following.length === 0 ? (
          <Empty>No wallets followed. Open the followed list above to add one.</Empty>
        ) : (
          <>
            {error && <p className="p-2 text-rose-400">{error}</p>}
            {follow && Object.entries(follow.errors).map(([w, e]) => (
              <p key={w} className="px-2 pt-1 text-rose-400">{short(w)}: {e}</p>
            ))}
            {!follow && !error && <Empty>Loading trades…</Empty>}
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
                  {follow.trades.slice(0, 100).map((t) => (
                    <tr
                      key={t.id}
                      onClick={() => onPickToken(t.token)}
                      title="Click for the chart and risk scan"
                      className={`cursor-pointer border-t border-white/5 transition-colors duration-1000 hover:bg-emerald-500/10 ${fresh.has(t.id) ? "bg-emerald-400/10 shadow-[inset_2px_0_0_#34d399]" : ""}`}
                    >
                      <td className="px-2 py-1.5 tabular-nums text-zinc-500">{utc(t.t)}</td>
                      <td className="max-w-24 truncate py-1.5 text-zinc-400" title={t.wallet}>{short(t.wallet)}</td>
                      <td className={`py-1.5 font-bold uppercase ${t.kind === "buy" ? "text-emerald-400" : "text-rose-400"}`}>{t.kind}</td>
                      <td className="max-w-24 truncate py-1.5 text-zinc-100">{t.symbol}</td>
                      <td className="py-1.5 text-right tabular-nums text-zinc-300">{money(t.usd)}</td>
                      <td
                        className={`px-2 py-1.5 text-right tabular-nums ${mode === "mcap" && t.mcap == null ? "text-zinc-600" : "text-zinc-300"}`}
                        title={mode === "mcap" && t.mcap == null ? "Market cap not available, showing price" : undefined}
                      >
                        {mode === "mcap" && t.mcap != null ? money(t.mcap) : price(t.price)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}
      </div>
    </Panel>
  );
}
