import { HomeVariant, variantMetadata } from "@/components/home/home-variant";

// Headline color comparison 2 of 2: #E5E5E5.
export const metadata = { ...variantMetadata, title: "Obsidura | Version 2" };

export default function Version2() {
  return <HomeVariant headlineColor="#E5E5E5" />;
}
