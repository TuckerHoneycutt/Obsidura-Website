import { HomeVariant, variantMetadata } from "@/components/home/home-variant";

// Headline color comparison 1 of 2: #F0F0F0.
export const metadata = { ...variantMetadata, title: "Obsidura | Version 1" };

export default function Version1() {
  return <HomeVariant headlineColor="#F0F0F0" />;
}
