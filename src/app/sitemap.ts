import type { MetadataRoute } from "next";
import { publishedCourses } from "@/data/catalog";
import { articles } from "@/data/editorial";
import { siteIndexable, siteUrl } from "@/lib/seo";
export default function sitemap(): MetadataRoute.Sitemap {
  if (!siteIndexable) return [];
  return [
    "/",
    "/kursy",
    "/blog",
    "/akademia",
    ...articles.map((article) => `/blog/${article.slug}`),
    ...publishedCourses.map((course) => `/kursy/${course.slug}`),
  ].map((path) => ({ url: new URL(path, siteUrl).href }));
}
