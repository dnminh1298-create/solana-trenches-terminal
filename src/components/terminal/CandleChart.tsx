"use client";

import { useState } from "react";
import type { Candle } from "@/lib/terminal-types";
import { money, price } from "@/lib/format";

const W = 760;
const H = 300;
const PAD = { l: 8, r: 64, t: 8, b: 20 };
const VOL_H = 56; // height of the volume strip at the bottom of the plot

const fmtTime = (t: number, span: number) => {
  const d = new Date(t * 1000);
  const hm = d.toISOString().slice(11, 16);
  const md = d.toISOString().slice(5, 10);
  return span <= 86_400 * 2 ? hm : md;
};

export type TradeMarker = { t: number; kind: "buy" | "sell"; price: number; usd?: number; active?: boolean };

/**
 * Candlestick + volume chart drawn as plain SVG. Data: CoinGecko pool OHLCV.
 * Optional: trade markers (Wallet Replay) and upTo, a unix time after which candles are dimmed.
 */
export function CandleChart({ candles, markers, upTo, fmt = price }: { candles: Candle[]; markers?: TradeMarker[]; upTo?: number; fmt?: (n: number) => string }) {
  const [hover, setHover] = useState<number | null>(null);
  if (candles.length < 2) {
    return <p className="p-4 text-xs text-zinc-500">Not enough candles yet for this timeframe (new pool or low activity).</p>;
  }

  const lo = Math.min(...candles.map((c) => c.l));
  const hi = Math.max(...candles.map((c) => c.h));
  const vmax = Math.max(...candles.map((c) => c.v), 1);
  const plotW = W - PAD.l - PAD.r;
  const plotH = H - PAD.t - PAD.b - VOL_H;
  const step = plotW / candles.length;
  const cw = Math.max(1, step * 0.65);
  const y = (p: number) => PAD.t + (hi === lo ? plotH / 2 : ((hi - p) / (hi - lo)) * plotH);
  const x = (i: number) => PAD.l + step * i + step / 2;
  const span = candles[candles.length - 1].t - candles[0].t;
  const shown = candles[hover ?? candles.length - 1];
  const up = shown.c >= shown.o;

  const gridPrices = [0, 1, 2, 3].map((k) => hi - ((hi - lo) * k) / 3);
  const timeTicks = [0, Math.floor(candles.length / 2), candles.length - 1];

  return (
    <div className="text-[11px]">
      <div className="flex flex-wrap gap-x-4 gap-y-0.5 px-3 pb-1 tabular-nums text-zinc-400">
        <span className="text-zinc-500">{new Date(shown.t * 1000).toISOString().slice(0, 16).replace("T", " ")} UTC</span>
        <span>O <span className="text-zinc-200">{fmt(shown.o)}</span></span>
        <span>H <span className="text-zinc-200">{fmt(shown.h)}</span></span>
        <span>L <span className="text-zinc-200">{fmt(shown.l)}</span></span>
        <span>C <span className={up ? "text-emerald-400" : "text-rose-400"}>{fmt(shown.c)}</span></span>
        <span>VOL <span className="text-zinc-200">{money(shown.v)}</span></span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * W;
          setHover(Math.min(candles.length - 1, Math.max(0, Math.floor((px - PAD.l) / step))));
        }}
      >
        {gridPrices.map((p) => (
          <g key={p}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(p)} y2={y(p)} stroke="rgba(255,255,255,0.06)" />
            <text x={W - PAD.r + 4} y={y(p) + 3} fill="#71717a" fontSize="9">{fmt(p)}</text>
          </g>
        ))}
        {candles.map((c, i) => {
          const color = c.c >= c.o ? "#34d399" : "#f43f5e";
          const top = y(Math.max(c.o, c.c));
          const bodyH = Math.max(1, Math.abs(y(c.o) - y(c.c)));
          const vh = (c.v / vmax) * (VOL_H - 6);
          return (
            <g key={c.t} opacity={upTo != null && c.t > upTo ? 0.18 : 1}>
              <line x1={x(i)} x2={x(i)} y1={y(c.h)} y2={y(c.l)} stroke={color} strokeWidth="1" />
              <rect x={x(i) - cw / 2} y={top} width={cw} height={bodyH} fill={color} />
              <rect x={x(i) - cw / 2} y={H - PAD.b - vh} width={cw} height={vh} fill={color} opacity="0.35" />
            </g>
          );
        })}
        {(() => {
          // Buys sit under the candle, sells above it. Trades of the same kind in one candle are merged into one marker with a count.
          const groups = new Map<string, { idx: number; kind: "buy" | "sell"; n: number; active?: TradeMarker }>();
          for (const m of markers ?? []) {
            let idx = 0;
            for (let i = 0; i < candles.length && candles[i].t <= m.t; i++) idx = i;
            const key = idx + m.kind;
            const g = groups.get(key) ?? { idx, kind: m.kind, n: 0 };
            g.n++;
            if (m.active) g.active = m;
            groups.set(key, g);
          }
          const els = [...groups.values()].map((g) => {
            const c = candles[g.idx];
            const px = x(g.idx);
            const buy = g.kind === "buy";
            const r = g.active ? 7 : 5;
            const gap = 6;
            const py = buy ? Math.min(PAD.t + plotH - r, y(c.l) + gap + r) : Math.max(PAD.t + r, y(c.h) - gap - r);
            const color = buy ? "#34d399" : "#f43f5e";
            const pts = buy ? `${px},${py - r} ${px - r},${py + r} ${px + r},${py + r}` : `${px},${py + r} ${px - r},${py - r} ${px + r},${py - r}`;
            return (
              <g key={g.idx + g.kind}>
                <polygon points={pts} fill={color} stroke={g.active ? "#fff" : "#000"} strokeWidth={g.active ? 1.5 : 0.8} opacity={g.active ? 1 : 0.9} />
                {g.n > 1 && (
                  <text x={px + r + 2} y={py + 3} fill={color} fontSize="9" fontWeight="bold">
                    ×{g.n}
                  </text>
                )}
              </g>
            );
          });
          const act = (markers ?? []).find((m) => m.active);
          if (!act) return els;
          let ai = 0;
          for (let i = 0; i < candles.length && candles[i].t <= act.t; i++) ai = i;
          const ax = x(ai);
          const ay = Math.min(PAD.t + plotH, Math.max(PAD.t, y(act.price)));
          const buy = act.kind === "buy";
          const color = buy ? "#34d399" : "#f43f5e";
          const label = `${buy ? "BUY" : "SELL"}${act.usd != null ? " " + money(act.usd) : ""} @ ${fmt(act.price)}`;
          const tw = label.length * 5.6 + 12;
          const tx = Math.min(W - PAD.r - tw, Math.max(PAD.l, ax - tw / 2));
          const ty = buy ? Math.min(PAD.t + plotH - 16, y(candles[ai].l) + 24) : Math.max(PAD.t + 2, y(candles[ai].h) - 40);
          return (
            <>
              <line x1={ax} x2={ax} y1={PAD.t} y2={H - PAD.b} stroke={color} strokeDasharray="2 3" opacity="0.5" />
              <circle cx={ax} cy={ay} r="3" fill={color} stroke="#fff" strokeWidth="1" />
              {els}
              <rect x={tx} y={ty} width={tw} height="15" fill="#000" stroke={color} strokeWidth="1" />
              <text x={tx + tw / 2} y={ty + 10.5} fill={color} fontSize="9" fontWeight="bold" textAnchor="middle">{label}</text>
            </>
          );
        })()}
        {timeTicks.map((i) => (
          <text key={i} x={x(i)} y={H - 6} fill="#71717a" fontSize="9" textAnchor={i === 0 ? "start" : i === candles.length - 1 ? "end" : "middle"}>
            {fmtTime(candles[i].t, span)}
          </text>
        ))}
        {hover != null && <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={H - PAD.b} stroke="rgba(52,211,153,0.4)" strokeDasharray="3 3" />}
      </svg>
    </div>
  );
}
