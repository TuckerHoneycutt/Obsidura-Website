import type { Metadata } from "next";
import { UnsubscribeForm } from "./form";

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false } };

/** Where the Unsubscribe link in each new-entry email leads: the button and nothing else. */
export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const raw = (await searchParams).token;
  const token = (Array.isArray(raw) ? raw[0] : raw) ?? "";
  return (
    <main id="content" tabIndex={-1} className="flex min-h-svh flex-1 items-center justify-center p-[30px] outline-none">
      <UnsubscribeForm token={token} />
    </main>
  );
}
