import { brand } from "@/data/brand";
import type { Metadata } from "next";
export const siteUrl = new URL(brand.origin);

export function indexingEnabled(value = process.env.SITE_INDEXABLE) {
  return value === "true";
}

export function searchConsoleVerification() {
  const token = process.env.KURSAVIO_GOOGLE_SITE_VERIFICATION ?? "";
  return indexingEnabled() && /^[A-Za-z0-9_-]{10,150}$/.test(token)
    ? token
    : undefined;
}

export function courseIndexable(course: { status: string; slug: string }) {
  return (
    course.status === "published" && !course.slug.startsWith("test-sprzedazy-")
  );
}

export function pathRequiresNoIndex(path: string) {
  return /^\/(administracja|panel(?:-demo)?|konto|auth|api|podejscia|nauka|egzaminy|certyfikaty|materialy|weryfikacja|koszyk|zamowienie|platnosc-[a-z]+|ulubione|logowanie|rejestracja|reset-hasla|zapomniane-haslo|newsletter|kampanie)(?:\/|$)/.test(
    path,
  );
}

export function meta(
  title: string,
  description: string,
  path: string,
  options: {
    index?: boolean;
    image?: string;
    type?: "website" | "article";
    canonical?: string | false;
    publishedTime?: string;
    modifiedTime?: string;
  } = {},
): Metadata {
  const canonical = options.canonical ?? path;
  const image = options.image ?? brand.socialImage;
  return {
    title,
    description,
    alternates: canonical === false ? null : { canonical },
    robots: {
      index:
        indexingEnabled() &&
        options.index !== false &&
        !pathRequiresNoIndex(path),
      follow: true,
    },
    openGraph: {
      title,
      description,
      url: canonical === false ? path : canonical,
      locale: "pl_PL",
      siteName: brand.name,
      type: options.type ?? "website",
      images: [{ url: image }],
      ...(options.type === "article" && {
        publishedTime: options.publishedTime,
        modifiedTime: options.modifiedTime,
      }),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}

export function structuredData(value: object) {
  return JSON.stringify(value).replaceAll("<", "\\u003c");
}
