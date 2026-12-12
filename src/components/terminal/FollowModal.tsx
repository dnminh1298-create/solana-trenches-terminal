"use client";

import { useEffect, useState } from "react";
import { short } from "@/lib/format";
import { CopyButton } from "./CopyButton";

const ADDR = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/** The list of followed wallets: add by address, unfollow, copy, or open a wallet's Investigate / Replay. */
export function FollowModal({ following, max, onClose, onFollow, onUnfollow, onInvestigate, onReplay }: {
  following: string[]; max: number; onClose: () => void; onFollow: (wallet: string) => void; onUnfollow: (wallet: string) => void;
  onInvestigate: (wallet: string) => void; onReplay: (wallet: string) => void;
}) {
  const [input, setInput] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const addr = input.trim();
  const valid = ADDR.test(addr);
  const already = following.includes(addr);
  const full = following.length >= max;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 backdrop-blur-sm" onClick={onClose}>
      <div
        className="flex max-h-full w-full max-w-lg flex-col border border-amber-400/40 bg-black font-mono text-zinc-200 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Followed wallets"
      >
        <header className="flex items-center justify-between border-b border-amber-400/25 bg-amber-400/5 px-3 py-2 text-xs">
          <span className="font-bold tracking-widest text-amber-300">FOLLOWED WALLETS <span className="font-normal text-zinc-500">{following.length}/{max}</span></span>
          <button onClick={onClose} className="px-2 text-zinc-400 hover:text-white" aria-label="Close">✕</button>
        </header>

        <form
          className="flex gap-2 border-b border-white/10 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid && !already && !full) {
              onFollow(addr);
              setInput("");
            }
          }}
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Wallet address"
            spellCheck={false}
            className="min-w-0 flex-1 border border-white/15 bg-black px-2 py-1.5 text-xs text-zinc-100 outline-none placeholder:text-zinc-600 focus:border-amber-400/60"
          />
          <button
            type="submit"
            disabled={!valid || already || full}
            className="border border-amber-400/40 bg-amber-400/10 px-3 text-[11px] font-bold uppercase tracking-widest text-amber-300 hover:bg-amber-400/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Follow
          </button>
        </form>
        {(already || full || (addr && !valid)) && (
          <p className="px-3 pt-2 text-[11px] text-rose-400">{already ? "Already followed." : full ? `You can follow up to ${max} wallets.` : "Not a valid Solana address."}</p>
        )}

        <ul className="min-h-0 flex-1 overflow-auto p-2">
          {following.length === 0 && <li className="p-3 text-xs text-zinc-500">No wallets followed.</li>}
          {following.map((w) => (
            <li key={w} className="flex items-center gap-2 px-1 py-1.5 text-xs hover:bg-white/5">
              <span className="min-w-0 flex-1 truncate" title={w}>
                <span className="text-zinc-100">{w}</span>
              </span>
              <CopyButton value={w} />
              <button onClick={() => { onClose(); onInvestigate(w); }} className="flex h-[22px] items-center border border-amber-400/40 px-2 text-[10px] uppercase tracking-widest text-amber-300 hover:bg-amber-400/10" title="Investigate">Inv</button>
              <button onClick={() => { onClose(); onReplay(w); }} className="flex h-[22px] items-center border border-sky-400/40 px-2 text-[10px] uppercase tracking-widest text-sky-300 hover:bg-sky-400/10" title="Replay last 7 days">▶</button>
              <button onClick={() => onUnfollow(w)} className="flex h-[22px] w-[22px] items-center justify-center border border-white/15 text-zinc-400 hover:border-rose-400/60 hover:text-rose-300" title="Unfollow" aria-label={`Unfollow ${short(w)}`}>✕</button>
            </li>
          ))}
        </ul>
        <p className="border-t border-white/10 px-3 py-2 text-[10px] text-zinc-600">Feed updates every 30s · CoinGecko data is ~1 min behind</p>
      </div>
    </div>
  );
}
