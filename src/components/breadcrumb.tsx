import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { siteUrl, structuredData } from "@/lib/seo";

export function Breadcrumb({
  items,
  jsonLd = true,
}: {
  items: ReadonlyArray<readonly [string, string]>;
  jsonLd?: boolean;
}) {
  const links = [["Start", "/"], ...items];
  return (
    <nav className="breadcrumb" aria-label="Ścieżka nawigacji">
      <ol>
        {links.map(([label, href], index) => (
          <li key={href}>
            {index > 0 && <ChevronRight size={14} aria-hidden="true" />}
            {index === links.length - 1 ? (
              <span aria-current="page">{label}</span>
            ) : (
              <Link href={href}>{label}</Link>
            )}
          </li>
        ))}
      </ol>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: structuredData({
              "@context": "https://schema.org",
              "@type": "BreadcrumbList",
              itemListElement: links.map(([name, path], index) => ({
                "@type": "ListItem",
                position: index + 1,
                name,
                item: new URL(path, siteUrl).href,
              })),
            }),
          }}
        />
      )}
    </nav>
  );
}
