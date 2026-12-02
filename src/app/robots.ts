import type { MetadataRoute } from "next";
import { siteIndexable, siteUrl } from "@/lib/seo";
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    ...(siteIndexable && { sitemap: new URL("/sitemap.xml", siteUrl).href }),
  };
}
