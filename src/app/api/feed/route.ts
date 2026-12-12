import { cgGet, errorResponse } from "@/lib/cg";
import { n, parsePool } from "@/lib/pools";
import type { FeedResponse } from "@/lib/terminal-types";

const WSOL = "So11111111111111111111111111111111111111112";

export async function GET() {
  try {
    const [trending, fresh, price] = await Promise.all([
      cgGet("/onchain/networks/solana/trending_pools", { duration: "1h" }),
      cgGet("/onchain/networks/solana/new_pools"),
      cgGet(`/onchain/simple/networks/solana/token_price/${WSOL}`, { include_24hr_price_change: "true" }).catch(() => null),
    ]);
    const attrs = price?.data?.attributes;
    const body: FeedResponse = {
      updatedAt: new Date().toISOString(),
      sol: {
        priceUsd: attrs?.token_prices?.[WSOL] != null ? n(attrs.token_prices[WSOL]) : null,
        change24h: attrs?.h24_price_change_percentage?.[WSOL] != null ? n(attrs.h24_price_change_percentage[WSOL]) : null,
      },
      trending: (trending.data ?? []).slice(0, 15).map(parsePool),
      fresh: (fresh.data ?? []).slice(0, 15).map(parsePool),
      upstream: [
        "/onchain/networks/solana/trending_pools?duration=1h",
        "/onchain/networks/solana/new_pools",
        "/onchain/simple/networks/solana/token_price/{SOL}",
      ],
    };
    return Response.json(body);
  } catch (e) {
    return errorResponse(e);
  }
}
