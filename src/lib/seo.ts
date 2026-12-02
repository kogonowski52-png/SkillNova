import type { Metadata } from "next";
import { z } from "zod";

const origin = z
  .url({ protocol: /^https?$/ })
  .parse(process.env.SITE_URL ?? "http://localhost:3000");
export const siteUrl = new URL(origin);
export const siteIndexable = process.env.SITE_INDEXABLE === "true";

export function meta(
  title: string,
  description: string,
  path: string,
  options: {
    index?: boolean;
    image?: string;
    type?: "website" | "article";
  } = {},
): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    robots: { index: siteIndexable && options.index !== false, follow: true },
    openGraph: {
      title,
      description,
      url: path,
      locale: "pl_PL",
      siteName: "SkillNova",
      type: options.type ?? "website",
      images: [{ url: options.image ?? "/images/hero.webp" }],
    },
  };
}

export function structuredData(value: object) {
  return JSON.stringify(value).replaceAll("<", "\\u003c");
}
