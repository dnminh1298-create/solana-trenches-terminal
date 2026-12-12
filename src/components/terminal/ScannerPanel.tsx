"use client";

import { useState } from "react";
import type { CheckHistoryItem } from "@/lib/terminal-types";
import { short } from "@/lib/format";
import { Panel } from "./Panel";

const ADDR = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const EXAMPLES = [
  { label: "SOL", address: "So11111111111111111111111111111111111111112" },
  { label: "BONK", address: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263" },
];
const GRADE = {
  LOW: "border-emerald-400/50 bg-emerald-400/10 text-emerald-300",
  MODERATE: "border-amber-400/50 bg-amber-400/10 text-amber-300",
  HIGH: "border-orange-400/50 bg-orange-400/10 text-orange-300",
  EXTREME: "border-rose-500/50 bg-rose-500/10 text-rose-400",
} as const;

const ago = (at: number) => {
  const s = Math.max(1, Math.round((Date.now() - at) / 1000));
  return s < 60 ? `${s}s` : s < 3600 ? `${Math.round(s / 60)}m` : `${Math.round(s / 3600)}h`;
};

/** Launcher for the token check. Results open in the token popup; this panel keeps the input and recent checks. */
export function ScannerPanel({ history, loading, error, onCheck }: {
  history: CheckHistoryItem[]; loading: boolean; error: string | null; onCheck: (address: string) => void;
}) {
  const [input, setInput] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);

  function submit(raw: string) {
    const a = raw.trim();
    if (!ADDR.test(a)) return setInputError("That doesn't look like a Solana token address.");
    setInputError(null);
    setInput("");
    onCheck(a);
  }

  return (
    <Panel title="Ape Check" right={loading ? "checking…" : history.length ? `${history.length} recent` : ""}>
      <div className="space-y-4 p-3 text-xs">
        <div>
          <h3 className="text-sm font-bold text-zinc-100">Check Solana token</h3>
        </div>

        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            submit(input);
          }}
        >
          <input
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              if (inputError) setInputError(null);
            }}
            placeholder="Token contract address"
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
            {loading ? "Checking…" : "Check token"}
          </button>
        </form>
        {inputError && <p className="text-rose-400">{inputError}</p>}
        {error && !inputError && <p className="text-rose-400">{error}</p>}

        <div className="flex items-center gap-2 text-[11px] text-zinc-500">
          <span>Try</span>
          {EXAMPLES.map((ex) => (
            <button
              key={ex.label}
              onClick={() => submit(ex.address)}
              className="border border-white/15 px-2 py-0.5 text-zinc-300 hover:border-emerald-400/60 hover:text-emerald-300"
            >
              {ex.label}
            </button>
          ))}
          <span className="ml-auto text-zinc-600">or click any pool</span>
        </div>

        <div>
          <div className="mb-1.5 text-[10px] uppercase tracking-widest text-zinc-500">Recent checks</div>
          {history.length === 0 ? (
            <p className="border border-dashed border-white/10 p-3 text-[11px] text-zinc-600">
              Nothing checked yet. Your last checks will appear here.
            </p>
          ) : (
            <ul className="space-y-1">
              {history.map((h) => (
                <li key={h.address}>
                  <button
                    onClick={() => onCheck(h.address)}
                    className="flex w-full items-center gap-2 border border-white/10 bg-white/[0.03] px-2 py-1.5 text-left hover:border-emerald-400/50"
                  >
                    <span className={`w-14 shrink-0 border px-1 py-0.5 text-center text-[10px] font-bold ${GRADE[h.grade]}`}>
                      {h.score} {h.grade.slice(0, 3)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold text-zinc-100">{h.symbol}</span>
                      <span className="block truncate text-[10px] text-zinc-500">
                        {h.name} · {short(h.address)}
                      </span>
                    </span>
                    <span className="shrink-0 text-[10px] text-zinc-600">{ago(h.at)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Panel>
  );
}
