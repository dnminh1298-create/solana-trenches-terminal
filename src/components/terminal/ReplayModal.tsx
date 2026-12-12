"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, type LogKind } from "@/lib/api";
import { duration, money, price, short, signedUsd } from "@/lib/format";
import { replayState, type ReplayToken, type WalletReplay } from "@/lib/replay-types";
import type { Candle, ChartResponse } from "@/lib/terminal-types";
import { CandleChart, type TradeMarker } from "./CandleChart";
import { CopyButton } from "./CopyButton";

const SPEEDS = [1, 2, 4] as const;
const utc = (t: number) => new Date(t * 1000).toISOString().slice(5, 16).replace("T", " ");
const amount = (x: number) =>
  Math.abs(x) >= 1e9 ? `${(x / 1e9).toFixed(2)}B` : Math.abs(x) >= 1e6 ? `${(x / 1e6).toFixed(2)}M` : Math.abs(x) >= 1e3 ? `${(x / 1e3).toFixed(1)}K` : x.toFixed(x < 1 ? 4 : 2);
const tone = (x: number) => (x >= 0 ? "text-emerald-400" : "text-rose-400");

function TokenReplay({ token, log }: { token: ReplayToken; log: (m: string, k?: LogKind) => void }) {
  const n = token.trades.length;
  const [idx, setIdx] = useState(n - 1); // starts on the full picture; Play restarts from the first trade
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const idxRef = useRef(idx);
  const [candles, setCandles] = useState<Candle[] | null>(null);
  const [chartError, setChartError] = useState<string | null>(token.pool ? null : "No pool address for this token.");

  useEffect(() => {
    if (!token.pool) return;
    let live = true;
    api<ChartResponse>(`/api/chart/${token.pool}?tf=15m`, log)
      .then((r) => live && setCandles(r.candles))
      .catch((e) => live && setChartError(e instanceof Error ? e.message : "Chart unavailable"));
    return () => {
      live = false;
    };
  }, [token.pool, log]);

  const go = useCallback((i: number) => {
    idxRef.current = i;
    setIdx(i);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      if (idxRef.current >= n - 1) return setPlaying(false);
      go(idxRef.current + 1);
    }, 900 / speed);
    return () => clearInterval(id);
  }, [playing, speed, n, go]);

  // zoom the chart to the period the wallet traded in, with a margin
  const view = useMemo(() => {
    if (!candles) return null;
    const from = token.trades[0].t - 4 * 3600;
    const to = token.trades[n - 1].t + 4 * 3600;
    const cut = candles.filter((c) => c.t >= from && c.t <= to);
    const pick = cut.length >= 20 ? cut : candles;
    const k = token.supply;
    return k ? pick.map((c) => ({ ...c, o: c.o * k, h: c.h * k, l: c.l * k, c: c.c * k })) : pick;
  }, [candles, token.trades, token.supply, n]);
  // Trades are shown as market cap (price x supply) when the supply is known, otherwise as price.
  const k = token.supply;
  const val = (px: number) => (k ? money(px * k) : price(px));

  const cur = token.trades[idx];
  const st = replayState(token.trades, idx);
  const fin = replayState(token.trades, n - 1);
  const prev = idx > 0 ? token.trades[idx - 1] : null;
  const markers: TradeMarker[] = token.trades.slice(0, idx + 1).map((t, i) => ({ t: t.t, kind: t.kind, price: k ? t.price * k : t.price, usd: t.usd, active: i === idx }));

  return (
    <div className="min-w-0 space-y-3">
      <div className="grid grid-cols-2 gap-px bg-white/10 text-[11px] sm:grid-cols-4">
        {[
          ["TRADES", String(n), "text-zinc-100"],
          ["BOUGHT", money(token.buyUsd), "text-zinc-100"],
          ["SOLD", money(token.sellUsd), "text-zinc-100"],
          ["REALIZED (FIFO)", signedUsd(Math.round(fin.realized)), tone(fin.realized)],
        ].map(([k, v, c]) => (
          <div key={k} className="bg-black px-2 py-1.5">
            <div className="text-[10px] text-zinc-500">{k}</div>
            <div className={`tabular-nums text-xs ${c}`}>{v}</div>
          </div>
        ))}
      </div>

      <div className="border border-white/10 bg-black/60 pt-2">
        {view ? (
          <CandleChart candles={view} markers={markers} upTo={cur.t} fmt={k ? money : price} />
        ) : chartError ? (
          <p className="p-4 text-xs text-zinc-500">Chart unavailable ({chartError}). The trade timeline below still works.</p>
        ) : (
          <div className="m-3 h-56 animate-pulse bg-white/[0.04]" aria-busy />
        )}
        <div className="flex items-center gap-3 border-t border-white/10 px-3 py-1 text-[10px] text-zinc-500">
          <span><span className="text-emerald-400">▲</span> buy</span>
          <span><span className="text-rose-400">▼</span> sell</span>
          <span title={k ? "Market cap = price at the time × today's supply" : undefined}>×N = trades in one candle · 15m · {k ? "market cap" : "price"}</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        <button
          onClick={() => {
            if (!playing && idx >= n - 1) go(0);
            setPlaying((p) => !p);
          }}
          className="w-20 border border-emerald-500/50 bg-emerald-500/15 py-1 font-bold uppercase tracking-widest text-emerald-300 hover:bg-emerald-500/25"
        >
          {playing ? "Pause" : idx >= n - 1 ? "Replay" : "Play"}
        </button>
        <button onClick={() => go(Math.max(0, idx - 1))} disabled={idx === 0} className="border border-white/15 px-2 py-1 text-zinc-300 hover:border-emerald-400/50 disabled:opacity-30" aria-label="Previous trade">‹</button>
        <input
          type="range"
          min={0}
          max={n - 1}
          value={idx}
          onChange={(e) => {
            setPlaying(false);
            go(Number(e.target.value));
          }}
          className="min-w-24 flex-1 accent-emerald-400"
          aria-label="Replay position"
        />
        <button onClick={() => go(Math.min(n - 1, idx + 1))} disabled={idx >= n - 1} className="border border-white/15 px-2 py-1 text-zinc-300 hover:border-emerald-400/50 disabled:opacity-30" aria-label="Next trade">›</button>
        <span className="tabular-nums text-zinc-500">{idx + 1}/{n}</span>
        <button onClick={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length])} className="border border-white/15 px-2 py-1 text-zinc-300 hover:border-emerald-400/50">{speed}x</button>
      </div>

      <div className={`border p-3 text-xs ${cur.kind === "buy" ? "border-emerald-500/40 bg-emerald-500/5" : "border-rose-500/40 bg-rose-500/5"}`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="font-bold">
            <span className={cur.kind === "buy" ? "text-emerald-400" : "text-rose-400"}>{cur.kind.toUpperCase()}</span>{" "}
            {money(cur.usd)} <span className="font-normal text-zinc-400">· {amount(cur.amt)} {token.symbol} @ {val(cur.price)}</span>
          </span>
          <span className="text-zinc-500">{utc(cur.t)} UTC · {cur.dex}</span>
        </div>
        <ul className="mt-2 space-y-1 text-[11px] leading-snug text-zinc-300">
          {prev && <li>› {duration(cur.t - prev.t)} since previous trade</li>}
          {cur.kind === "sell" && !st.unmatchedSell && st.lastHoldSec != null && <li>› Held {duration(st.lastHoldSec)}</li>}
          {cur.kind === "sell" && st.unmatchedSell && <li>› Bought before the window, excluded from PnL</li>}
          <li>› Position {st.position > 1e-9 ? `${amount(st.position)} ${token.symbol}${cur.kind === "buy" ? " · cost " + money(st.costBasis) : ""}` : "closed"}</li>
          <li>
            › Realized <span className={tone(st.realized)}>{signedUsd(Math.round(st.realized * 100) / 100)}</span>
            {st.invested > 0 && <span className="text-zinc-500"> · invested {money(st.invested)}</span>}
          </li>
        </ul>
      </div>

      <div>
        <div className="mb-1 text-[10px] uppercase tracking-widest text-zinc-500">Trades</div>
        <ul className="max-h-40 divide-y divide-white/5 overflow-auto border border-white/10 text-[11px]">
          {token.trades.map((t, i) => (
            <li key={`${t.tx}-${i}`}>
              <button
                onClick={() => {
                  setPlaying(false);
                  go(i);
                }}
                className={`grid w-full grid-cols-[6.5rem_2.5rem_1fr_auto] items-center gap-2 px-2 py-1 text-left tabular-nums hover:bg-white/[0.05] ${i === idx ? "bg-white/[0.08]" : ""} ${i > idx ? "opacity-40" : ""}`}
              >
                <span className="text-zinc-500">{utc(t.t)}</span>
                <span className={t.kind === "buy" ? "text-emerald-400" : "text-rose-400"}>{t.kind}</span>
                <span className="truncate text-zinc-300">{money(t.usd)} @ {val(t.price)}</span>
                <span className="text-zinc-600">{t.dex}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function ReplayModal({ wallet, onClose, onInvestigate, followed, onToggleFollow, log }: { wallet: string; onClose: () => void; onInvestigate: (wallet: string) => void; followed: boolean; onToggleFollow: () => void; log: (m: string, k?: LogKind) => void }) {
  const [data, setData] = useState<WalletReplay | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sel, setSel] = useState(0);

  useEffect(() => {
    let live = true;
    api<WalletReplay>(`/api/replay/${wallet}`, log)
      .then((r) => live && setData(r))
      .catch((e) => live && setError(e instanceof Error ? e.message : "Replay failed"));
    return () => {
      live = false;
    };
  }, [wallet, log]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const token = data?.tokens[sel] ?? null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 backdrop-blur-sm" onClick={onClose}>
      <div
        className="flex max-h-full w-full max-w-6xl flex-col border border-emerald-500/40 bg-black font-mono text-zinc-200 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Wallet replay"
      >
        <header className="flex items-center justify-between gap-2 border-b border-emerald-500/25 bg-emerald-500/5 px-3 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-bold tracking-widest text-emerald-400">WALLET REPLAY</span>
            <span className="text-zinc-400" title={wallet}>{short(wallet)}</span>
            <CopyButton value={wallet} />
            <button
              onClick={onToggleFollow}
              title={followed ? "Unfollow this wallet" : "Follow: new trades appear in Live Feed › wallets"}
              className={`flex h-[22px] items-center border px-2 text-[10px] uppercase tracking-widest ${followed ? "border-amber-400/60 text-amber-300" : "border-white/15 text-zinc-400 hover:border-amber-400/50 hover:text-amber-300"}`}
            >
              {followed ? "★ Following" : "☆ Follow"}
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onInvestigate(wallet)}
              className="flex h-[22px] items-center border border-amber-400/40 bg-amber-400/10 px-3 text-[11px] font-bold uppercase tracking-widest text-amber-300 hover:bg-amber-400/20"
              title="How does this wallet trade? Style, holding time, consistency, bot check."
            >
              Investigate
            </button>
            <button onClick={onClose} className="px-2 text-zinc-400 hover:text-white" aria-label="Close">✕</button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-auto p-3">
          {!data && !error && (
            <div className="space-y-2" aria-busy>
              <p className="text-xs text-zinc-400">Loading trades…</p>
              {[0, 1, 2].map((i) => <div key={i} className="h-12 animate-pulse border border-white/10 bg-white/[0.04]" />)}
            </div>
          )}
          {error && <p className="text-xs text-rose-400">{error}</p>}
          {data && data.tokens.length === 0 && <p className="text-xs text-zinc-400">No token trades in the last 7 days.</p>}

          {data && token && (
            <div className="grid gap-3 lg:grid-cols-[13rem_minmax(0,1fr)]">
              <div>
                <div className="mb-1 text-[10px] uppercase tracking-widest text-zinc-500">Tokens</div>
                <ul className="max-h-[28rem] space-y-1 overflow-auto pr-1">
                  {data.tokens.map((t, i) => {
                    const r = replayState(t.trades, t.trades.length - 1).realized;
                    return (
                      <li key={t.address}>
                        <button
                          onClick={() => setSel(i)}
                          className={`flex w-full items-center justify-between gap-2 border px-2 py-1.5 text-left text-[11px] ${i === sel ? "border-emerald-400/60 bg-emerald-500/10" : "border-white/10 bg-white/[0.03] hover:border-emerald-400/40"}`}
                        >
                          <span className="min-w-0">
                            <span className="block truncate font-bold text-zinc-100">{t.symbol}</span>
                            <span className="block text-[10px] text-zinc-500">{t.trades.length} trades · {money(t.buyUsd + t.sellUsd)}</span>
                          </span>
                          <span className={`shrink-0 tabular-nums ${tone(r)}`}>{signedUsd(Math.round(r))}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {data.hiddenTokens > 0 && <p className="mt-1 text-[10px] text-zinc-600">+{data.hiddenTokens} smaller tokens not listed.</p>}
              </div>

              <TokenReplay key={token.address} token={token} log={log} />
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
