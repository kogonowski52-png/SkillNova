"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { answerValue, assessmentSlug } from "@/domain/assessment";
import { allowAttempt, sameOrigin } from "@/lib/auth/guards";
import { getAccount, mayAdminister } from "@/lib/auth/session";
import { authDatabase, publicDatabase } from "@/lib/supabase/server";
import { attemptHref, certificateHref } from "./server";

export type Operation = { error?: string; success?: string };
async function authorize() {
  if (!(await sameOrigin())) return null;
  const account = await getAccount();
  const db = account && (await authDatabase(true));
  return account && db ? { account, db } : null;
}
const unavailable = {
  error:
    "Ta operacja jest w tej chwili niedostępna. Sprawdź dostęp i spróbuj ponownie.",
};
export async function beginExam(
  course: string,
  slug: string,
): Promise<Operation> {
  const ctx = await authorize();
  if (
    !ctx ||
    !assessmentSlug.safeParse(course).success ||
    !assessmentSlug.safeParse(slug).success
  )
    return unavailable;
  const { data, error } = await ctx.db.rpc("assessment_start", {
    course_slug: course,
    assessment_slug: slug,
  });
  if (data) redirect(attemptHref(data));
  switch (error?.message) {
    case "requirements_missing":
      return { error: "Ukończ wymagane lekcje i zalicz wymagane quizy." };
    case "cooldown":
      return {
        error:
          "Następne podejście będzie dostępne po upływie przerwy widocznej w zasadach.",
      };
    case "attempt_limit":
      return { error: "Osiągnięto limit podejść. Sprawdź warunki egzaminu." };
    default:
      return unavailable;
  }
}
const update = z.object({
  attempt: z.uuid(),
  question: z.number().int().min(1).max(80),
  response: answerValue,
  marked: z.boolean(),
  expected: z.number().int().nonnegative(),
});
const writeResult = z.discriminatedUnion("status", [
  z.object({ status: z.literal("closed") }),
  z.object({
    status: z.enum(["saved", "conflict"]),
    revision: z.number(),
    value: answerValue,
    flagged: z.boolean(),
  }),
]);
export async function saveExam(input: z.input<typeof update>) {
  const payload = update.safeParse(input);
  const ctx = await authorize();
  if (!ctx || !payload.success) return null;
  const result = writeResult.safeParse(
    (await ctx.db.rpc("assessment_save", payload.data)).data,
  );
  return result.success ? result.data : null;
}
export async function finishExam(id: string) {
  const ctx = await authorize();
  if (!ctx || !z.uuid().safeParse(id).success) return false;
  return !!(await ctx.db.rpc("assessment_finish", { attempt: id })).data;
}
const formNames = z.object({
  given: z.string().trim().min(1).max(80),
  family: z.string().trim().min(1).max(100),
});
export async function claimCertificate(
  attempt: string,
  _state: Operation,
  form: FormData,
): Promise<Operation> {
  const ctx = await authorize();
  const names = formNames.safeParse(Object.fromEntries(form));
  if (!ctx || !names.success || !z.uuid().safeParse(attempt).success)
    return { error: "Wpisz poprawne imię i nazwisko." };
  if (form.get("confirmed") !== "on")
    return { error: "Potwierdź poprawność danych do wystawienia certyfikatu." };
  const result = await ctx.db.rpc("certificate_claim", {
    attempt,
    ...names.data,
    confirmed: true,
  });
  if (result.data) redirect(certificateHref(result.data));
  return result.error?.message === "name_invalid"
    ? { error: "Sprawdź znaki użyte w imieniu i nazwisku." }
    : unavailable;
}
export async function lookupCertificate(
  _previous: Operation,
  form: FormData,
): Promise<Operation> {
  if (!(await sameOrigin())) return unavailable;
  const input = form.get("token");
  if (typeof input !== "string" || input.length > 500)
    return { error: "Wpisz identyfikator lub wklej link z dokumentu." };
  const raw = input.trim();
  let token = raw;
  try {
    const url = new URL(raw);
    const match = /^\/weryfikacja\/([a-f0-9-]{36})\/?$/i.exec(url.pathname);
    if (match) token = match[1];
  } catch {
    /* The standalone identifier is accepted below. */
  }
  if (!z.uuid().safeParse(token).success)
    return {
      error: "Wpisz identyfikator lub wklej poprawny link weryfikacyjny.",
    };
  redirect(`/weryfikacja/${token.toLowerCase()}`);
}
export async function checkCertificateSurname(
  token: string,
  _state: Operation,
  form: FormData,
): Promise<Operation> {
  if (!(await sameOrigin()) || !z.uuid().safeParse(token).success)
    return unavailable;
  const candidate = z
    .string()
    .trim()
    .min(1)
    .max(100)
    .safeParse(form.get("surname"));
  if (!candidate.success)
    return { error: "Podaj nazwisko w brzmieniu z dokumentu." };
  if (!(await allowAttempt("certificate-surname", token, 10)))
    return { error: "Limit sprawdzeń został wykorzystany. Spróbuj później." };
  const result = await publicDatabase()?.rpc("certificate_check_surname", {
    token,
    candidate: candidate.data,
  });
  switch (result?.data) {
    case "match":
      return { success: "Nazwisko jest zgodne z certyfikatem." };
    case "no_match":
      return { error: "Podane nazwisko nie pasuje do certyfikatu." };
    case "limited":
      return { error: "Limit sprawdzeń został wykorzystany. Spróbuj później." };
    default:
      return unavailable;
  }
}
export async function requestCertificateChange(
  id: string,
  _state: Operation,
  form: FormData,
): Promise<Operation> {
  const ctx = await authorize();
  const input = formNames
    .extend({ reason: z.string().trim().min(10).max(1500) })
    .safeParse(Object.fromEntries(form));
  if (!ctx || !input.success || !z.uuid().safeParse(id).success)
    return { error: "Wpisz poprawne dane i opisz potrzebną korektę." };
  if (
    !(
      await ctx.db.rpc("certificate_request_change", {
        document: id,
        ...input.data,
      })
    ).data
  )
    return {
      error: "Zmiana wymaga nowych, poprawnych danych na ważnym certyfikacie.",
    };
  revalidatePath(certificateHref(id));
  return { success: "Zgłoszenie zostało zapisane." };
}
export async function administerCertificate(
  _state: Operation,
  form: FormData,
): Promise<Operation> {
  const ctx = await authorize();
  const input = z
    .object({
      target: z.uuid(),
      choice: z.enum(["accept", "decline", "revoke"]),
      reason: z.string().trim().min(10).max(1500),
    })
    .safeParse(Object.fromEntries(form));
  if (!ctx || !mayAdminister(ctx.account.role) || !input.success)
    return { error: "Podaj poprawny identyfikator i powód operacji." };
  const { target, choice, reason } = input.data;
  const result =
    choice === "revoke"
      ? await ctx.db.rpc("certificate_admin_revoke", {
          document: target,
          reason,
        })
      : await ctx.db.rpc("certificate_admin_change", {
          request_id: target,
          decision: choice,
          reason,
        });
  if (!result.data) return unavailable;
  revalidatePath("/administracja/certyfikaty");
  return { success: "Operacja została zapisana w audycie." };
}
