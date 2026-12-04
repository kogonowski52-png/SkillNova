import { platformSettings } from "@/lib/website";
import { brand } from "@/data/brand";
import type { Metadata } from "next";
import "./fonts.css";
import { meta, siteUrl, structuredData } from "@/lib/seo";
import "./globals.css";
import "./experience.css";
import "./account.css";
import "./assessment.css";
import "./commerce.css";

export const dynamic = "force-dynamic";

const baseMetadata: Metadata = {
  ...meta(
    `${brand.name} – ${brand.subtitle}`,
    `${brand.tagline} Przeglądaj praktyczne kursy i skorzystaj z bezpłatnej lekcji próbnej.`,
    "/",
  ),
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
    ...(current.favicon ? { icons: { icon: current.favicon } } : {}),
  };
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pl">
      <head>
        {["plus-jakarta-sans", "manrope"].flatMap((font) =>
          ["latin", "latin-ext"].map((subset) => {
            const href = `/fonts/${font}-${subset}-wght-normal.woff2`;
            return (
              <link
                rel="preload"
                key={href}
                href={href}
                as="font"
                type="font/woff2"
                crossOrigin="anonymous"
              />
            );
          }),
        )}
      </head>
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
