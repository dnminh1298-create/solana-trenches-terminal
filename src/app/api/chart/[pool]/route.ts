import { SOL_ADDR, cgGet, errorResponse, HttpError } from "@/lib/cg";
import { n } from "@/lib/pools";
import type { Candle, ChartResponse } from "@/lib/terminal-types";

// timeframe -> CoinGecko OHLCV bucket
const TF = {
  "5m": { unit: "minute", aggregate: 5, limit: 96 },
  "1h": { unit: "hour", aggregate: 1, limit: 96 },
  "4h": { unit: "hour", aggregate: 4, limit: 90 },
  "1d": { unit: "day", aggregate: 1, limit: 90 },
  "15m": { unit: "minute", aggregate: 15, limit: 672 }, // 7 days, used by Wallet Replay
} as const;

export async function GET(req: Request, ctx: { params: Promise<{ pool: string }> }) {
  try {
    const { pool } = await ctx.params;
    if (!SOL_ADDR.test(pool)) throw new HttpError(400, "Invalid pool address");
    const tf = (new URL(req.url).searchParams.get("tf") ?? "1h") as keyof typeof TF;
    const cfg = TF[tf];
    if (!cfg) throw new HttpError(400, "Unknown timeframe");

    const res = await cgGet(`/onchain/networks/solana/pools/${pool}/ohlcv/${cfg.unit}`, {
      aggregate: String(cfg.aggregate),
      limit: String(cfg.limit),
    });
    // CoinGecko returns newest first: [timestamp, open, high, low, close, volume]
    const rows: number[][] = res?.data?.attributes?.ohlcv_list ?? [];
    const candles: Candle[] = rows
      .map((r) => ({ t: n(r[0]), o: n(r[1]), h: n(r[2]), l: n(r[3]), c: n(r[4]), v: n(r[5]) }))
      .sort((a, b) => a.t - b.t);
    const body: ChartResponse = {
      pool,
      tf,
      candles,
      upstream: [`/onchain/networks/solana/pools/{pool}/ohlcv/${cfg.unit}`],
    };
    return Response.json(body);
  } catch (e) {
    return errorResponse(e);
  }
}
