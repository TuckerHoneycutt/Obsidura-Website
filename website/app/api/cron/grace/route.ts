import { safeEqual } from "@/lib/auth/crypto";
import { enforceGracePeriods } from "@/lib/billing/lifecycle";

// Called hourly by the Netlify scheduled function in netlify/functions/grace-check.mts.
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(auth, `Bearer ${secret}`)) {
    return new Response("Forbidden", { status: 403 });
  }
  const result = await enforceGracePeriods();
  return Response.json(result);
}
