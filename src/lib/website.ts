import "server-only";
import { cache } from "react";
import { permanentRedirect } from "next/navigation";
import { articles as defaults } from "@/data/editorial";
import { publicDatabase } from "@/lib/supabase/server";
import { meta, pathRequiresNoIndex } from "@/lib/seo";
import { z } from "zod";

export const asset = z
  .string()
  .regex(/^\/images\/[a-zA-Z0-9._/-]+\.(?:png|jpe?g|webp|avif)$/)
  .refine((value) => !/(?:^|\/)\.\.?(?:\/|$)/.test(value));
const internalLink = z
  .string()
  .regex(/^\/(?:[a-z0-9-]+\/)*[a-z0-9-]*$/)
  .refine(
    (value) =>
      !/^\/(administracja|panel|konto|auth|podejscia|nauka|certyfikaty|materialy)(\/|$)/.test(
        value,
      ),
  );
const pairs = z.array(z.tuple([z.string(), z.string()]));
const homeSchema = z
  .object({
    headline: z.string(),
    description: z.string(),
    image: asset,
    primary_label: z.string(),
    primary_href: internalLink,
    secondary_label: z.string(),
    secondary_href: internalLink,
    courses: z.array(z.string()),
    categories: z.array(z.string()),
    bundles: z.array(z.string()),
    paths: z.array(z.string()),
    benefits: pairs,
    faq: pairs,
    notice: z.string(),
    email: z.email(),
    footer: z.string(),
  })
  .partial();
export type HomeSettings = z.infer<typeof homeSchema>;
const blogSchema = z.object({
  title: z.string(),
  description: z.string(),
  category: z.string(),
  minutes: z.number().int().positive(),
  art: z.number().int().min(0).max(15).optional(),
  image: asset.optional(),
  tags: z.array(z.string()).optional(),
  updated: z.iso.date().optional(),
  sources: z
    .array(
      z.tuple([
        z.string().min(1),
        z
          .url({ protocol: /^https$/, hostname: z.regexes.domain })
          .refine((value) => {
            const url = new URL(value);
            return !url.username && !url.password;
          }),
      ]),
    )
    .max(15)
    .optional(),
  related_courses: z
    .array(z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/))
    .max(8)
    .optional(),
  sections: pairs,
  seo_title: z.string().optional(),
  seo_description: z.string().optional(),
});
const entry = z.object({
  slug: z.string(),
  archived: z.boolean(),
  active: z.boolean(),
  data: z.unknown(),
  date: z.string().nullable(),
});
export const publicContent = cache(async (kind: string, target?: string) => {
  const response = await publicDatabase()?.rpc("website_public", {
    content_kind: kind,
    ...(target ? { target } : {}),
  });
  const parsed = z.array(entry).safeParse(response?.data);
  return parsed.success ? parsed.data : [];
});
export const getHomepage = cache(async (): Promise<HomeSettings> => {
  const [published] = await publicContent("home", "home");
  const parsed = homeSchema.safeParse(published?.data);
  return parsed.success ? parsed.data : {};
});
export type PublicArticle = {
  slug: string;
  title: string;
  description: string;
  category: string;
  minutes: number;
  image: number;
  imagePath?: string;
  sections: readonly (readonly [string, string])[];
  seoTitle?: string;
  seoDescription?: string;
  tags?: string[];
  updated?: string;
  sources?: readonly (readonly [string, string])[];
  relatedCourses?: string[];
};
export const getArticles = cache(async (): Promise<PublicArticle[]> => {
  const saved = await publicContent("blog");
  const records = new Map<string, PublicArticle>(
    defaults.map((article) => [
      article.slug,
      {
        ...article,
        sections: article.sections.map(
          ([title, text]) => [title, text] as const,
        ),
      },
    ]),
  );
  for (const row of saved) {
    if (row.archived) {
      records.delete(row.slug);
      continue;
    }
    const parsed = blogSchema.safeParse(row.data);
    if (!row.active || !parsed.success) continue;
    const value = parsed.data;
    records.set(row.slug, {
      slug: row.slug,
      title: value.title,
      description: value.description,
      category: value.category,
      minutes: value.minutes,
      image: value.art ?? records.get(row.slug)?.image ?? 0,
      imagePath: value.image,
      sections: value.sections,
      seoTitle: value.seo_title,
      seoDescription: value.seo_description,
      tags: value.tags,
      updated: value.updated ?? row.date ?? undefined,
      sources: value.sources,
      relatedCourses: value.related_courses,
    });
  }
  return [...records.values()];
});
const seoSchema = z.object({
  path: internalLink,
  title: z.string(),
  description: z.string(),
  image: asset.optional(),
  canonical: internalLink.optional(),
  index: z.boolean().optional(),
});
export const getSeo = cache(async (path: string) => {
  const result = await publicDatabase()?.rpc("website_seo", { path });
  const parsed = seoSchema.safeParse(result?.data);
  return parsed.success ? parsed.data : null;
});
export async function pageMeta(
  title: string,
  description: string,
  path: string,
  options: Parameters<typeof meta>[3] = {},
) {
  const override = await getSeo(path);
  const canonical =
    options.canonical === undefined ? override?.canonical : options.canonical;
  return meta(
    override?.title ?? title,
    override?.description ?? description,
    path,
    {
      ...options,
      index: options.index !== false && override?.index !== false,
      canonical:
        canonical && pathRequiresNoIndex(canonical) ? undefined : canonical,
      image: override?.image ?? options.image,
    },
  );
}
export async function redirectOldPath(path: string) {
  const result = await publicDatabase()?.rpc("website_redirect", { path });
  const target = internalLink.safeParse(result?.data);
  if (target.success && target.data !== path) permanentRedirect(target.data);
}
const settingsSchema = z.object({
  registration: z.boolean(),
  brand: z
    .object({
      name: z.string(),
      tagline: z.string(),
      logo: asset,
      favicon: asset,
      contact: z.email(),
    })
    .partial(),
});
export const platformSettings = cache(async () => {
  const data = await publicDatabase()?.rpc("platform_public_settings");
  const result = settingsSchema.safeParse(data?.data);
  return result.success ? result.data : { registration: true, brand: {} };
});
