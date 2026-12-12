import { errorResponse } from "@/lib/cg";
import { getRadar } from "@/lib/radar";

export async function GET() {
  try {
    return Response.json(await getRadar());
  } catch (e) {
    return errorResponse(e);
  }
}
