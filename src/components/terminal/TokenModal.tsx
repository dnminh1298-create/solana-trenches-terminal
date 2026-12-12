"use client";

import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import type { Logger } from "@/lib/api";
import { ShareCard } from "@/components/ShareCard";
import type { TokenCheck } from "@/lib/types";
import type { ChartResponse, ChartTf, ModalTarget, ScanResult } from "@/lib/terminal-types";
import { age, ageHours, money, pct, pctColor, price, short } from "@/lib/format";
import { CandleChart } from "./CandleChart";
import { ScanBody } from "./ScanBody";
import { CopyButton } from "./CopyButton";

const TFS: { id: ChartTf; label: string }[] = [
  { id: "5m", label: "5M" },
  { id: "1h", label: "1H" },
  { id: "4h", label: "4H" },
  { id: "1d", label: "1D" },
];

function PnlTab({ target, scan }: { target: ModalTarget; scan: ScanResult | null }) {
  const position = target.position;
  if (!position || !target.wallet) return null;

  const check: TokenCheck | undefined = scan
    ? { address: scan.address, signals: scan.signals, topHoldersPct: null, holderCount: null, liquidityUsd: scan.liquidityUsd }
    : undefined;

  return (
    <div className="space-y-3 text-xs">
      <ShareCard wallet={target.wallet} position={position} check={check} sample={false} />
    </div>
  );
}

/** Popup for one token: pool chart on the left, Ape Check card and (for wallet positions) PnL card on the right. */
export function TokenModal({ target, scan, scanLoading, scanError, onClose, log }: {
  target: ModalTarget; scan: ScanResult | null; scanLoading: boolean; scanError: string | null; onClose: () => void; log: Logger;
}) {
  const scanForToken = scan && scan.address === target.tokenAddress ? scan : null;
  const hasPnl = !!target.position;
  const [tab, setTab] = useState<"ape" | "pnl">(hasPnl ? "pnl" : "ape");
  const [tf, setTf] = useState<ChartTf>("1h");
  const [chart, setChart] = useState<ChartResponse | null>(null);
  const [chartError, setChartError] = useState<string | null>(null);
  const [chartLoading, setChartLoading] = useState(false);

  // The pool to chart: the row that was clicked, else the token's main pool from the scan.
  const poolAddress = target.pool?.address ?? scanForToken?.topPool?.address ?? null;
  const poolName = target.pool?.name ?? scanForToken?.topPool?.name ?? null;

  useEffect(() => {
    if (!poolAddress) return;
    let alive = true;
    const t = setTimeout(() => {
      setChartLoading(true);
      api<ChartResponse>(`/api/chart/${poolAddress}?tf=${tf}`, log)
        .then((c) => {
          if (!alive) return;
          setChart(c);
          setChartError(null);
        })
        .catch((e) => alive && setChartError(e instanceof Error ? e.message : "Chart failed"))
        .finally(() => alive && setChartLoading(false));
    }, 0);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [poolAddress, tf, log]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const p = target.pool;
  const title = scanForToken ? `${scanForToken.symbol}` : (p?.name ?? target.position?.symbol ?? short(target.tokenAddress));
  const priceUsd = p?.priceUsd ?? scanForToken?.priceUsd ?? target.position?.priceUsd ?? null;
  const stats = useMemo(
    () => [
      ["LIQUIDITY", money(p?.reserveUsd ?? scanForToken?.liquidityUsd)],
      ["VOL 24H", money(p?.vol.h24 ?? scanForToken?.vol24)],
      ["FDV", money(p?.fdvUsd ?? scanForToken?.fdvUsd)],
      ["POOL AGE", p ? age(p.createdAt) : ageHours(scanForToken?.topPool?.ageHours ?? null)],
    ],
    [p, scanForToken],
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm" onClick={onClose}>
      <div
        className="flex max-h-full w-full max-w-6xl flex-col border border-emerald-500/40 bg-zinc-950 font-mono shadow-2xl shadow-emerald-500/10"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={`${title} chart and risk check`}
      >
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-emerald-500/30 bg-emerald-500/5 px-3 py-1.5 text-[11px]">
          <span className="truncate uppercase tracking-widest text-emerald-400">
            ▌{title}
            {poolName && <span className="ml-2 normal-case tracking-normal text-zinc-500">{poolName} · {short(target.tokenAddress)}</span>}
            <span className="ml-1.5 inline-block align-middle normal-case tracking-normal"><CopyButton value={target.tokenAddress} label="Copy contract address" /></span>
          </span>
          <button onClick={onClose} className="shrink-0 text-zinc-400 hover:text-emerald-300">
            close [esc]
          </button>
        </header>

        <div className="grid min-h-0 flex-1 gap-px overflow-auto bg-emerald-500/10 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <section className="bg-zinc-950 p-3">
            <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
              <div>
                <div className="text-2xl font-bold tabular-nums text-zinc-100">{price(priceUsd)}</div>
                {p && (
                  <div className="text-[11px] tabular-nums text-zinc-500">
                    <span className={pctColor(p.chg.h1)}>1H {pct(p.chg.h1)}</span> · <span className={pctColor(p.chg.h6)}>6H {pct(p.chg.h6)}</span> ·{" "}
                    <span className={pctColor(p.chg.h24)}>24H {pct(p.chg.h24)}</span>
                  </div>
                )}
              </div>
              <div className="flex gap-px text-[11px]">
                {TFS.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setTf(t.id)}
                    className={`px-3 py-1 ${tf === t.id ? "bg-emerald-500/20 text-emerald-300" : "bg-white/5 text-zinc-500 hover:text-zinc-300"}`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className={chartLoading ? "opacity-50" : ""}>
              {!poolAddress && !scanError && (
                <p className="p-3 text-xs text-zinc-500">{scanLoading ? "Finding the token's main pool…" : "No pool found for this token, so there is no chart."}</p>
              )}
              {chartError && <p className="p-3 text-xs text-rose-400">{chartError}</p>}
              {poolAddress && !chart && !chartError && <p className="p-3 text-xs text-zinc-500">Loading candles from CoinGecko…</p>}
              {poolAddress && chart && !chartError && <CandleChart candles={chart.candles} />}
            </div>

            <div className="mt-2 grid grid-cols-2 gap-px bg-white/5 text-[10px] sm:grid-cols-4">
              {stats.map(([k, v]) => (
                <div key={k} className="bg-zinc-950 px-2 py-1">
                  <div className="text-zinc-500">{k}</div>
                  <div className="tabular-nums text-zinc-100">{v}</div>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-zinc-950 p-3">
            {hasPnl && (
              <div className="mb-3 flex gap-px text-[11px] uppercase tracking-widest">
                {([["pnl", "PnL card"], ["ape", "Ape Check"]] as const).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => setTab(id)}
                    className={`flex-1 px-3 py-1.5 ${tab === id ? "bg-emerald-500/20 text-emerald-300" : "bg-white/5 text-zinc-500 hover:text-zinc-300"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            {tab === "pnl" && hasPnl ? (
              <PnlTab target={target} scan={scanForToken} />
            ) : (
              <>
                {scanError && <p className="text-xs text-rose-400">{scanError}</p>}
                {!scanForToken && !scanError && (
                  <div className="space-y-2" aria-label="Scanning token">
                    <p className="text-xs text-zinc-500">Checking token…</p>
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="h-16 animate-pulse border border-white/10 bg-white/[0.04]" />
                    ))}
                  </div>
                )}
                {scanForToken && <ScanBody result={scanForToken} loading={scanLoading} />}
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
