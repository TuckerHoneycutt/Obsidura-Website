import type { Metadata } from "next";
import { ArchiveShell } from "@/components/archive/shell";
import { currentAuthor } from "@/lib/archive/owners";
import { archiveBase } from "@/lib/archive/paths";

export const metadata: Metadata = { title: "About", alternates: { canonical: "/about" } };

// Placeholder text until the authors write their own.
export default async function AboutPage() {
  const [owner, base] = await Promise.all([currentAuthor(), archiveBase()]);
  return (
    <ArchiveShell base={base} active="about" owner={!!owner} label="About">
      <div className="flex max-w-[620px] flex-col gap-[1em] text-[18px] leading-[1.5] text-white">
        <p>The Obsidura Archive collects writings by the people building Obsidura.</p>
        <p>Entries are numbered in the order they are published, and each is signed by its author.</p>
      </div>
    </ArchiveShell>
  );
}
