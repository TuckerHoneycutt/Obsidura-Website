import type { Metadata } from "next";
import { safeNext } from "@/components/auth/next-path";
import { ResetForm } from "@/components/auth/reset-form";

export const metadata: Metadata = {
  title: "Reset your password - Obsidura",
  robots: { index: false, follow: false },
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  // Where to go once the new password is set: the page that asked for a login (e.g. the archive's editor).
  return <ResetForm next={safeNext((await searchParams).next)} />;
}
