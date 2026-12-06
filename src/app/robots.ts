import type { MetadataRoute } from "next";
import { indexingEnabled, siteUrl } from "@/lib/seo";
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    ...(indexingEnabled() && {
      sitemap: new URL("/sitemap.xml", siteUrl).href,
    }),
  };
}
