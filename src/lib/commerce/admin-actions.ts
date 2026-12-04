"use server";

import { revalidatePath } from "next/cache";
import { need } from "@/lib/admin/data";
import { sameOrigin } from "@/lib/auth/guards";
import { commerceConfig } from "./config";
import { uuid } from "./model";
import type { ActionResult } from "./actions";
import { enteredGrosze, limitSource, reportingLabels } from "./monitoring";

export async function retryFulfillment(form: FormData) {
  if (!commerceConfig() || !(await sameOrigin())) return;
  const target = uuid.safeParse(form.get("id")).data;
  if (!target) return;
  const { db, mfa } = await need("sales_ops");
  if (!mfa) return;
  await db.rpc("commerce_admin", { section: "retry", target });
  revalidatePath(`/administracja/zamowienia/${target}`);
}

export async function retryReconciliation(form: FormData) {
  if (!commerceConfig() || !(await sameOrigin())) return;
  const target = uuid.safeParse(form.get("id")).data;
  if (!target) return;
  const { db, mfa } = await need("sales_ops");
  if (!mfa) return;
  await db.rpc("commerce_gateway_admin", { operation: "retry", target });
  revalidatePath("/administracja/platnosci/operator");
}

export async function saveLimit(
  _: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  if (!commerceConfig() || !(await sameOrigin()))
    return { error: "Zmiana jest niedostępna." };
  const { db, mfa } = await need("owner");
  if (!mfa) return { error: "Potwierdź dostęp kodem MFA." };
  const amount = enteredGrosze(form.get("amount"));
  const year = Number(form.get("year"));
  if (!amount || !Number.isInteger(year) || year < 2026 || year > 2100)
    return { error: "Sprawdź rok i kwotę limitu." };
  const result = await db.rpc("commerce_limit", {
    operation: "configure",
    payload: {
      year,
      amount,
      source: limitSource,
      approved: form.get("approval") === "on",
    },
  });
  if (!result.data) return { error: "Nie udało się zapisać ustawienia." };
  revalidatePath("/administracja/platnosci/limit");
  return { notice: "Zapisano nową wersję ustawienia testowego." };
}

export async function saveReportingEntry(
  _: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  if (!commerceConfig() || !(await sameOrigin()))
    return { error: "Zmiana jest niedostępna." };
  const { db, mfa } = await need("owner");
  if (!mfa) return { error: "Potwierdź dostęp kodem MFA." };
  const amount = enteredGrosze(form.get("amount"));
  const kind = form.get("kind");
  const date = form.get("date");
  const note = form.get("note");
  if (
    !amount ||
    typeof kind !== "string" ||
    !Object.hasOwn(reportingLabels, kind) ||
    typeof date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    typeof note !== "string" ||
    note.trim().length < 8 ||
    note.trim().length > 180
  )
    return {
      error: "Podaj rodzaj, kwotę, datę i krótki opis dokumentu testowego.",
    };
  const result = await db.rpc("commerce_limit", {
    operation: "entry",
    payload: { kind, amount, date, note },
  });
  if (!result.data) return { error: "Nie udało się zapisać wpisu." };
  revalidatePath("/administracja/platnosci/limit");
  return { notice: "Zapisano wpis w testowym rejestrze." };
}
