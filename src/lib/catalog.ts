import { cache } from "react";
import { z } from "zod";
import { categories, type Category } from "@/data/categories";
import { publicCourses, featuredCourses, sampleLesson } from "@/data/catalog";
import { bundles, paths, type Offer } from "@/data/offers";
import { pricing } from "@/data/pricing";
import { catalogSchema, slugSchema, type Course } from "@/domain/course";
import type { PublicCatalogReader } from "@/domain/providers";
import { authDatabase, publicDatabase } from "./supabase/server";
import { getAccount } from "./auth/session";
import { demoCatalogEnabled } from "./supabase/config";

const publicImage = z
  .string()
  .regex(/^\/images\/[a-zA-Z0-9._/-]+\.(png|jpe?g|webp|avif)$/)
  .refine((value) => !/(?:^|\/)\.\.?(?:\/|$)/.test(value));
const optionalSeo = z
  .object({ title: z.string().nullish(), description: z.string().nullish() })
  .optional();
const categorySchema = z.object({
  id: slugSchema,
  name: z.string().min(1),
  short: z.string().min(1),
  description: z.string(),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  tint: z.string().regex(/^#[0-9a-f]{6}$/i),
  icon: z.enum(categories.map((c) => c.icon)),
  subjects: z.array(z.string()),
  image: publicImage.nullish(),
  seo: optionalSeo,
});
const offerSchema = z.object({
  slug: slugSchema,
  title: z.string(),
  category: slugSchema,
  art: z.number().int().min(0).max(15),
  price: z.number().int().nonnegative(),
  courses: z.array(z.number().int()),
  hours: z.number(),
  level: z.string(),
  skills: z.array(z.string()),
  description: z.string().optional(),
  image: publicImage.nullish(),
  seo: optionalSeo,
});
const snapshot = z.object({
  categories: z.array(categorySchema),
  courses: catalogSchema,
  featured: z.array(z.string()),
  paths: z.array(offerSchema),
  bundles: z.array(offerSchema),
  premium: z.object({
    "30": z.number().int().nonnegative().optional(),
    "365": z.number().int().nonnegative().optional(),
  }),
});

function catalog(
  mode: "database" | "demo" | "unavailable",
  records: Course[],
  groups: readonly Category[],
  curated: string[],
  pathOffers: Offer[],
  bundleOffers: Offer[],
  premium: { monthly?: number; yearly?: number },
) {
  const byId = Object.assign(
    Object.create(null) as Record<string, Category>,
    Object.fromEntries(groups.map((group) => [group.id, group])),
  );
  const courses = records.filter(
    (course) =>
      course.status !== "draft" &&
      byId[course.category]?.subjects.includes(course.subject),
  );
  return {
    mode,
    courses,
    categories: groups,
    categoryById: byId,
    bundles: bundleOffers,
    paths: pathOffers,
    premium,
    featured: curated.flatMap(
      (id) => courses.find((course) => course.id === id) ?? [],
    ),
    published: courses
      .filter((course) => course.status === "published")
      .sort((left, right) =>
        (right.publishedAt ?? "").localeCompare(left.publishedAt ?? ""),
      ),
  };
}

export const getCatalog = cache(async () => {
  const database = publicDatabase();
  if (database) {
    try {
      const { data, error } = await database.rpc("get_public_catalog");
      if (!error) {
        const parsed = snapshot.parse(data);
        return catalog(
          "database",
          parsed.courses,
          parsed.categories,
          parsed.featured,
          parsed.paths,
          parsed.bundles,
          {
            monthly: parsed.premium["30"],
            yearly: parsed.premium["365"],
          },
        );
      }
    } catch {
      // A broken database never switches the production catalog to static data.
    }
  } else if (demoCatalogEnabled()) {
    return catalog(
      "demo",
      publicCourses,
      categories,
      featuredCourses.map((course) => course.id),
      paths,
      bundles,
      pricing.subscription,
    );
  }
  return catalog("unavailable", [], [], [], [], [], {});
});

export const catalogReader: PublicCatalogReader = {
  async list() {
    return (await getCatalog()).courses;
  },
  async findBySlug(slug) {
    return (
      (await getCatalog()).courses.find((course) => course.slug === slug) ??
      null
    );
  },
};

export async function getPublicSample(slug: string) {
  const database = publicDatabase();
  if (!database) return demoCatalogEnabled() ? sampleLesson(slug) : null;
  const { data, error } = await database.rpc("get_public_sample", {
    course_slug: slug,
  });
  return error ? null : data;
}

export async function getEntitledLesson(slug: string) {
  if (!(await getAccount())) return null;
  const result = await (
    await authDatabase()
  )?.rpc("get_entitled_lesson", { course_slug: slug });
  return result?.error ? null : (result?.data ?? null);
}
