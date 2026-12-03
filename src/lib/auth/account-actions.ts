"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { slugSchema } from "@/domain/course";
import { roles } from "@/lib/supabase/database";
import { authOrigin, captchaSiteKey } from "@/lib/supabase/config";
import { authDatabase } from "@/lib/supabase/server";
import { allowAttempt, sameOrigin } from "./guards";
import { getAccount, mayAdminister } from "./session";
import {
  emailSchema,
  nameSchema,
  passwordFields,
  type ActionState,
} from "./validation";

const failed = { error: "Zmian nie udało się zapisać. Spróbuj ponownie." };
async function accountAction() {
  if (!(await sameOrigin())) return null;
  const account = await getAccount();
  const db = account && (await authDatabase(true));
  return db && account ? { db, account } : null;
}

export async function saveProfile(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const context = await accountAction();
  if (!context) return failed;
  const parsed = z
    .object({ firstName: nameSchema, lastName: z.string().trim().max(100) })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return {
      error: "Sprawdź dane profilu.",
      fields: z.flattenError(parsed.error).fieldErrors,
    };
  const { error } = await context.db
    .from("profiles")
    .update({
      first_name: parsed.data.firstName,
      last_name: parsed.data.lastName || null,
    })
    .eq("user_id", context.account.id);
  if (error) return failed;
  revalidatePath("/", "layout");
  return { message: "Dane profilu zapisane." };
}

export async function saveCommunication(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const context = await accountAction();
  if (!context) return failed;
  const { error } = await context.db
    .from("profiles")
    .update({ communication: form.get("communication") === "on" })
    .eq("user_id", context.account.id);
  if (error) return failed;
  revalidatePath("/panel/ustawienia");
  return { message: "Preferencje zapisane." };
}

export async function saveMarketing(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const context = await accountAction();
  if (!context) return failed;
  const { error } = await context.db.rpc("set_marketing_consent", {
    granted: form.get("marketing") === "on",
  });
  if (error) return failed;
  revalidatePath("/panel/ustawienia");
  return { message: "Preferencja marketingowa zapisana." };
}

async function confirmCurrentPassword(
  context: NonNullable<Awaited<ReturnType<typeof accountAction>>>,
  current: string,
  form: FormData,
) {
  const captcha = form.get("cf-turnstile-response");
  const token =
    typeof captcha === "string" && captcha.length <= 2048 ? captcha : undefined;
  if (captchaSiteKey() && !token) return false;
  const { error } = await context.db.auth.signInWithPassword({
    email: context.account.email,
    password: current,
    options: { captchaToken: token },
  });
  return !error;
}

export async function changeEmail(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const context = await accountAction();
  if (!context) return failed;
  const parsed = z
    .object({ email: emailSchema, current: z.string().min(1).max(256) })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return {
      error: "Sprawdź adres i bieżące hasło.",
      fields: z.flattenError(parsed.error).fieldErrors,
    };
  if (parsed.data.email === context.account.email.toLowerCase())
    return { error: "Podaj inny adres e-mail." };
  if (!(await allowAttempt("change-email", context.account.id, 4)))
    return { error: "Odczekaj kilka minut przed ponowną próbą." };
  if (!(await confirmCurrentPassword(context, parsed.data.current, form)))
    return {
      error:
        "Nie udało się potwierdzić bieżącego hasła lub sprawdzenia bezpieczeństwa.",
    };
  const { error } = await context.db.auth.updateUser(
    { email: parsed.data.email },
    { emailRedirectTo: `${authOrigin()}/auth/potwierdzenie` },
  );
  return error
    ? failed
    : {
        message:
          "Jeśli zmiana może zostać wykonana, otrzymasz instrukcje. Sprawdź obie skrzynki.",
      };
}

export async function changePassword(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const context = await accountAction();
  if (!context) return failed;
  const parsed = passwordFields
    .safeExtend({ current: z.string().min(1).max(256) })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return {
      error: "Sprawdź wpisane hasła.",
      fields: z.flattenError(parsed.error).fieldErrors,
    };
  if (!(await allowAttempt("change-password", context.account.id, 6)))
    return { error: "Odczekaj kilka minut przed ponowną próbą." };
  if (!(await confirmCurrentPassword(context, parsed.data.current, form)))
    return {
      error:
        "Nie udało się potwierdzić bieżącego hasła lub sprawdzenia bezpieczeństwa.",
    };
  const { error } = await context.db.auth.updateUser({
    password: parsed.data.password,
    current_password: parsed.data.current,
  });
  if (error)
    return {
      error:
        "Nie udało się zmienić hasła. Sprawdź bieżące hasło i wybierz inne nowe hasło.",
    };
  await context.db.auth.signOut({ scope: "others" });
  return { message: "Hasło zostało zmienione." };
}

export async function requestDeletion(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const context = await accountAction();
  if (!context || form.get("confirmed") !== "on") return failed;
  const { error } = await context.db.rpc("request_account_deletion");
  if (error) return failed;
  revalidatePath("/panel/ustawienia");
  return {
    message: "Wniosek zapisany. Konto jest aktywne do czasu jego rozpatrzenia.",
  };
}

export async function updateRole(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const context = await accountAction();
  if (context?.account.role !== "superadmin") return failed;
  const parsed = z
    .object({ target: z.uuid(), newRole: z.enum(roles) })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return { error: "Wpisz identyfikator konta i wybierz rolę." };
  const { error } = await context.db.rpc("set_account_role", {
    target: parsed.data.target,
    new_role: parsed.data.newRole,
  });
  return error ? failed : { message: "Rolę zapisano w audycie." };
}

export async function grantAccess(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const context = await accountAction();
  if (!context || !mayAdminister(context.account.role)) return failed;
  const parsed = z
    .object({ target: z.uuid(), course: z.string().regex(/^SN-\d{3,}$/) })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return { error: "Wpisz poprawny identyfikator konta i kursu." };
  const { error } = await context.db.rpc("admin_grant_access", {
    target_user: parsed.data.target,
    target_course: parsed.data.course,
  });
  return error
    ? {
        error:
          "Sprawdź, czy konto jest potwierdzone, a kurs jest opublikowany.",
      }
    : { message: "Dostęp został zapisany." };
}

export async function mergeFavorites(slugs: string[]) {
  const context = await accountAction();
  const parsed = z.array(slugSchema.max(180)).max(250).safeParse(slugs);
  if (!context || !parsed.success) return null;
  const { data } = await context.db.rpc("merge_favorite_courses", {
    slugs: parsed.data,
  });
  return data ?? null;
}

export async function setFavorite(slug: string, wanted: boolean) {
  const context = await accountAction();
  if (
    !context ||
    !slugSchema.max(180).safeParse(slug).success ||
    typeof wanted !== "boolean"
  )
    return null;
  const { data } = await context.db.rpc("set_favorite_course", {
    course_slug: slug,
    wanted,
  });
  return data ?? null;
}
