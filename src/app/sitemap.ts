import type { MetadataRoute } from "next";
import { z } from "zod";
import { articleTopic } from "@/data/blog-topics";
import { getCatalog } from "@/lib/catalog";
import { courseIndexable, indexingEnabled, siteUrl } from "@/lib/seo";
import { publicDatabase } from "@/lib/supabase/server";
import { getArticles, publicContent } from "@/lib/website";

export const dynamic = "force-dynamic";

const flags = z.record(
  z.string(),
  z.object({
    canonical: z.string().optional(),
    index: z.boolean().optional(),
  }),
);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!indexingEnabled()) return [];
  const [catalog, articles, policies] = await Promise.all([
    getCatalog(),
    getArticles(),
    publicContent("policy"),
  ]);
  const topics = new Set(
    articles.flatMap(({ category }) => articleTopic(category)?.slug ?? []),
  );
  const candidates = new Map<string, string | undefined>([
    ["/", undefined],
    ["/blog", undefined],
    ["/akademia", undefined],
    ...Array.from(topics, (topic): [string, undefined] => [
      `/blog/kategorie/${topic}`,
      undefined,
    ]),
    ...articles.map((article): [string, string | undefined] => [
      `/blog/${article.slug}`,
      article.updated,
    ]),
    ...policies
      .filter(
        (entry) =>
          entry.active &&
          !entry.archived &&
          z
            .object({
              title: z.string(),
              body: z.string(),
            })
            .safeParse(entry.data).success,
      )
      .map((entry): [string, string | undefined] => [
        `/informacje/${entry.slug}`,
        entry.date ?? undefined,
      ]),
  ]);
  if (catalog.mode !== "unavailable") candidates.set("/kursy", undefined);
  for (const category of new Set(
    catalog.courses.map(({ category }) => category),
  )) {
    candidates.set(`/kategorie/${category}`, undefined);
  }
  for (const course of catalog.published.filter(courseIndexable)) {
    candidates.set(`/kursy/${course.slug}`, course.publishedAt ?? undefined);
  }

  const paths = [...candidates.keys()];
  const database = publicDatabase();
  const sitemapEntries: MetadataRoute.Sitemap = [];
  for (let offset = 0; offset < paths.length; offset += 250) {
    const targets = paths.slice(offset, offset + 250);
    const response = await database?.rpc("website_sitemap_flags", { targets });
    const parsed = flags.safeParse(response?.data ?? (database ? null : {}));
    if (!parsed.success) continue;
    for (const path of targets) {
      const override = parsed.data[path];
      if (
        override?.index === false ||
        (override?.canonical && override.canonical !== path)
      )
        continue;
      const updated = candidates.get(path);
      sitemapEntries.push({
        url: new URL(path, siteUrl).href,
        ...(updated && Number.isFinite(Date.parse(updated))
          ? { lastModified: updated }
          : {}),
      });
    }
  }
  return sitemapEntries;
}
