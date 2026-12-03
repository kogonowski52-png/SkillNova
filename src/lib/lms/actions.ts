"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { lessonKey, lmsSlug, type LessonKey } from "@/domain/learning";
import { getAccount } from "@/lib/auth/session";
import { sameOrigin } from "@/lib/auth/guards";
import { authDatabase } from "@/lib/supabase/server";

async function authorized() {
  if (!(await sameOrigin()) || !(await getAccount())) return null;
  return authDatabase(true);
}

export async function enrollLearning(form: FormData) {
  const slug = lmsSlug.safeParse(form.get("course"));
  const db = await authorized();
  if (!slug.success || !db) return;
  const result = await db.rpc("lms_enroll_free", { course_slug: slug.data });
  if (!result.data) redirect(`/nauka/${slug.data}?zapis=nieudany`);
  revalidatePath("/panel");
  revalidatePath("/panel/kursy");
  redirect(`/nauka/${slug.data}`);
}

export async function recordLearning(
  key: LessonKey,
  event: "open" | "complete" | "undo",
) {
  const parsed = lessonKey.safeParse(key);
  const operation = z.enum(["open", "complete", "undo"]).safeParse(event);
  const db = await authorized();
  if (!parsed.success || !operation.success || !db) return false;
  const result = await db.rpc("lms_progress", {
    ...parsed.data,
    event: operation.data,
  });
  return result.data === true;
}

const noteResult = z.object({
  status: z.enum(["saved", "conflict"]),
  revision: z.number(),
  body: z.string(),
});
export async function saveLearningNote(
  key: LessonKey,
  body: string,
  revision: number,
) {
  const parsed = lessonKey.safeParse(key);
  const payload = z
    .object({
      body: z.string().max(12000),
      revision: z.number().int().nonnegative(),
    })
    .safeParse({ body, revision });
  const db = await authorized();
  if (!parsed.success || !payload.success || !db) return null;
  const result = await db.rpc("lms_save_note", {
    ...parsed.data,
    note_body: body,
    expected: revision,
  });
  const response = noteResult.safeParse(result.data);
  return response.success ? response.data : null;
}
export async function setLearningBookmark(key: LessonKey, wanted: boolean) {
  const parsed = lessonKey.safeParse(key);
  const db = await authorized();
  if (!parsed.success || !db || typeof wanted !== "boolean") return false;
  const result = await db.rpc("lms_bookmark", { ...parsed.data, wanted });
  return !result.error && result.data === wanted;
}
export async function addLearningReport(key: LessonKey, body: string) {
  const parsed = lessonKey.safeParse(key);
  const report = z.string().trim().min(10).max(2000).safeParse(body);
  const db = await authorized();
  if (!parsed.success || !report.success || !db) return false;
  const result = await db.rpc("lms_report", {
    ...parsed.data,
    report_body: report.data,
  });
  return result.data === true;
}
