"use server";

import { revalidatePath } from "next/cache";
import { sameOrigin } from "@/lib/auth/guards";
import { authDatabase } from "@/lib/supabase/server";
import { obj, type RecordData } from "@/lib/admin/data";
import { commerceConfig } from "./config";
import { financeCents, parseTestSettlement } from "./finance-model";
import { uploadClaimFile } from "./claim-files";

export type FinanceResult = {
  error?: string;
  notice?: string;
  data?: RecordData;
};

const problems: Record<string, string> = {
  finance_capacity: "Kwota przekracza dostępne saldo tej wpłaty.",
  finance_dual_control: "Decyzję musi zatwierdzić drugi operator.",
  finance_access_scope:
    "Cofnięcie dostępu wymaga pełnego zwrotu właściwej pozycji z wpłaty głównej.",
  finance_allocation: "Sprawdź pozycję i sumę przypisanych zwrotów.",
  finance_transition: "Bieżący stan sprawy nie pozwala na tę operację.",
  finance_assignee: "Wybierz operatora z uprawnieniami obsługi.",
  finance_idempotency: "Ten klucz został już użyty dla innego wniosku.",
  finance_original: "Wybierz dokument lub wpis pierwotny.",
  finance_unpaid: "Wybierz zamówienie z potwierdzoną płatnością.",
  finance_reason: "Podaj uzasadnienie od 8 do 600 znaków.",
  finance_seller_required:
    "Utwórz wersję profilu sprzedawcy do wzorów testowych.",
  admin_mfa_required: "Potwierdź dostęp kodem MFA przed zapisem.",
  admin_forbidden: "Nie masz uprawnień do tej operacji.",
  finance_rate: "Za dużo operacji. Spróbuj za chwilę.",
};

const fields = [
  "id",
  "key",
  "order",
  "payment",
  "provider",
  "mode",
  "item",
  "claim",
  "reason",
  "scenario",
  "kind",
  "channel",
  "body",
  "received",
  "assignee",
  "date",
  "evidence",
  "original",
  "document",
  "documentKind",
  "customerType",
  "account",
  "refund",
  "label",
];

export async function financeAction(
  operation: string,
  _: FinanceResult,
  form: FormData,
): Promise<FinanceResult> {
  if (!commerceConfig() || !(await sameOrigin()))
    return { error: "Operacja jest niedostępna." };
  if (operation === "claim_file") {
    const id = form.get("id");
    if (
      typeof id !== "string" ||
      !(await uploadClaimFile(id, form.get("attachment")))
    )
      return {
        error: "Wybierz prawidłowy PDF do 768 KiB i sprawdź stan sprawy.",
      };
    revalidatePath("/panel/reklamacje/" + id);
    revalidatePath("/administracja/reklamacje/" + id);
    return { notice: "Prywatny załącznik został zapisany." };
  }
  const payload = Object.fromEntries(
    fields.flatMap((field) => {
      const value = form.get(field);
      return typeof value === "string" && value.trim()
        ? [[field, value.trim().slice(0, 3000)]]
        : [];
    }),
  ) as Record<string, unknown>;
  const paymentRef = form.get("paymentRef");
  if (typeof paymentRef === "string" && paymentRef) {
    const [provider, payment, order] = paymentRef.split(":");
    Object.assign(payload, { provider, payment, order });
  }
  for (const field of ["revoke", "approved"])
    if (form.get(field) === "on") payload[field] = true;
  const days = form.get("days");
  if (typeof days === "string" && days) payload.days = days;
  const amount = form.get("amount");
  if (typeof amount === "string" && amount.trim()) {
    const cents = financeCents(amount);
    if (cents === null)
      return { error: "Podaj prawidłową kwotę z dokładnością do grosza." };
    payload.amount = cents;
  }
  if (operation === "settlement") {
    const raw = form.get("rows");
    const opening = form.get("opening");
    if (typeof raw !== "string" || raw.length > 32000)
      return { error: "Wklej raport w formacie testowym." };
    const rows = parseTestSettlement(raw);
    const initial = financeCents(
      typeof opening === "string" ? opening || "0" : "0",
    );
    if (!rows || initial === null)
      return {
        error: "Sprawdź nagłówki, daty, kwoty i powtórzone referencje.",
      };
    payload.rows = rows;
    payload.opening = initial;
    operation =
      form.get("intent") === "commit"
        ? "settlement_commit"
        : "settlement_preview";
  }
  const db = await authDatabase();
  const result = await db?.rpc("commerce_finance_action", {
    operation,
    payload,
  });
  if (!result?.data || result.error)
    return {
      error:
        problems[result?.error?.message ?? ""] ??
        "Sprawdź dane, uprawnienia oraz stan sprawy i spróbuj ponownie.",
    };
  const data = obj(result.data);
  if (operation !== "settlement_preview") {
    revalidatePath("/administracja", "layout");
    revalidatePath("/panel", "layout");
  }
  return {
    notice: data.duplicate
      ? "Ten zapis jest już zarejestrowany."
      : operation === "settlement_preview"
        ? "Podgląd przygotowany. Raport czeka na zapis."
        : "Zapisano w środowisku testowym.",
    data,
  };
}
