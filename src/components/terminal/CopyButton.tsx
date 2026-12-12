"use client";

import { useState } from "react";

/** Copies the full address to the clipboard and briefly confirms. */
export function CopyButton({ value, label = "Copy address" }: { value: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          /* clipboard blocked: nothing to confirm */
        }
      }}
      className={`flex h-[22px] w-[22px] items-center justify-center border ${done ? "border-emerald-400/60 text-emerald-300" : "border-white/15 text-zinc-400 hover:border-emerald-400/50 hover:text-zinc-200"}`}
    >
      {done ? (
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 8.5l3.5 3.5L13 4.5" /></svg>
      ) : (
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><rect x="5.5" y="5.5" width="8" height="8" /><path d="M10.5 3.5v-1h-8v8h1" /></svg>
      )}
    </button>
  );
}
