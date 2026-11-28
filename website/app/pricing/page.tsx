import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import { authLinkClass } from "@/components/auth/auth-card";
import { FormMessage } from "@/components/auth/form-parts";
import { FormButton } from "@/components/account/form-button";
import { primaryButtonClass } from "@/components/account/styles";
import { LogoMark } from "@/components/logo-mark";
import { FeatureCarousel, type Feature } from "@/components/pricing/feature-carousel";
import { getSessionUser } from "@/lib/auth/session";
import { startCheckoutAction } from "@/lib/billing/actions";
import { getPlan } from "@/lib/billing/service";
import { usagePriceId } from "@/lib/stripe";
import { BOOKING_URL } from "@/lib/booking";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Pricing - Obsidura",
  description:
    "Pantheon Engine: intelligent apps on your own Pantheon deployment, billed monthly. Cancel anytime.",
  alternates: {
    canonical: "/pricing",
  },
};

// cal.com's booking page sets its text in a plain sans (Inter); the card does the same.
const inter = Inter({ subsets: ["latin"], display: "swap" });

const PLAN_NAME = "Pantheon Engine";

// The site's primary button, in plain case like a cal.com booking button.
const ctaClass =
  "w-full rounded-md !py-2.5 ![font-family:inherit] !text-[14px] !font-semibold !tracking-normal !normal-case";

// One card each in the carousel, in this order (the owner's value proposition, 2026-11-28).
function included(usage: boolean): Feature[] {
  return [
    {
      title: "Security",
      summary: "Your data stays yours.",
      detail:
        "Malicious actors can't get to your data, and people in your organization reach only what you choose to give them.",
    },
    {
      title: "Maintenance",
      summary: "Kept current, secure and connected.",
      detail:
        "Your software lives out in the world, so we keep it patched, secure and able to talk to the services it depends on.",
    },
    {
      title: "Survivability",
      summary: "Backed up and always available.",
      detail: "Your data is backed up, and your applications stay available whenever your team needs them.",
    },
    {
      title: "Hosting",
      summary: "Can live anywhere.",
      detail: "Your deployment can run wherever you need it to be, and we look after it there.",
    },
    {
      title: "Agent nativity",
      summary: "Agents can use everything, safely.",
      detail:
        "Everything in your system can be used by agents, but only in the ways you grant. They do useful work without being prompt-injected into leaking your data.",
    },
    {
      title: "Auditability",
      summary: "A record of what happened, what changed and when.",
      detail:
        "The facts of everything that happens on the system are recorded, so you can always tell what happened, what changed and when.",
    },
    usage
      ? {
          title: "Cost",
          summary: "Pay only while it runs.",
          detail:
            "Access is one flat monthly price. What your apps run is billed by API tokens, so you pay only for the time they're actually working.",
        }
      : {
          title: "Cost",
          summary: "Pay only while it runs.",
          detail: "Software runs only as long as it needs to, and no longer, so you pay only for the time it's running.",
        },
    {
      title: "Personalization",
      summary: "Looks and works the way you want.",
      detail: "Make it look the way you want and do what you need, with your own data or outside services.",
    },
  ];
}

type DisplayPrice = { price: string; interval: string };

// The page must render even if Stripe is unreachable or misconfigured, so
// any failure falls back to the list price.
const FALLBACK_PRICE: DisplayPrice = { price: "$50", interval: "month" };

async function loadPrice(): Promise<DisplayPrice> {
  try {
    const plan = await getPlan();
    const amount = plan.amount / 100;
    const price = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: plan.currency.toUpperCase(),
      minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    }).format(amount);
    return { price, interval: plan.interval };
  } catch (error) {
    console.error("Pricing: could not load the plan from Stripe", error);
    return FALLBACK_PRICE;
  }
}

// A failed DB lookup shouldn't take the public page down either: treat it as signed out.
async function signedIn(): Promise<boolean> {
  try {
    const user = await getSessionUser();
    return !!user?.emailVerifiedAt;
  } catch {
    return false;
  }
}

const card = cn(inter.className, "overflow-hidden rounded-lg border border-rule bg-paper-warm");

function Identity() {
  return (
    <div>
      <span className="flex size-8 items-center justify-center rounded-full bg-ink">
        <LogoMark size={20} className="invert" />
      </span>
      <h1 className="mt-3 text-[20px] leading-snug font-semibold text-ink">{PLAN_NAME}</h1>
      <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">
        Intelligent apps on your own Pantheon deployment.
      </p>
    </div>
  );
}

// Access is the flat fee; once usage billing is on, what runs (API tokens) is billed on top of it.
function Price({ plan, usage }: { plan: DisplayPrice; usage: boolean }) {
  return (
    <div className="text-ink">
      <p>
        <span className="text-[32px] font-semibold tracking-tight">{plan.price}</span>{" "}
        <span className="text-[14px] text-ink-mute">/ {plan.interval}{usage ? " for access" : null}</span>
      </p>
      {usage ? (
        <p className="mt-1 text-[14px] leading-relaxed text-ink-soft">
          Plus usage: pay only for what you run, billed by API tokens.
        </p>
      ) : null}
    </div>
  );
}

function Cta({ isSignedIn }: { isSignedIn: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      {isSignedIn ? (
        <form action={startCheckoutAction}>
          <FormButton pendingLabel="Opening checkout" className={ctaClass}>
            Subscribe
          </FormButton>
        </form>
      ) : (
        <>
          <Link href="/signup?next=/pricing" className={cn(primaryButtonClass, ctaClass)}>
            Get started
          </Link>
          <p className="text-center text-[14px] text-ink-mute">
            Already have an account?{" "}
            <Link href="/login?next=/pricing" className="text-ink underline-offset-4 hover:underline">
              Log in
            </Link>
          </p>
        </>
      )}
    </div>
  );
}

type Props = { plan: DisplayPrice; usage: boolean; isSignedIn: boolean };

/** Two columns: the plan, its price and the action on the left; what's included on the right. */
function PlanCard({ plan, usage, isSignedIn }: Props) {
  return (
    <div className={cn(card, "mx-auto grid max-w-[58rem] grid-cols-[minmax(0,1fr)] lg:grid-cols-[20rem_minmax(0,1fr)]")}>
      <section className="flex flex-col gap-8 p-6 sm:p-8 lg:border-r lg:border-rule">
        <Identity />
        <div className="flex flex-col gap-5 lg:mt-auto">
          <Price plan={plan} usage={usage} />
          <Cta isSignedIn={isSignedIn} />
        </div>
      </section>
      <div className="min-w-0 border-t border-rule p-6 sm:p-8 lg:border-t-0">
        <FeatureCarousel heading="What’s included" features={included(usage)} />
      </div>
    </div>
  );
}

export default async function PricingPage({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string | string[] }>;
}) {
  const [{ checkout }, plan, isSignedIn] = await Promise.all([
    searchParams,
    loadPrice(),
    signedIn(),
  ]);

  return (
    <main
      id="content"
      tabIndex={-1}
      // The site's page rhythm (as on Security, FAQ, Privacy), and at least a screen tall below the header so
      // the footer doesn't peek up under this short page.
      className="flex min-h-[calc(100svh-4.75rem)] flex-1 justify-center px-5 pt-16 pb-20 lg:pt-24 lg:pb-28"
    >
      <div className="w-full max-w-[66rem]">
        {checkout === "canceled" ? (
          <FormMessage tone="notice" className="mx-auto mb-6 max-w-[40rem]">
            Checkout canceled. You haven&rsquo;t been charged.
          </FormMessage>
        ) : null}

        <PlanCard plan={plan} usage={usagePriceId() !== null} isSignedIn={isSignedIn} />

        <p className="mt-7 text-center font-mono text-[12px] leading-relaxed text-ink-mute">
          Questions?{" "}
          <a href={BOOKING_URL} className={authLinkClass}>
            Book a demo
          </a>
        </p>
      </div>
    </main>
  );
}
