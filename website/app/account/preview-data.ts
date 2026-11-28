import type { AccountOverview, BillingDetails } from "@/lib/account/data";

/**
 * Mock portal data for local preview (`/account?preview=active`) and the dev test account, since there's no
 * database or Stripe webhook in development. The page only reads this outside production.
 */
export const PREVIEW_STATES = ["none", "active", "past_due", "canceled"] as const;
export type PreviewState = (typeof PREVIEW_STATES)[number];

export function isPreviewState(value: string | undefined): value is PreviewState {
  return PREVIEW_STATES.includes(value as PreviewState);
}

const DAY = 24 * 60 * 60 * 1000;

// The sample deployments open the dev control console; real ones get `<site>/control/` (lib/account/data.ts).
const DEMO_CONSOLE = "https://superserver.tailc67a98.ts.net:18443/control/";

type Deployment = AccountOverview["deployments"][number];

function deployment(over: Partial<Deployment> & Pick<Deployment, "id" | "name" | "siteUrl" | "status">): Deployment {
  return {
    consoleUrl: DEMO_CONSOLE,
    hostName: "dense-prod",
    provider: "netcup",
    createdAt: new Date(Date.now() - 64 * DAY),
    members: [],
    ...over,
  };
}

function invoices(count: number, firstStatus: BillingDetails["invoices"][number]["status"] = "paid") {
  const now = Date.now();
  return Array.from({ length: count }, (_, i) => ({
    id: `in_demo_${i}`,
    number: `OBS-${String(1042 - i).padStart(4, "0")}`,
    date: new Date(now - (i * 30 + (firstStatus === "open" ? 3 : 12)) * DAY),
    amount: 5000,
    currency: "usd",
    status: i === 0 ? firstStatus : ("paid" as const),
    url: null,
    pdf: null,
  }));
}

export function previewOverview(state: PreviewState): AccountOverview {
  const now = Date.now();
  const members = [
    { email: "jordan@northwind.example", role: "operator" },
    { email: "sam@northwind.example", role: "member" },
    { email: "priya@northwind.example", role: "member" },
  ];
  const card = { brand: "visa", last4: "4242", expMonth: 8, expYear: 2028 };
  const base: AccountOverview = {
    user: {
      id: "preview-user",
      email: "jordan@northwind.example",
      name: "Jordan Lee",
      emailVerifiedAt: new Date(now - 30 * DAY),
    },
    organization: { id: "preview-org", name: "Northwind Analytics", hasBillingAccount: state !== "none" },
    subscription: null,
    deployments: [],
    billing: null,
  };

  switch (state) {
    case "none":
      return base;
    case "active":
      return {
        ...base,
        subscription: {
          status: "active",
          currentPeriodEnd: new Date(now + 18 * DAY),
          cancelAtPeriodEnd: false,
          graceUntil: null,
        },
        deployments: [
          deployment({ id: "d1", name: "Northwind", siteUrl: "https://northwind.obsidura.app", status: "active", members }),
          deployment({
            id: "d2",
            name: "Northwind staging",
            siteUrl: "https://northwind-staging.obsidura.app",
            status: "provisioning",
            createdAt: new Date(now - 2 * DAY),
            members: members.slice(0, 1),
          }),
        ],
        billing: {
          price: { amount: 5000, currency: "usd", interval: "month" },
          paymentMethod: card,
          upcoming: { amount: 5000, currency: "usd", date: new Date(now + 18 * DAY) },
          billingEmail: "billing@northwind.example",
          invoices: invoices(3),
        },
      };
    case "past_due":
      return {
        ...base,
        subscription: {
          status: "past_due",
          currentPeriodEnd: new Date(now + 27 * DAY),
          cancelAtPeriodEnd: false,
          graceUntil: new Date(now + 2 * DAY),
        },
        deployments: [
          deployment({ id: "d1", name: "Northwind", siteUrl: "https://northwind.obsidura.app", status: "active", members }),
        ],
        billing: {
          price: { amount: 5000, currency: "usd", interval: "month" },
          paymentMethod: { ...card, last4: "0341", expMonth: 10, expYear: 2026 },
          upcoming: { amount: 5000, currency: "usd", date: new Date(now + 1 * DAY) },
          billingEmail: "billing@northwind.example",
          invoices: invoices(4, "open"),
        },
      };
    case "canceled":
      return {
        ...base,
        subscription: {
          status: "canceled",
          currentPeriodEnd: new Date(now - 4 * DAY),
          cancelAtPeriodEnd: false,
          graceUntil: null,
        },
        deployments: [
          deployment({ id: "d1", name: "Northwind", siteUrl: "https://northwind.obsidura.app", status: "suspended", members }),
        ],
        billing: {
          price: null,
          paymentMethod: card,
          upcoming: null,
          billingEmail: "billing@northwind.example",
          invoices: invoices(5),
        },
      };
  }
}
