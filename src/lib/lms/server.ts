import { cache } from "react";
import { z } from "zod";
import { getAccount } from "@/lib/auth/session";
import { authDatabase } from "@/lib/supabase/server";
import {
  lessonContent,
  lmsSlug,
  lessonKey,
  materialSchema,
  markdownBlocks,
  type LessonKey,
} from "@/domain/learning";

const courseCard = z.object({
  id: z.string(),
  slug: lmsSlug,
  title: z.string(),
  summary: z.string().nullable(),
  cover: z.string().nullable(),
  category: z.string(),
  version: z.string(),
  access: z.enum(["public_sample", "account_free", "paid"]),
  allowed: z.boolean(),
  enrolled: z.boolean(),
  started: z.string().nullable(),
  completed: z.number(),
  total: z.number(),
  activity: z.string().nullable(),
  last: lmsSlug.nullable(),
  next: lmsSlug.nullable(),
});
export type LearningCourse = z.infer<typeof courseCard>;
const outline = courseCard.extend({
  modules: z.array(
    z.object({
      number: z.number(),
      title: z.string(),
      lessons: z.array(
        z.object({
          slug: lmsSlug,
          number: z.number(),
          title: z.string(),
          minutes: z.number(),
          format: z.enum(["reading", "practice", "audio", "video"]),
          available: z.boolean(),
          required: z.boolean(),
          completed: z.boolean(),
        }),
      ),
    }),
  ),
});
export type LearningOutline = z.infer<typeof outline>;
const rawLesson = z.object({
  body: z.unknown(),
  markdown: z.string(),
  note: z.string(),
  revision: z.number(),
  bookmark: z.boolean(),
  materials: z.array(materialSchema),
});
const personal = z.array(
  z.object({
    course: lmsSlug,
    courseTitle: z.string(),
    version: z.string(),
    lesson: lmsSlug,
    title: z.string(),
    kind: z.enum(["note", "bookmark"]),
    body: z.string().nullable(),
    revision: z.number().nullable(),
    updated: z.string(),
    available: z.boolean(),
    key: lessonKey,
  }),
);
export type PersonalEntry = z.infer<typeof personal>[number];

export const getLearningLibrary = cache(async () => {
  if (!(await getAccount())) return { courses: [], unavailable: false };
  const result = await (await authDatabase())?.rpc("lms_library");
  const parsed = z.array(courseCard).safeParse(result?.data);
  return {
    courses: parsed.success ? parsed.data : [],
    unavailable: !parsed.success,
  };
});

export const getOutline = cache(async (slug: string) => {
  if (!lmsSlug.safeParse(slug).success) return null;
  const result = await (
    await authDatabase()
  )?.rpc("lms_outline", { course_slug: slug });
  const parsed = outline.safeParse(result?.data);
  return parsed.success ? parsed.data : null;
});

export async function getLesson(key: LessonKey) {
  const result = await (await authDatabase())?.rpc("lms_lesson", key);
  const parsed = rawLesson.safeParse(result?.data);
  if (!parsed.success) return null;
  const { body, markdown, ...state } = parsed.data;
  if (body === null)
    return {
      ...state,
      content: { goals: [], blocks: markdownBlocks(markdown) },
    };
  const structured = lessonContent.safeParse(body);
  return structured.success ? { ...state, content: structured.data } : null;
}

export const getPersonal = cache(async () => {
  const result = await (await authDatabase())?.rpc("lms_personal");
  const parsed = personal.safeParse(result?.data);
  return {
    entries: parsed.success ? parsed.data : [],
    unavailable: !parsed.success,
  };
});

export function learningHref(slug: string, lesson?: string | null) {
  return lesson ? `/nauka/${slug}/${lesson}` : `/nauka/${slug}`;
}
