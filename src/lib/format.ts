export const usd = (n: number | null, d = 2) =>
  n == null ? "n/a" : (n < 0 ? "-" : "") + "$" + Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: n !== 0 && Math.abs(n) < 1 ? 6 : d });
export const signedUsd = (n: number | null) => (n == null ? "n/a" : (n > 0 ? "+" : "") + usd(n));
export const short = (a: string) => (a.length > 12 ? `${a.slice(0, 4)}…${a.slice(-4)}` : a);

/** $1.2K / $3.4M / $5.6B */
export const money = (x: number | null | undefined) => {
  if (x == null || !Number.isFinite(x)) return "—";
  const a = Math.abs(x);
  const s = a >= 1e9 ? `${(a / 1e9).toFixed(2)}B` : a >= 1e6 ? `${(a / 1e6).toFixed(2)}M` : a >= 1e3 ? `${(a / 1e3).toFixed(1)}K` : a.toFixed(0);
  return (x < 0 ? "-$" : "$") + s;
};

/** Token price with sensible precision for tiny values. */
export const price = (x: number | null | undefined) => {
  if (x == null || !Number.isFinite(x) || x === 0) return "—";
  if (x >= 1) return "$" + x.toLocaleString("en-US", { maximumFractionDigits: 2 });
  const decimals = Math.min(10, Math.max(4, 3 - Math.floor(Math.log10(x))));
  return "$" + x.toFixed(decimals);
};

export const pct = (x: number | null | undefined) =>
  x == null || !Number.isFinite(x) ? "—" : (x > 0 ? "+" : "") + x.toFixed(Math.abs(x) >= 100 ? 0 : 1) + "%";

export const pctColor = (x: number | null | undefined) =>
  x == null || x === 0 ? "text-zinc-400" : x > 0 ? "text-emerald-400" : "text-rose-400";

export const age = (iso: string | null) => (iso ? ageHours((Date.now() - new Date(iso).getTime()) / 3_600_000) : "—");

export const ageHours = (h: number | null) => {
  if (h == null) return "—";
  if (h < 1) return `${Math.max(1, Math.round(h * 60))}m`;
  if (h < 48) return `${Math.round(h)}h`;
  return `${Math.round(h / 24)}d`;
};

/** 45 seconds / 12 minutes / 3.4 hours / 2.5 days */
export const duration = (sec: number | null | undefined) => {
  if (sec == null || !Number.isFinite(sec)) return "n/a";
  if (sec < 90) return `${Math.round(sec)} sec`;
  if (sec < 5400) return `${Math.round(sec / 60)} min`;
  if (sec < 172_800) return `${(sec / 3600).toFixed(1)} h`;
  return `${(sec / 86_400).toFixed(1)} d`;
};
