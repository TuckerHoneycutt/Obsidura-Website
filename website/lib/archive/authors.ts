/**
 * The archive's fixed authors, in order. Each has a page at /author/<slug>, and the account emails listed
 * here (plus any in ARCHIVE_AUTHORS, see owners.ts) are the ones that may write as them.
 */
export const AUTHORS = [
  { slug: "jarrett", label: "Jarrett", emails: ["jarrett@obsidura.com"] },
  { slug: "raphael", label: "Raphael", emails: ["ethan@obsidura.com"] },
] as const;

export type Author = (typeof AUTHORS)[number];

export function getAuthor(slug: string | undefined): Author | undefined {
  return AUTHORS.find((a) => a.slug === slug);
}
