import type { ReactNode } from "react";

export function Panel({ title, right, children, className = "" }: {
  title: string; right?: ReactNode; children: ReactNode; className?: string;
}) {
  return (
    <section className={`flex h-full min-h-0 min-w-0 flex-col border border-emerald-500/25 bg-black/60 ${className}`}>
      <header className="flex shrink-0 items-center justify-between border-b border-emerald-500/25 bg-emerald-500/5 px-3 py-1 text-[11px] uppercase tracking-widest">
        <span className="text-emerald-400">▌{title}</span>
        <span className="text-zinc-500">{right}</span>
      </header>
      <div className="min-h-0 flex-1 overflow-auto">{children}</div>
    </section>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="p-3 text-xs text-zinc-500">{children}</p>;
}

export function Bar({ value, className = "bg-emerald-400" }: { value: number; className?: string }) {
  return (
    <span className="inline-block h-1.5 w-full overflow-hidden rounded-sm bg-white/10 align-middle">
      <span className={`block h-full ${className}`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </span>
  );
}
