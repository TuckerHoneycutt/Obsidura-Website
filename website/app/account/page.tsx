import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import type { AccountOverview } from "@/lib/account/data";
import { requireUser } from "@/lib/auth/session";
import { logOutAction } from "@/lib/auth/actions";
import { isTestUser } from "@/lib/auth/test-account";
import { cn } from "@/lib/utils";
import { loadOverview, testOverview } from "./load";
import { isPreviewState, previewOverview } from "./preview-data";
import {
  BillingTab,
  DeploymentsTab,
  isTab,
  OverviewTab,
  SettingsTab,
  TABS,
  TeamTab,
  type TabId,
} from "./tabs";
import {
  caps,
  formatDate,
  ManageBilling,
  Note,
  numerals,
  pillSmall,
  pillSoft,
  Stat,
  SUBSCRIPTION_STATUS,
  type Subscription,
} from "./ui";

export const metadata: Metadata = {
  title: "Your account - Obsidura",
  robots: { index: false, follow: false },
};

// Plain sans for the portal's text, like the console; the serif comes from the site (Cormorant).
const inter = Inter({ subsets: ["latin"], display: "swap" });

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{
    tab?: string | string[];
    checkout?: string | string[];
    session_id?: string | string[];
    preview?: string | string[];
    notice?: string | string[];
  }>;
}) {
  const params = await searchParams;
  const checkout = one(params.checkout);
  const preview = one(params.preview);
  const notice = one(params.notice);
  const requested = one(params.tab);
  const tab: TabId = isTab(requested) ? requested : "overview";

  let overview: AccountOverview;
  if (process.env.NODE_ENV !== "production" && isPreviewState(preview)) {
    overview = previewOverview(preview);
  } else {
    const user = await requireUser("/account");
    overview = isTestUser(user)
      ? testOverview(user)
      : await loadOverview(user, checkout, one(params.session_id));
  }

  // Tab links keep a dev preview's state.
  const href = (t: TabId) => {
    const q = new URLSearchParams();
    if (t !== "overview") q.set("tab", t);
    if (isPreviewState(preview)) q.set("preview", preview);
    const s = q.toString();
    return s ? `/account?${s}` : "/account";
  };

  const { user, organization, subscription, deployments } = overview;
  const live =
    !!subscription && ["active", "trialing"].includes(subscription.status);
  const failing =
    subscription?.status === "past_due" || subscription?.status === "unpaid";
  const running = deployments.filter((d) => d.status === "active").length;
  const props = { overview, href, notice };

  return (
    <main
      id="content"
      tabIndex={-1}
      className={cn(
        inter.className,
        "flex flex-1 justify-center px-5 pt-12 pb-20 sm:px-8 sm:pt-16",
      )}
    >
      <div className="w-full max-w-5xl">
        {/* Page head, like the console's workspace: kicker, serif title and a line beneath; the numbers on the right. */}
        <header className="flex flex-col gap-8 border-b border-ink pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <p className={cn(caps, "text-ink-mute")}>
              Obsidura &middot; Account
            </p>
            <h1 className="font-display mt-4 text-[2.5rem] leading-[1.05] font-normal tracking-tight break-words text-ink sm:text-[3rem]">
              {organization?.name ?? "Your account"}
            </h1>
            <p className="mt-3 text-[13px] text-ink-mute">
              {user.name ? `${user.name} · ` : ""}
              <span className="text-ink-soft">{user.email}</span>
            </p>
          </div>
          <dl className="grid grid-cols-3 gap-5 sm:gap-6">
            <Stat label="Deployments" value={deployments.length} />
            <Stat label="Live" value={running} />
            <Stat label="Plan" value={planWord(subscription)} />
          </dl>
        </header>

        {/* Tabs, like the console's filter strip: the current one outlined in gilt. */}
        <div className="-mx-5 flex items-center gap-3 border-b border-rule px-5 sm:-mx-8 sm:px-8">
          <nav aria-label="Account" className="min-w-0 flex-1">
            <ul className="flex gap-1.5 overflow-x-auto py-3">
              {TABS.map((t) => {
                const current = t.id === tab;
                const count =
                  t.id === "deployments"
                    ? deployments.length
                    : t.id === "team"
                      ? new Set(
                          deployments.flatMap((d) =>
                            d.members.map((m) => m.email),
                          ),
                        ).size
                      : null;
                return (
                  <li key={t.id}>
                    <Link
                      href={href(t.id)}
                      aria-current={current ? "page" : undefined}
                      scroll={false}
                      className={cn(
                        "inline-flex h-9 items-center gap-2 rounded-md px-3 text-[14px] whitespace-nowrap transition-colors",
                        current
                          ? "text-ink shadow-[inset_0_0_0_1px_var(--gilt)]"
                          : "text-ink-soft hover:bg-paper-warm hover:text-ink",
                      )}
                    >
                      {t.label}
                      {count !== null ? (
                        <span
                          className={cn("text-[12px] text-ink-mute", numerals)}
                        >
                          {count}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <form action={logOutAction} className="shrink-0">
            <button
              type="submit"
              className={cn(pillSoft, pillSmall, "cursor-pointer")}
            >
              Log out
            </button>
          </form>
        </div>

        {notice === "test-billing" || checkout === "success" || failing ? (
          <div className="mt-8 grid gap-3">
            {notice === "test-billing" ? (
              <Note>
                This is the test account, so billing isn&rsquo;t connected to
                Stripe.
              </Note>
            ) : null}
            {checkout === "success" ? (
              <Note>
                {live
                  ? "Checkout complete. Your plan is active."
                  : "Checkout complete. Your plan will show here in a moment; refresh the page if it doesn't."}
              </Note>
            ) : null}
            {failing ? (
              <PaymentFailed graceUntil={subscription.graceUntil} />
            ) : null}
          </div>
        ) : null}

        <div>
          {tab === "overview" ? <OverviewTab {...props} /> : null}
          {tab === "deployments" ? <DeploymentsTab {...props} /> : null}
          {tab === "billing" ? <BillingTab {...props} /> : null}
          {tab === "team" ? <TeamTab {...props} /> : null}
          {tab === "settings" ? <SettingsTab {...props} /> : null}
        </div>
      </div>
    </main>
  );
}

/** One word for the header's Plan figure. */
function planWord(sub: Subscription | null): string {
  if (!sub) return "None";
  if (
    sub.cancelAtPeriodEnd &&
    (sub.status === "active" || sub.status === "trialing")
  )
    return "Ending";
  const words: Partial<Record<Subscription["status"], string>> = {
    past_due: "Overdue",
    unpaid: "Overdue",
    incomplete: "Pending",
  };
  return words[sub.status] ?? SUBSCRIPTION_STATUS[sub.status].label;
}

function PaymentFailed({ graceUntil }: { graceUntil: Date | null }) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-4 rounded-xl bg-gilt-glow px-5 py-5 shadow-[inset_0_0_0_1px_var(--gilt)] sm:flex-row sm:items-center sm:justify-between sm:px-6"
    >
      <div>
        <p className={cn(caps, "text-gilt")}>Payment failed</p>
        <p className="font-display mt-2 text-[1.5rem] leading-snug text-ink">
          Your last payment didn&rsquo;t go through.
        </p>
        <p className="mt-1 text-[14px] text-ink-soft">
          {graceUntil
            ? `Update your card by ${formatDate(graceUntil)} to keep your deployment running.`
            : "Update your card to keep your deployment running."}
        </p>
      </div>
      <ManageBilling primary label="Update payment method" />
    </div>
  );
}
