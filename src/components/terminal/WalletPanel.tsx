"use client";

import { useState } from "react";
import type { Portfolio, Position } from "@/lib/types";
import { money, pctColor, price, short, signedUsd } from "@/lib/format";
import { Panel } from "./Panel";

const ADDR = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/** Launcher for the wallet PnL card. Picking a position opens the token popup with its PnL card. */
const ago = (at: number) => {
  const s = Math.max(1, Math.round((Date.now() - at) / 1000));
  return s < 60 ? `${s}s` : s < 3600 ? `${Math.round(s / 60)}m` : `${Math.round(s / 3600)}h`;
};

export function WalletPanel({ portfolio, loading, error, onLoad, onOpen, onIntel, onReplay, history }: {
  portfolio: Portfolio | null; loading: boolean; error: string | null;
  onLoad: (walletAddress: string) => void; onOpen: (position: Position) => void;
  onIntel: (walletAddress: string) => void;
  onReplay: (walletAddress: string) => void;
  history: { address: string; at: number }[];
}) {
  const [input, setInput] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);

  function submit() {
    const a = input.trim();
    if (!ADDR.test(a)) return setInputError("That doesn't look like a Solana wallet address.");
    setInputError(null);
    onLoad(a);
  }

  function open(fn: (a: string) => void) {
    const a = input.trim();
    if (!ADDR.test(a)) return setInputError("That doesn't look like a Solana wallet address.");
    setInputError(null);
    fn(a);
  }

  // Totals over the positions listed below (priced holdings of at least $1), not the wallet's lifetime PnL.
  const listed = portfolio?.positions ?? [];
  const sum = (f: (p: Position) => number | null) => listed.reduce((s, p) => s + (f(p) ?? 0), 0);
  const hasPnl = listed.some((p) => p.pnl.unrealizedUsd != null || p.pnl.realizedUsd != null);

  return (
    <Panel title="Wallet · PnL, Investigate & Replay" right={loading ? "loading…" : portfolio ? short(portfolio.wallet) : ""}>
      <div className="space-y-3 p-3 text-xs">
        <div>
          <h3 className="text-sm font-bold text-zinc-100">Check Solana wallet</h3>
        </div>

        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <input
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              if (inputError) setInputError(null);
            }}
            placeholder="Wallet address"
            spellCheck={false}
            autoComplete="off"
            className={`w-full border bg-black px-3 py-2.5 font-mono text-[11px] text-zinc-100 outline-none placeholder:text-zinc-600 focus:border-emerald-400 ${
              inputError ? "border-rose-500/60" : "border-emerald-500/30"
            }`}
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="w-full border border-emerald-500/50 bg-emerald-500/15 py-2 text-[11px] font-bold uppercase tracking-widest text-emerald-300 hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading ? "Loading wallet…" : "Load wallet"}
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!input.trim()}
              onClick={() => open(onIntel)}
              title="How does this wallet actually trade? Style, holding time, consistency, bot check."
              className="border border-amber-400/40 bg-amber-400/10 py-2 text-[11px] font-bold uppercase tracking-widest text-amber-300 hover:bg-amber-400/20 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Investigate
            </button>
            <button
              type="button"
              disabled={!input.trim()}
              onClick={() => open(onReplay)}
              title="Step through this wallet's last 7 days of trades, one by one, on the price chart."
              className="border border-sky-400/40 bg-sky-400/10 py-2 text-[11px] font-bold uppercase tracking-widest text-sky-300 hover:bg-sky-400/20 disabled:cursor-not-allowed disabled:opacity-40"
            >
              ▶ Replay
            </button>
          </div>
        </form>
        {inputError && <p className="text-rose-400">{inputError}</p>}
        {error && !inputError && <p className="text-rose-400">{error}</p>}
        <div>
          <div className="mb-1.5 text-[10px] uppercase tracking-widest text-zinc-500">Recent wallets</div>
          {history.length === 0 ? (
            <p className="border border-dashed border-white/10 p-3 text-[11px] text-zinc-600">No wallets checked yet. Your last wallets will appear here.</p>
          ) : (
            <ul className="space-y-1">
              {history.map((h) => (
                <li key={h.address} className="flex items-center gap-1">
                  <button
                    onClick={() => {
                      setInput(h.address);
                      setInputError(null);
                      onLoad(h.address);
                    }}
                    title={h.address}
                    className="flex min-w-0 flex-1 items-center justify-between gap-2 border border-white/10 bg-white/[0.03] px-2 py-1.5 text-left hover:border-emerald-400/50"
                  >
                    <span className="truncate font-bold text-zinc-100">{short(h.address)}</span>
                    <span className="shrink-0 text-[10px] text-zinc-600">{ago(h.at)}</span>
                  </button>
                  <button onClick={() => onIntel(h.address)} title="Investigate" className="border border-amber-400/40 px-2 py-1.5 text-[10px] font-bold uppercase text-amber-300 hover:bg-amber-400/10">Inv</button>
                  <button onClick={() => onReplay(h.address)} title="Replay last 7 days" className="border border-sky-400/40 px-2 py-1.5 text-[10px] font-bold text-sky-300 hover:bg-sky-400/10">▶</button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {loading && (
          <ul className="space-y-1" aria-hidden>
            {[0, 1, 2].map((i) => (
              <li key={i} className="h-10 animate-pulse border border-white/10 bg-white/[0.04]" />
            ))}
          </ul>
        )}

        {!loading && portfolio && listed.length > 0 && (
          <>
            <div className="grid grid-cols-3 gap-px bg-white/10 text-[10px]">
              {[
                ["VALUE", money(sum((p) => p.valueUsd)), "text-zinc-100"],
                ["UNREALIZED", hasPnl ? signedUsd(sum((p) => p.pnl.unrealizedUsd)) : "n/a", hasPnl ? pctColor(sum((p) => p.pnl.unrealizedUsd)) : "text-zinc-500"],
                ["REALIZED", hasPnl ? signedUsd(sum((p) => p.pnl.realizedUsd)) : "n/a", hasPnl ? pctColor(sum((p) => p.pnl.realizedUsd)) : "text-zinc-500"],
              ].map(([k, v, c]) => (
                <div key={k} className="bg-black px-2 py-1.5">
                  <div className="text-zinc-500">{k}</div>
                  <div className={`tabular-nums text-xs ${c}`}>{v}</div>
                </div>
              ))}
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-[10px] uppercase tracking-widest text-zinc-500">
                <span>Positions · {listed.length}</span>
                <span className="normal-case tracking-normal text-zinc-600">click for the card</span>
              </div>
              <ul className="space-y-1">
                {listed.map((p) => (
                  <li key={p.address}>
                    <button
                      onClick={() => onOpen(p)}
                      className="flex w-full items-center gap-2 border border-white/10 bg-white/[0.03] px-2 py-1.5 text-left hover:border-emerald-400/50"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-bold text-zinc-100">{p.symbol}</span>
                        <span className="block truncate text-[10px] text-zinc-500">
                          {money(p.valueUsd)} · entry {p.pnl.avgEntryUsd == null ? "n/a" : price(p.pnl.avgEntryUsd)}
                        </span>
                      </span>
                      <span className="shrink-0 text-right tabular-nums">
                        <span className={`block ${pctColor(p.pnl.unrealizedUsd)}`}>{signedUsd(p.pnl.unrealizedUsd)}</span>
                        <span className="block text-[10px] text-zinc-600">unrealized</span>
                      </span>
                      <span className="text-zinc-600">›</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </div>
    </Panel>
  );
}
