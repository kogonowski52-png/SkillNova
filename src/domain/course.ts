import { z } from "zod";
import { categories } from "../data/categories";

export const levels = {
  podstawowy: "Podstawowy",
  sredni: "Średniozaawansowany",
  zaawansowany: "Zaawansowany",
} as const;

export const formats = {
  tekst: "Lekcje tekstowe",
  wideo: "Wideo",
  pdf: "Podręcznik PDF",
  cwiczenia: "Ćwiczenia",
  quiz: "Quizy",
  pliki: "Pliki do pobrania",
  audio: "Audio",
} as const;

export const availability = {
  coming_soon: "W przygotowaniu",
  published: "Opublikowane",
} as const;

export const slugSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const name = z.string().trim().min(1);
export const courseSchema = z
  .object({
    id: z.string().regex(/^SN-\d{3,}$/),
    slug: slugSchema,
    title: name,
    summary: name,
    description: name,
    category: z.enum(categories.map(({ id }) => id)),
    subject: name,
    level: z.enum(["podstawowy", "sredni", "zaawansowany"]),
    price: z.number().int().nonnegative(),
    goals: z.array(name).min(1),
    audience: z.array(name).min(1),
    prerequisites: z.array(name),
    modules: z
      .array(z.object({ title: name, lessons: z.array(name).min(1) }))
      .min(1),
    moduleCount: z.number().int().positive(),
    lessonCount: z.number().int().positive(),
    minutes: z.number().int().positive(),
    formats: z
      .array(
        z.enum([
          "tekst",
          "wideo",
          "pdf",
          "cwiczenia",
          "quiz",
          "pliki",
          "audio",
        ]),
      )
      .min(1),
    cover: z.object({
      art: z.number().int().min(0).max(15),
      variant: z.number().int().min(0).max(9),
      asset: z
        .string()
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
        .optional(),
    }),
    tags: z.array(name),
    seo: z.object({ title: name, description: name }),
    status: z.enum(["draft", "coming_soon", "published"]),
    version: z.string().regex(/^\d+\.\d+\.\d+$/),
    certificate: z.boolean(),
    expertReview: z.boolean(),
    publishedAt: z.iso.date().optional(),
  })
  .strict()
  .superRefine((course, ctx) => {
    const category = categories.find(({ id }) => id === course.category);
    if (
      !category ||
      !category.subjects.some((subject) => subject === course.subject)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["subject"],
        message: "Podkategoria musi należeć do kategorii kursu.",
      });
    }
    if (
      course.moduleCount !== course.modules.length ||
      course.lessonCount !==
        course.modules.reduce(
          (total, module) => total + module.lessons.length,
          0,
        )
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["modules"],
        message: "Liczby modułów i lekcji muszą zgadzać się z programem.",
      });
    }
    if (
      course.status === "published" &&
      (!course.publishedAt || course.expertReview)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["status"],
        message: "Publikacja wymaga daty i zakończenia wymaganej recenzji.",
      });
    }
  });

export const catalogSchema = z
  .array(courseSchema)
  .superRefine((courses, ctx) => {
    const ids = new Set<string>();
    const slugs = new Set<string>();
    courses.forEach((course, index) => {
      for (const [field, entries] of [
        ["id", ids],
        ["slug", slugs],
      ] as const) {
        if (entries.has(course[field])) {
          ctx.addIssue({
            code: "custom",
            path: [index, field],
            message: "Wartość musi być unikalna.",
          });
        }
        entries.add(course[field]);
      }
    });
  });

export type Course = z.infer<typeof courseSchema>;

export function priceLabel(grosze: number) {
  return new Intl.NumberFormat("pl-PL", {
    style: "currency",
    currency: "PLN",
    ...(grosze % 100 === 0 && { maximumFractionDigits: 0 }),
  }).format(grosze / 100);
}

export function duration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours ? `${hours} godz.` : "", rest ? `${rest} min` : ""]
    .filter(Boolean)
    .join(" ");
}

export function isPublic(course: Course) {
  return course.status !== "draft";
}

export function courseCountLabel(count: number) {
  const forms = {
    one: "kurs",
    few: "kursy",
    many: "kursów",
    other: "kursu",
  } as const;
  const form = new Intl.PluralRules("pl").select(count);
  return `${count} ${form in forms ? forms[form as keyof typeof forms] : forms.other}`;
}
