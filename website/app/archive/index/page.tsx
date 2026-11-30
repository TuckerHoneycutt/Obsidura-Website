import type { Metadata } from "next";
import Link from "next/link";
import { Brand, hoverLine, labelClass } from "@/components/archive/shell";
import { getAuthor } from "@/lib/archive/authors";
import { listEntries } from "@/lib/archive/data";
import { When } from "@/components/archive/when";
import { formatNumber } from "@/lib/archive/format";
import { archiveBase, archivePath } from "@/lib/archive/paths";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Index", alternates: { canonical: "/index" } };

// Number, title, author, published: one row per entry, and the same columns for the heading.
const row = "grid grid-cols-[3.5rem_minmax(0,1fr)] gap-x-4 sm:grid-cols-[4.5rem_minmax(0,1fr)_7rem_15.5rem] sm:gap-x-6 sm:px-[6px]";

/** Every entry on one page, as a table of contents. Full width, without the sidebar; Close goes back. */
export default async function IndexPage() {
  const [entries, base] = await Promise.all([listEntries(), archiveBase()]);
  return (
    <div className="mx-auto w-full max-w-[1060px] p-[30px]">
      <Brand base={base} />
      <main id="content" tabIndex={-1} className="mt-[52px] outline-none">
        <div className="flex items-baseline justify-between gap-6">
          <h1 className="text-[36px] leading-[1.05]">Index</h1>
          <Link href={archivePath(base)} className={cn(hoverLine, "text-[17px] text-white")}>
            Close <span aria-hidden>×</span>
          </Link>
        </div>

        <div role="table" aria-label="All entries" className="mt-[44px]">
          <div role="row" className={cn(row, "border-b border-[#666] pb-[16px]")}>
            <span role="columnheader" className={labelClass}>No.</span>
            <span role="columnheader" className={labelClass}>Title</span>
            <span role="columnheader" className={cn(labelClass, "hidden sm:block")}>Author</span>
            <span role="columnheader" className={cn(labelClass, "hidden sm:block")}>Published</span>
          </div>
          {entries.length ? (
            entries.map((e) => (
              <div role="row" key={e.key} className={cn(row, "items-baseline border-b border-[#292929] py-[18px] text-[16px]")}>
                <span role="cell" className="text-[#888]">{formatNumber(e.number)}</span>
                <span role="cell">
                  <Link href={archivePath(base, `/${formatNumber(e.number)}`)} className={cn(hoverLine, e.title ? "text-white" : "text-[#888]")}>
                    {e.title || "Untitled"}
                  </Link>
                  {/* Phones: author and date under the title, where the columns don't fit. */}
                  <span className="mt-1 block text-[14px] text-[#AAA] sm:hidden">
                    {getAuthor(e.author)?.label} — <When date={e.publishedAt.toISOString()} />
                  </span>
                </span>
                <span role="cell" className="hidden text-white sm:block">{getAuthor(e.author)?.label}</span>
                <span role="cell" className="hidden text-[#AAA] sm:block">
                  <When date={e.publishedAt.toISOString()} />
                </span>
              </div>
            ))
          ) : (
            <p className="py-[18px] text-[16px] text-[#AAA] sm:px-[6px]">No writings yet.</p>
          )}
        </div>
      </main>
    </div>
  );
}
