import { platformSettings } from "@/lib/website";
import { brand } from "@/data/brand";
import type { Metadata } from "next";
import "./fonts.css";
import {
  indexingEnabled,
  searchConsoleVerification,
  siteUrl,
  structuredData,
} from "@/lib/seo";
import "./globals.css";
import "./experience.css";
import "./account.css";
import "./assessment.css";
import "./commerce.css";

export const dynamic = "force-dynamic";

const baseMetadata: Metadata = {
  robots: { index: indexingEnabled(), follow: true },
  metadataBase: siteUrl,
  title: {
    default: `${brand.name} – ${brand.subtitle}`,
    template: `%s | ${brand.name}`,
  },
};

export async function generateMetadata(): Promise<Metadata> {
  const { brand: current } = await platformSettings();
  return {
    ...baseMetadata,
    verification: { google: searchConsoleVerification() },
    ...(current.favicon ? { icons: { icon: current.favicon } } : {}),
  };
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pl">
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: structuredData({
              "@context": "https://schema.org",
              "@type": "Organization",
              name: brand.name,
              slogan: brand.tagline,
              url: siteUrl.origin,
              logo: new URL("/brand/mark.svg", siteUrl).href,
            }),
          }}
        />
        {children}
      </body>
    </html>
  );
}
