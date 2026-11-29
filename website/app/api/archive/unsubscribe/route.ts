import { unsubscribe } from "@/lib/archive/notify";

/**
 * One-click unsubscribe (RFC 8058): what mail apps call from the List-Unsubscribe header in each new-entry
 * email. POST only, so link scanners that open URLs can't unsubscribe anyone by accident.
 */
export async function POST(request: Request) {
  await unsubscribe(new URL(request.url).searchParams.get("token") ?? "");
  return new Response(null, { status: 200 });
}
