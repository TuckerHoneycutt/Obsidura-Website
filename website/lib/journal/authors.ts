/** The journal's fixed authors. Each has its own section at /journal/<slug>. */
export const AUTHORS = [
  { slug: "jarrett-ceo", name: "Jarrett", role: "CEO" },
  { slug: "jarrett-cto", name: "Jarrett", role: "CTO" },
  { slug: "tucker", name: "Tucker", role: "CPO" },
] as const;

export type AuthorSlug = (typeof AUTHORS)[number]["slug"];
export type Author = (typeof AUTHORS)[number];

export function getAuthor(slug: string): Author | undefined {
  return AUTHORS.find((a) => a.slug === slug);
}

export const authorLabel = (a: Author) => `${a.name} (${a.role})`;
