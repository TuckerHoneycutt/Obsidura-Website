/** The journal's categories (right-hand column). Owners pick one per entry. */
export const CATEGORIES = [
  { slug: "company", label: "Company" },
  { slug: "product", label: "Product" },
  { slug: "engineering", label: "Engineering" },
  { slug: "notes", label: "Notes" },
] as const;

export type CategorySlug = (typeof CATEGORIES)[number]["slug"];

export function getCategory(slug: string | undefined) {
  return CATEGORIES.find((c) => c.slug === slug);
}
