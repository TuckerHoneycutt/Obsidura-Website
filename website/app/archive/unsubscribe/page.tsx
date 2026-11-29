import type { Metadata } from "next";
import { ArchiveShell } from "@/components/archive/shell";
import { currentAuthor } from "@/lib/archive/owners";
import { archiveBase } from "@/lib/archive/paths";
import { UnsubscribeForm } from "./form";

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false } };

/** Where the Unsubscribe link in each new-entry email leads. */
export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const raw = (await searchParams).token;
  const token = (Array.isArray(raw) ? raw[0] : raw) ?? "";
  const [owner, base] = await Promise.all([currentAuthor(), archiveBase()]);
  return (
    <ArchiveShell base={base} active={null} owner={!!owner} label="Unsubscribe">
      {token ? (
        <UnsubscribeForm token={token} />
      ) : (
        <p className="text-[18px] leading-[1.5] text-[#999]">Use the Unsubscribe link at the bottom of any new-entry email.</p>
      )}
    </ArchiveShell>
  );
}
