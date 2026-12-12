import { SOL_ADDR, errorResponse, HttpError } from "@/lib/cg";
import { buildReplay } from "@/lib/replay";
import type { WalletReplay } from "@/lib/replay-types";

// Allow up to 60s: these routes make many sequential CoinGecko calls (Vercel cuts a function off at its limit).
export const maxDuration = 60;

const TTL_MS = 3 * 60_000;
const cache = new Map<string, { at: number; v: WalletReplay }>();

export async function GET(_req: Request, ctx: { params: Promise<{ address: string }> }) {
  try {
    const { address } = await ctx.params;
    if (!SOL_ADDR.test(address)) throw new HttpError(400, "Invalid Solana wallet address");
    const hit = cache.get(address);
    if (hit && Date.now() - hit.at < TTL_MS) return Response.json(hit.v);
    const v = await buildReplay(address);
    cache.set(address, { at: Date.now(), v });
    if (cache.size > 50) cache.delete(cache.keys().next().value as string);
    return Response.json(v);
  } catch (e) {
    return errorResponse(e);
  }
}
