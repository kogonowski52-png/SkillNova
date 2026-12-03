import { cache } from "react";
import { z } from "zod";
import {
  assessmentSlug,
  attemptSchema,
  certificateSchema,
  courseExams,
  examCard,
  historyItem,
  verificationSchema,
} from "@/domain/assessment";
import { allowAttempt } from "@/lib/auth/guards";
import { authDatabase, publicDatabase } from "@/lib/supabase/server";

export const getCourseExams = cache(async (course: string) => {
  if (!assessmentSlug.safeParse(course).success) return null;
  const result = await (
    await authDatabase()
  )?.rpc("assessments_for_course", { course_slug: course });
  const parsed = courseExams.safeParse(result?.data);
  return parsed.success ? parsed.data : null;
});
export const getAttempt = cache(async (id: string) => {
  if (!z.uuid().safeParse(id).success) return null;
  const result = await (
    await authDatabase()
  )?.rpc("assessment_attempt", { attempt: id });
  const parsed = attemptSchema.safeParse(result?.data);
  return parsed.success ? parsed.data : null;
});
export async function getAssessmentOverview() {
  const result = await (await authDatabase())?.rpc("assessment_overview");
  const parsed = z
    .array(
      z.object({ course: assessmentSlug, title: z.string(), final: examCard }),
    )
    .safeParse(result?.data);
  return parsed.success ? parsed.data : [];
}
export async function getExamHistory(
  course: string | null,
  status: string | null,
  index: number,
) {
  const parsed = z.array(historyItem).safeParse(
    (
      await (
        await authDatabase()
      )?.rpc("assessment_history", {
        course_filter: course,
        status_filter: status,
        page_after: index,
      })
    )?.data,
  );
  return parsed.success ? parsed.data : [];
}
export const getCertificates = cache(async () => {
  const parsed = z
    .array(certificateSchema)
    .safeParse((await (await authDatabase())?.rpc("certificate_list"))?.data);
  return parsed.success ? parsed.data : [];
});
const certificateDetail = certificateSchema.extend({
  storageKey: z.string().regex(/^[a-f0-9-]{36}\/[a-f0-9-]{36}\.pdf$/),
  pending: z.boolean(),
});
export const getCertificate = cache(async (id: string) => {
  if (!z.uuid().safeParse(id).success) return null;
  const parsed = certificateDetail.safeParse(
    (await (await authDatabase())?.rpc("certificate_detail", { document: id }))
      ?.data,
  );
  return parsed.success ? parsed.data : null;
});
export async function getCertificateStatus(id: string) {
  const parsed = z
    .object({ eligible: z.boolean(), existing: z.uuid().nullable() })
    .safeParse(
      (await (await authDatabase())?.rpc("certificate_status", { attempt: id }))
        ?.data,
    );
  return parsed.success ? parsed.data : null;
}
export async function getVerification(token: string) {
  if (!z.uuid().safeParse(token).success)
    return { limited: false, record: null };
  if (!(await allowAttempt("certificate-public", token, 80)))
    return { limited: true, record: null };
  const parsed = verificationSchema.safeParse(
    (await publicDatabase()?.rpc("certificate_verify", { token }))?.data,
  );
  return { limited: false, record: parsed.success ? parsed.data : null };
}
export async function getCertificateQueue() {
  const parsed = z
    .array(
      z.object({
        id: z.uuid(),
        document: z.uuid(),
        desired_first: z.string(),
        desired_last: z.string(),
        reason: z.string(),
        state: z.enum(["pending", "accepted", "declined"]),
        requested_at: z.string(),
        serial: z.string(),
      }),
    )
    .safeParse(
      (await (await authDatabase())?.rpc("certificate_admin_queue"))?.data,
    );
  return parsed.success ? parsed.data : [];
}

export const examHref = (course: string, exam: string) =>
  `/egzaminy/${course}/${exam}`;
export const attemptHref = (id: string) => `/podejscia/${id}`;
export const certificateHref = (id: string) => `/panel/certyfikaty/${id}`;
export const dateLabel = (value: string) =>
  new Intl.DateTimeFormat("pl-PL", {
    dateStyle: "medium",
    timeZone: "Europe/Warsaw",
  }).format(new Date(value));
