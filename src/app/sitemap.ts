import type { MetadataRoute } from "next";
import { getCatalog } from "@/lib/catalog";
import { articles } from "@/data/editorial";
import { siteIndexable, siteUrl } from "@/lib/seo";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!siteIndexable) return [];
  const { published: publishedCourses } = await getCatalog();
  return [
    "/",
    "/kursy",
    "/blog",
    "/akademia",
    ...articles.map((article) => `/blog/${article.slug}`),
    ...publishedCourses.map((course) => `/kursy/${course.slug}`),
  ].map((path) => ({ url: new URL(path, siteUrl).href }));
}
