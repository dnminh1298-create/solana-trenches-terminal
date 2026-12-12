import { SOL_ADDR, errorResponse, HttpError } from "@/lib/cg";
import { buildFollow } from "@/lib/follow";

const MAX_WALLETS = 40;

export async function GET(req: Request) {
  try {
    const raw = new URL(req.url).searchParams.get("wallets") ?? "";
    const wallets = [...new Set(raw.split(",").map((s) => s.trim()).filter(Boolean))];
    if (wallets.length === 0) throw new HttpError(400, "No wallets given");
    if (wallets.length > MAX_WALLETS) throw new HttpError(400, `You can follow up to ${MAX_WALLETS} wallets`);
    if (wallets.some((w) => !SOL_ADDR.test(w))) throw new HttpError(400, "Invalid Solana wallet address");
    return Response.json(await buildFollow(wallets));
  } catch (e) {
    return errorResponse(e);
  }
}
