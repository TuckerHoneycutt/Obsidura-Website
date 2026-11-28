import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { safeNext } from "@/components/auth/next-path";
import { getSessionUser } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Log in - Obsidura",
  robots: { index: false, follow: false },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const next = safeNext((await searchParams).next);

  const user = await getSessionUser();
  if (user?.emailVerifiedAt) redirect(next);

  return <LoginForm next={next} />;
}
