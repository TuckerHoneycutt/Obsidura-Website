import "server-only";

/**
 * Checks an email and password against a Pantheon deployment's own login service (Ory Kratos, served at
 * `${siteUrl}/id/`), using Kratos's public API login flow. This is how a portal account proves it's the same
 * person as an existing deployment account, and how a linked deployment stays the source of truth for the
 * password.
 *
 * `siteUrl` must come from the `deployments` table, never from user input. Redirects are refused and the flow's
 * action URL must stay on the same origin, so this can't be pointed anywhere else.
 */

export type KratosCheck = "valid" | "invalid" | "unreachable";

const TIMEOUT_MS = 6000;

// Kratos message IDs (ory/kratos text/id.go).
const INVALID_CREDENTIALS = 4000006;
// "Account not active yet. Did you forget to verify your email address?": the password was right, the address just
// isn't verified on the deployment yet.
const ADDRESS_NOT_VERIFIED = 4000010;

type UiMessage = { id?: number; text?: string };
type LoginFlow = { ui?: { action?: string; messages?: UiMessage[]; nodes?: { messages?: UiMessage[] }[] } };

function messageIds(flow: LoginFlow): number[] {
  const top = flow.ui?.messages ?? [];
  const nodes = (flow.ui?.nodes ?? []).flatMap((n) => n.messages ?? []);
  return [...top, ...nodes].map((m) => m.id ?? 0);
}

async function request(url: string, init: RequestInit): Promise<Response> {
  return fetch(url, {
    ...init,
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { Accept: "application/json", ...(init.headers ?? {}) },
  });
}

export async function checkDeploymentPassword(
  siteUrl: string,
  email: string,
  password: string,
): Promise<KratosCheck> {
  let origin: string;
  try {
    const url = new URL(siteUrl);
    if (url.protocol !== "https:") return "unreachable";
    origin = url.origin;
  } catch {
    return "unreachable";
  }

  try {
    const start = await request(`${origin}/id/self-service/login/api`, { method: "GET" });
    if (!start.ok) return "unreachable";
    const flow = (await start.json()) as LoginFlow;

    const action = flow.ui?.action;
    if (!action || new URL(action).origin !== origin) return "unreachable";

    const submit = await request(action, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ method: "password", identifier: email, password }),
    });

    if (submit.ok) {
      // Signed in: end that session straight away so the check leaves nothing behind on the deployment.
      const body = (await submit.json().catch(() => ({}))) as { session_token?: string };
      if (body.session_token) {
        await request(`${origin}/id/self-service/logout/api`, {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ session_token: body.session_token }),
        }).catch((err) => console.warn("Kratos logout after check failed:", err));
      }
      return "valid";
    }

    if (submit.status === 400) {
      const ids = messageIds((await submit.json().catch(() => ({}))) as LoginFlow);
      if (ids.includes(ADDRESS_NOT_VERIFIED)) return "valid";
      if (ids.includes(INVALID_CREDENTIALS)) return "invalid";
      console.warn("Kratos login check: unexpected 400 messages", ids);
      return "unreachable";
    }

    // 429 (Kratos rate limit), 5xx, a suspended host: we can't tell, so the caller decides.
    console.warn("Kratos login check: HTTP", submit.status, "from", origin);
    return "unreachable";
  } catch (err) {
    console.warn("Kratos login check failed for", origin, err);
    return "unreachable";
  }
}
