import "server-only";

const BASE = "https://pro-api.coingecko.com/api/v3";
export const SOL_ADDR = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// Server-side only: the API key never reaches the browser.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function cgGet(path: string, qs: Record<string, string> = {}): Promise<any> {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new HttpError(500, "COINGECKO_API_KEY is not set (see .env.example)");
  const query = Object.keys(qs).length ? "?" + new URLSearchParams(qs).toString() : "";
  const res = await fetch(`${BASE}${path}${query}`, {
    headers: { accept: "application/json", "x-cg-pro-api-key": key },
    cache: "no-store",
  });
  if (!res.ok) {
    throw new HttpError(
      res.status,
      res.status === 429 ? "CoinGecko rate limit, try again in a minute" : `CoinGecko API ${res.status}`,
    );
  }
  return res.json();
}

export function errorResponse(e: unknown) {
  const status = e instanceof HttpError ? e.status : 500;
  return Response.json({ error: e instanceof Error ? e.message : "Unexpected error" }, { status });
}
