import { SOL_ADDR, cgGet, errorResponse, HttpError } from "@/lib/cg";
import { toTokenCheck } from "@/lib/normalize";

export async function GET(_req: Request, ctx: { params: Promise<{ address: string }> }) {
  try {
    const { address: requested } = await ctx.params;
    if (!SOL_ADDR.test(requested)) throw new HttpError(400, "Invalid token address");
    // Native SOL is reported as the system program address; token data lives under Wrapped SOL.
    const address = requested === "11111111111111111111111111111111" ? "So11111111111111111111111111111111111111112" : requested;
    const [info, multi] = await Promise.all([
      cgGet(`/onchain/networks/solana/tokens/${address}/info`),
      cgGet(`/onchain/networks/solana/tokens/multi/${address}`),
    ]);
    return Response.json(toTokenCheck(address, info, multi));
  } catch (e) {
    return errorResponse(e);
  }
}
