import { z } from "zod";
import { authoredQuestion } from "@/domain/assessment";
import { lmsSlug } from "@/domain/learning";

const short = z.string().trim().min(1).max(220);
const version = z.string().regex(/^\d{1,6}\.\d{1,6}\.\d{1,6}$/);
const code = z.string().regex(/^[a-z0-9][a-z0-9-]{0,80}$/);
const https = z.url().refine((value) => value.startsWith("https://"));
export const zipLimit = 40 * 1024 * 1024;
export const expandedLimit = 96 * 1024 * 1024;
export const entryLimit = 25 * 1024 * 1024;
export const zipCountLimit = 800;
export const works = [
  "tekst",
  "wideo",
  "pdf",
  "cwiczenia",
  "quiz",
  "pliki",
  "audio",
] as const;
export const assetFormats = [
  "pdf",
  "xlsx",
  "docx",
  "pptx",
  "csv",
  "txt",
  "zip",
  "png",
  "jpg",
  "jpeg",
  "webp",
  "mp3",
  "mp4",
] as const;
export type AssetExtension = (typeof assetFormats)[number];

export function safePackagePath(path: string) {
  return (
    path.length <= 220 &&
    /^[a-zA-Z0-9][a-zA-Z0-9._/-]*$/.test(path) &&
    !path
      .split("/")
      .some(
        (part) =>
          !part || part === "." || part === ".." || part.startsWith("."),
      )
  );
}
export const packagePath = z
  .string()
  .refine(safePackagePath, "Niedozwolona ścieżka w paczce.");
export const sourceSchema = z
  .object({
    code,
    title: short,
    publisher: short,
    kind: z.enum(["documentation", "original", "reference", "license"]),
    url: https,
    accessed: z.iso.date().optional(),
    checked: z.iso.date().optional(),
    software: short.optional(),
    license: short.optional(),
    lessons: z.array(lmsSlug).max(120).default([]),
  })
  .strict();
export const packageManifest = z
  .object({
    format: z.literal("kursavio.course/1"),
    packageId: z.uuid(),
    courseId: z.string().regex(/^SN-\d{3,15}$/),
    slug: lmsSlug,
    version,
    sourceVersion: version.optional(),
    preparedAt: z.iso.datetime(),
    requires: z
      .array(z.enum(["lms-blocks-v1", "assessments-v1", "private-storage"]))
      .min(1)
      .max(3),
    provenance: short,
    files: z
      .array(
        z
          .object({
            path: packagePath,
            bytes: z.number().int().positive().max(entryLimit),
            sha256: z.string().regex(/^[a-f0-9]{64}$/),
          })
          .strict(),
      )
      .min(3)
      .max(zipCountLimit - 1),
  })
  .strict();
export const courseMetadata = z
  .object({
    title: short,
    category: lmsSlug,
    subject: short,
    level: z.enum(["podstawowy", "sredni", "zaawansowany"]),
    summary: z.string().trim().min(1).max(500),
    description: z.string().trim().min(1).max(15000),
    goals: z.array(short).min(1).max(40),
    audience: z.array(short).min(1).max(40),
    prerequisites: z.array(short).max(40),
    tags: z.array(short).max(30).default([]),
    formats: z.array(z.enum(works)).min(1).max(7),
    minutes: z.number().int().min(1).max(30000),
    certificate: z.boolean(),
    expertReview: z.boolean(),
    cover: z
      .object({
        asset: lmsSlug.optional(),
        art: z.number().int().min(0).max(15),
        variant: z.number().int().min(0).max(9),
      })
      .strict(),
    seo: z
      .object({
        title: z.string().trim().min(1).max(180),
        description: z.string().trim().min(1).max(400),
      })
      .strict(),
    plannedPrice: z.number().int().min(1).max(100000000).optional(),
  })
  .strict();
export const curriculumSchema = z
  .object({
    modules: z
      .array(
        z
          .object({
            title: short,
            lessons: z
              .array(
                z
                  .object({
                    slug: lmsSlug,
                    title: short,
                    content: packagePath,
                    minutes: z.number().int().min(1).max(600),
                    required: z.boolean(),
                    format: z.enum(["reading", "practice", "audio", "video"]),
                  })
                  .strict(),
              )
              .min(1)
              .max(120),
          })
          .strict(),
      )
      .min(1)
      .max(100),
    materials: z
      .array(
        z
          .object({
            code,
            path: packagePath,
            lesson: lmsSlug,
            title: short,
            description: z.string().max(2000).optional(),
            fileVersion: version,
            kind: z.enum(["pdf", "exercise", "audio", "video", "attachment"]),
            license: short.optional(),
            author: short.optional(),
            source: code.optional(),
          })
          .strict(),
      )
      .max(400),
  })
  .strict();
export const examConfig = z
  .object({
    slug: lmsSlug,
    kind: z.enum(["lesson", "module", "knowledge", "final"]),
    title: short,
    summary: z.string().trim().min(1).max(1200),
    module: z.number().int().min(1).max(100).optional(),
    lesson: lmsSlug.optional(),
    count: z.number().int().min(1).max(80),
    pass: z.number().int().min(1).max(100),
    minutes: z.number().int().min(1).max(240).optional(),
    attempts: z.number().int().min(1).max(100).optional(),
    cooldown: z.number().int().min(0).max(10080).default(0),
    difficulties: z.array(z.number().int().min(1).max(3)).min(1).max(3),
    minimums: z
      .record(
        z.string().regex(/^[1-9][0-9]{0,2}$/),
        z.number().int().positive().max(80),
      )
      .default({}),
    requiresLessons: z.boolean().default(false),
    requiredQuiz: z.boolean().default(false),
    reveal: z.boolean().default(false),
    certificate: z.boolean().default(false),
  })
  .strict()
  .superRefine((entry, context) => {
    const valid =
      (entry.kind === "lesson" && entry.lesson && entry.module) ||
      (entry.kind === "module" && entry.module && !entry.lesson) ||
      (["knowledge", "final"].includes(entry.kind) &&
        !entry.lesson &&
        !entry.module);
    if (
      !valid ||
      (entry.kind === "final" && (entry.reveal || entry.requiredQuiz)) ||
      (entry.certificate && (entry.kind !== "final" || !entry.requiresLessons))
    )
      context.addIssue({
        code: "custom",
        message: "Niespójne przypisanie lub zasady egzaminu.",
      });
  });
export const packageAssessments = z
  .object({
    banks: z
      .array(
        z
          .object({
            title: short,
            questions: z.array(authoredQuestion).min(1).max(300),
            exams: z.array(examConfig).min(1).max(20),
          })
          .strict(),
      )
      .max(20),
    certificate: z
      .object({
        competencies: z.array(short).min(1).max(5),
        estimated: z.number().int().positive().max(30000).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();
export type CourseManifest = z.infer<typeof packageManifest>;
export type CourseMetadata = z.infer<typeof courseMetadata>;
export type Curriculum = z.infer<typeof curriculumSchema>;
export type CourseSource = z.infer<typeof sourceSchema>;
export type AssessmentsPackage = z.infer<typeof packageAssessments>;
