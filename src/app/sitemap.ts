import type { MetadataRoute } from "next";
import { getCatalog } from "@/lib/catalog";
import { getArticles, getSeo } from "@/lib/website";
import { siteIndexable, siteUrl } from "@/lib/seo";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!siteIndexable) return [];
  const [{ published: publishedCourses }, articles] = await Promise.all([
    getCatalog(),
    getArticles(),
  ]);
  const paths = [
    "/",
    "/kursy",
    "/blog",
    "/akademia",
    ...articles.map((article) => `/blog/${article.slug}`),
    ...publishedCourses
      .filter((course) => !course.slug.startsWith("test-sprzedazy-"))
      .map((course) => `/kursy/${course.slug}`),
  ];
  const overrides = await Promise.all(paths.map((path) => getSeo(path)));
  return paths.flatMap((path, index) =>
    overrides[index]?.index === false ||
    (overrides[index]?.canonical && overrides[index].canonical !== path)
      ? []
      : [{ url: new URL(path, siteUrl).href }],
  );
}
