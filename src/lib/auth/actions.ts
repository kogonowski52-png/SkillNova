"use server";

import { collectCompletedAction } from "@/lib/marketing/analytics-server";

import { platformSettings } from "@/lib/website";
import { redirect } from "next/navigation";
import { syncGuestCart } from "@/lib/commerce/server";
import { z } from "zod";
import { authDatabase } from "@/lib/supabase/server";
import { authCanRun, authOrigin, isLocalAuth } from "@/lib/supabase/config";
import {
  allowAttempt,
  clearRecovery,
  markRecovery,
  recoveryIsValid,
  sameOrigin,
} from "./guards";
import { legalDocuments } from "./session";
import {
  emailSchema,
  loginFields,
  passwordFields,
  registerFields,
  safeReturnPath,
  type ActionState,
} from "./validation";

const serviceError =
  "Usługa kont jest chwilowo niedostępna. Spróbuj ponownie później.";
const rateError = "Zbyt wiele prób. Odczekaj kilka minut i spróbuj ponownie.";
const mailResponse =
  "Jeśli adres kwalifikuje się do tej operacji, otrzymasz wiadomość. Sprawdź również folder spam.";
const captchaError =
  "Potwierdź, że formularz wypełnia człowiek, i spróbuj ponownie.";

const callback = () => `${authOrigin()}/auth/potwierdzenie`;
function captcha(form: FormData) {
  const token = form.get("cf-turnstile-response");
  return typeof token === "string" && token.length <= 2048 ? token : undefined;
}

async function actionDb() {
  if (!(await sameOrigin()) || !authCanRun()) return null;
  return authDatabase(true);
}

export async function signUp(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const db = await actionDb();
  if (!db || !(await platformSettings()).registration)
    return { error: serviceError };
  const parsed = registerFields.safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return {
      fields: z.flattenError(parsed.error).fieldErrors,
      error: "Popraw oznaczone pola.",
    };
  const { firstName, email, password, termsVersion, privacyVersion } =
    parsed.data;
  const docs = await legalDocuments();
  if (
    !docs.some((d) => d.kind === "terms" && d.version === termsVersion) ||
    !docs.some((d) => d.kind === "privacy" && d.version === privacyVersion)
  ) {
    return {
      error:
        "Rejestracja wymaga aktualnych dokumentów. Odśwież stronę i sprawdź ich dostępność.",
    };
  }
  const token = captcha(form);
  if (!isLocalAuth() && !token) return { error: captchaError };
  if (!(await allowAttempt("sign-up", email, 4))) return { error: rateError };
  const { data, error } = await db.auth.signUp({
    email,
    password,
    options: {
      captchaToken: token,
      emailRedirectTo: callback(),
      data: {
        first_name: firstName,
        terms_version: termsVersion,
        privacy_version: privacyVersion,
        marketing: form.get("marketing") === "on",
      },
    },
  });
  if (data.session) await db.auth.signOut({ scope: "local" });
  if (error?.code === "captcha_failed") return { error: captchaError };
  if (error?.status === 429) return { error: rateError };
  return { message: mailResponse };
}

export async function signIn(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const db = await actionDb();
  if (!db) return { error: serviceError };
  const parsed = loginFields.safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return {
      error: "Sprawdź adres e-mail i hasło.",
      fields: z.flattenError(parsed.error).fieldErrors,
    };
  if (!(await allowAttempt("sign-in", parsed.data.email, 8)))
    return { error: rateError };
  const token = captcha(form);
  if (!isLocalAuth() && !token) return { error: captchaError };
  const { data, error } = await db.auth.signInWithPassword({
    ...parsed.data,
    options: { captchaToken: token },
  });
  if (error?.code === "email_not_confirmed")
    return { error: "Najpierw potwierdź adres e-mail.", resend: true };
  if (error?.code === "captcha_failed") return { error: captchaError };
  if (error?.status === 429) return { error: rateError };
  if (error || !data.user?.email_confirmed_at) {
    if (data.session) await db.auth.signOut({ scope: "local" });
    return { error: "Adres e-mail lub hasło są nieprawidłowe." };
  }
  await clearRecovery();
  await syncGuestCart(db);
  redirect(safeReturnPath(form.get("next")));
}

export async function sendAccountEmail(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const db = await actionDb();
  if (!db) return { error: serviceError };
  const parsed = emailSchema.safeParse(form.get("email"));
  if (!parsed.success)
    return {
      error: "Wpisz poprawny adres e-mail.",
      fields: { email: [parsed.error.issues[0].message] },
    };
  const token = captcha(form);
  if (!isLocalAuth() && !token) return { error: captchaError };
  const resend = form.get("intent") === "resend";
  if (!(await allowAttempt(resend ? "resend" : "recover", parsed.data, 4)))
    return { error: rateError };
  const { error } = resend
    ? await db.auth.resend({
        type: "signup",
        email: parsed.data,
        options: { emailRedirectTo: callback(), captchaToken: token },
      })
    : await db.auth.resetPasswordForEmail(parsed.data, {
        redirectTo: callback(),
        captchaToken: token,
      });
  if (error?.code === "captcha_failed") return { error: captchaError };
  return { message: mailResponse };
}

export async function confirmEmail(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const db = await actionDb();
  if (!db) return { error: serviceError };
  const parsed = z
    .object({
      token: z.string().regex(/^[A-Za-z0-9_-]{20,128}$/),
      kind: z.enum(["signup", "email", "email_change", "recovery"]),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return {
      error: "Link jest niepełny. Otwórz odnośnik z wiadomości Kursavio.",
    };
  if (!(await allowAttempt("verify-otp", parsed.data.token, 5)))
    return { error: rateError };
  const { data, error } = await db.auth.verifyOtp({
    type: parsed.data.kind,
    token_hash: parsed.data.token,
  });
  if (error)
    return { error: "Link wygasł lub został już użyty. Zamów nową wiadomość." };
  if (parsed.data.kind === "signup")
    await collectCompletedAction({ event: "sign_up", path: "/rejestracja" });
  await clearRecovery();
  if (parsed.data.kind === "recovery") {
    if (data.session && (await markRecovery(db))) redirect("/reset-hasla");
    if (data.session) await db.auth.signOut({ scope: "local" });
    return { error: serviceError };
  }
  if (data.session) {
    await syncGuestCart(db);
    redirect("/panel");
  }
  return {
    message:
      "Potwierdzenie zapisane. Jeśli to zmiana adresu, sprawdź również drugą skrzynkę.",
  };
}

export async function resetPassword(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const db = await actionDb();
  if (!db || !(await recoveryIsValid(db)))
    return { error: "Sesja resetowania wygasła. Zamów nowy link." };
  const parsed = passwordFields.safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return {
      error: "Sprawdź nowe hasło.",
      fields: z.flattenError(parsed.error).fieldErrors,
    };
  const { data, error } = await db.auth.getUser();
  if (
    error ||
    !data.user ||
    !(await allowAttempt("reset-password", data.user.id, 6))
  )
    return { error: rateError };
  const update = await db.auth.updateUser({ password: parsed.data.password });
  if (update.error)
    return {
      error: "Hasło nie zostało zapisane. Wybierz inne, zgodne z wymaganiami.",
    };
  await clearRecovery();
  await db.auth.signOut({ scope: "global" });
  redirect("/logowanie?haslo=zmienione");
}

export async function signOut() {
  if (!(await sameOrigin())) return;
  const db = await authDatabase(true);
  await db?.auth.signOut({ scope: "local" });
  await clearRecovery();
  redirect("/");
}
