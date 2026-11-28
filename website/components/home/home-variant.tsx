import type { Metadata } from "next";
import { FilmPoints } from "@/components/home/film-points";
import { Lead } from "@/components/home/lead";

/** Search engines skip the comparison pages; they're only for sharing. */
export const variantMetadata: Metadata = { robots: { index: false, follow: false } };

/** The homepage with the headline in one comparison color (/version1, /version2). */
export function HomeVariant({ headlineColor }: { headlineColor: string }) {
  return (
    <main id="content" tabIndex={-1} className="flex-1">
      <Lead next="#account" headlineColor={headlineColor} />
      <section id="account" className="scroll-mt-16 px-5 pb-28 md:scroll-mt-20 md:pb-40">
        <FilmPoints />
      </section>
    </main>
  );
}
