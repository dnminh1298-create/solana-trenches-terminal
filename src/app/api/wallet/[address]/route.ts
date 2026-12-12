import { SOL_ADDR, cgGet, errorResponse, HttpError } from "@/lib/cg";
import { toPortfolio } from "@/lib/normalize";

export async function GET(_req: Request, ctx: { params: Promise<{ address: string }> }) {
  try {
    const { address } = await ctx.params;
    if (!SOL_ADDR.test(address)) throw new HttpError(400, "Invalid Solana address");
    const [balances, pnl] = await Promise.all([
      cgGet(`/onchain/wallets/${address}/balances`, { networks: "solana" }),
      cgGet(`/onchain/wallets/${address}/pnl`, { networks: "solana", per_page: "300", sort: "total_buy_usd_desc" }),
    ]);
    return Response.json(toPortfolio(address, balances, pnl));
  } catch (e) {
    return errorResponse(e);
  }
}
