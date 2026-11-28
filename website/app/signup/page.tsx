import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { safeNext } from "@/components/auth/next-path";
import Link from "next/link";
import { cardLinkClass, Logo } from "@/components/auth/auth-card";
import { withNext } from "@/components/auth/next-path";
import { SignupForm } from "@/components/auth/signup-form";
import { loadDisplayPrice } from "@/lib/billing/display-price";
import { getSessionUser } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Create an account - Obsidura",
  robots: { index: false, follow: false },
};

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const next = safeNext((await searchParams).next);

  const user = await getSessionUser();
  if (user?.emailVerifiedAt) redirect(next);

  const plan = await loadDisplayPrice();

  // The left column of the pricing card: what you're signing up for, then the way back to logging in.
  const aside = (
    <>
      <div>
        <Logo />
        <p className="mt-3 text-[20px] leading-snug font-semibold text-ink">Pantheon Engine</p>
        <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">
          Intelligent apps on your own Pantheon deployment.
        </p>
      </div>
      <div className="flex flex-col gap-5 lg:mt-auto">
        <p className="text-ink">
          <span className="text-[32px] font-semibold tracking-tight">{plan.price}</span>{" "}
          <span className="text-[14px] text-ink-mute">/ {plan.interval}</span>
        </p>
        <p className="text-[14px] text-ink-mute">
          Already have an account?{" "}
          <Link href={withNext("/login", next)} className={cardLinkClass}>
            Log in
          </Link>
        </p>
      </div>
    </>
  );

  return <SignupForm next={next} aside={aside} />;
}
