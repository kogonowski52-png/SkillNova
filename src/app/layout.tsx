import type { Metadata } from "next";
import "./fonts.css";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { meta, siteUrl, structuredData } from "@/lib/seo";
import "./globals.css";

export const metadata: Metadata = {
  ...meta(
    "SkillNova – Akademia Kompetencji Online",
    "Rozwijaj praktyczne kompetencje zawodowe. Poznaj katalog SkillNova i skorzystaj z bezpłatnej lekcji próbnej.",
    "/",
  ),
  metadataBase: siteUrl,
  title: {
    default: "SkillNova – Akademia Kompetencji Online",
    template: "%s | SkillNova",
  },
};

export default function RootLayout({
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
              name: "SkillNova",
              url: siteUrl.origin,
              logo: new URL("/icon.svg", siteUrl).href,
            }),
          }}
        />
        <SiteHeader />
        <main id="tresc">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
