import { SOL_ADDR, errorResponse, HttpError } from "@/lib/cg";
import { scanToken } from "@/lib/scan";

export async function GET(_req: Request, ctx: { params: Promise<{ address: string }> }) {
  try {
    const { address } = await ctx.params;
    if (!SOL_ADDR.test(address)) throw new HttpError(400, "Invalid Solana token address");
    return Response.json(await scanToken(address));
  } catch (e) {
    return errorResponse(e);
  }
}
