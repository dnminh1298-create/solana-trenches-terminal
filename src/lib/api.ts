export type LogKind = "info" | "ok" | "err";
export type Logger = (msg: string, kind?: LogKind) => void;

/** GET a JSON route of this app and write the call to the terminal log. */
export async function api<T>(url: string, log?: Logger): Promise<T> {
  const t0 = performance.now();
  const res = await fetch(url, { cache: "no-store" });
  const ms = Math.round(performance.now() - t0);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    log?.(`GET ${url} -> ${res.status} ${ms}ms ${body?.error ?? ""}`.trim(), "err");
    throw new Error(body?.error ?? `HTTP ${res.status}`);
  }
  const n = Array.isArray(body?.upstream) ? ` · CoinGecko: ${body.upstream.join(" + ")}` : "";
  log?.(`GET ${url} -> ${res.status} ${ms}ms${n}`, "ok");
  return body as T;
}
