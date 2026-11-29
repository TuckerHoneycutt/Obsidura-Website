import type { Metadata } from "next";

export const metadata: Metadata = {
  metadataBase: new URL("https://archive.obsidura.com"),
  title: { default: "Obsidura Archive", template: "%s — Obsidura Archive" },
  description: "Writings from Obsidura, numbered in the order they were published.",
  openGraph: { siteName: "Obsidura Archive", type: "website" },
};

/** The archive's own frame: black, white type, nothing from the marketing site around it. */
export default function ArchiveLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className="font-display flex min-h-svh flex-1 flex-col bg-black text-white">{children}</div>;
}
