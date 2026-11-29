import "server-only";

import { getAccountOverview, type AccountOverview } from "@/lib/account/data";
import { requireUser, type SessionUser } from "@/lib/auth/session";
import { isTestUser } from "@/lib/auth/test-account";
import { getOrganizationForUser, syncFromCheckoutSession } from "@/lib/billing/service";
import { isPreviewState, previewOverview, type PreviewState } from "./preview-data";

/** The dev test account has no database rows: mock data (an active plan) under its own email. */
export function testOverview(user: SessionUser): AccountOverview {
  const mock = previewOverview("active");
  return {
    ...mock,
    user: { ...mock.user, ...user },
    organization: mock.organization && {
      ...mock.organization,
      name: "Test Organization",
    },
    // The sample owner is the test account itself.
    deployments: mock.deployments.map((d) => ({
      ...d,
      members: d.members.map((m) =>
        m.role === "operator" ? { ...m, email: user.email } : m,
      ),
    })),
  };
}

export async function loadOverview(
  user: SessionUser,
  checkout?: string,
  sessionId?: string,
): Promise<AccountOverview> {
  // Back from Checkout: record the subscription now rather than waiting on the webhook.
  if (checkout === "success" && sessionId) {
    try {
      const org = await getOrganizationForUser(user.id);
      if (org) await syncFromCheckoutSession(sessionId, org.id);
    } catch (error) {
      console.error("Account: could not sync the checkout session", error);
    }
  }
  return getAccountOverview(user);
}


type Params = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * What every portal view needs: the overview for whoever is signed in (or a dev `?preview=` state), plus the
 * query values the views react to. `path` is where to come back to after signing in.
 */
export async function loadPortal(params: Params, path: string) {
  const preview = one(params.preview);
  const checkout = one(params.checkout);
  let overview: AccountOverview;
  if (process.env.NODE_ENV !== "production" && isPreviewState(preview)) {
    overview = previewOverview(preview);
  } else {
    const user = await requireUser(path);
    overview = isTestUser(user) ? testOverview(user) : await loadOverview(user, checkout, one(params.session_id));
  }
  return {
    overview,
    preview: isPreviewState(preview) ? (preview as PreviewState) : undefined,
    checkout,
    notice: one(params.notice),
  };
}
