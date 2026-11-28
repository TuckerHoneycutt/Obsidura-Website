import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { safeNext } from "@/components/auth/next-path";
import { SignupForm } from "@/components/auth/signup-form";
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

  return <SignupForm next={next} />;
}
