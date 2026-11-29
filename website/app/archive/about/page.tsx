import type { Metadata } from "next";
import { ArchiveShell } from "@/components/archive/shell";
import { currentAuthor } from "@/lib/archive/owners";
import { archiveBase } from "@/lib/archive/paths";

export const metadata: Metadata = { title: "About", alternates: { canonical: "/about" } };

export default async function AboutPage() {
  const [owner, base] = await Promise.all([currentAuthor(), archiveBase()]);
  return (
    <ArchiveShell base={base} active="about" owner={!!owner} label="About">
      <div className="flex max-w-[620px] flex-col gap-[1em] text-[18px] leading-[1.5] text-white">
        <p>A collection of writings</p>
      </div>
    </ArchiveShell>
  );
}
