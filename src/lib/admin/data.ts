import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { requireAccount } from "@/lib/auth/session";
import { authDatabase } from "@/lib/supabase/server";
import { adminHref, can, type Permission } from "./access";

export type RecordData = Record<string, unknown>;
export type Query = Record<string, string | string[] | undefined>;
export type Source =
  | "admin_catalog"
  | "admin_desk"
  | "admin_content"
  | "admin_assessments"
  | "admin_media";
export type WriteSource = `${Source}_update`;

export function obj(value: unknown): RecordData {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as RecordData)
    : {};
}
export function list(value: unknown): RecordData[] {
  return Array.isArray(value) ? value.map(obj) : [];
}
export function str(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}
export function num(value: unknown, fallback = 0) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}
export function strings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}
export function param(query: Query, key: string, fallback = "") {
  return str(query[key], fallback).slice(0, 150);
}
export function queryFilters(
  query: Query,
  allowed: string[],
  extra: RecordData = {},
) {
  const values = Object.fromEntries(
    allowed.map((key) => [key, param(query, key)]).filter(([, value]) => value),
  );
  const page = Math.min(10000, Math.max(1, Number(param(query, "page")) || 1));
  return { ...values, page: Math.trunc(page), ...extra };
}

export const getAdmin = cache(async () => {
  const account = await requireAccount(adminHref());
  if (!can(account.role, "desk")) notFound();
  const db = await authDatabase();
  const result = await db?.rpc("admin_capabilities");
  const capability = obj(result?.data);
  if (!db || capability.role !== account.role)
    redirect("/logowanie?dalej=%2Fadministracja");
  return { account, db, mfa: capability.mfa === true };
});

export async function need(permission: Permission) {
  const admin = await getAdmin();
  if (!can(admin.account.role, permission)) notFound();
  return admin;
}

export const readAdmin = cache(
  async (source: Source, section: string, filters: RecordData = {}) => {
    const { db } = await getAdmin();
    const { data, error } = await db.rpc(source, { section, filters });
    return { data, failed: Boolean(error) };
  },
);

export function adminDate(value: unknown, withTime = false) {
  if (typeof value !== "string" || !value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("pl-PL", {
        dateStyle: "medium",
        ...(withTime ? { timeStyle: "short" } : {}),
        timeZone: "Europe/Warsaw",
      }).format(date);
}

export const adminErrors: Record<string, string> = {
  admin_forbidden: "Nie masz uprawnień do tej operacji.",
  admin_mfa_required: "Potwierdź dostęp kodem z aplikacji uwierzytelniającej.",
  admin_conflict:
    "Ktoś zmienił ten rekord. Odśwież widok przed ponownym zapisem.",
  admin_missing: "Obiekt nie istnieje lub jest już niedostępny.",
  admin_immutable: "Ten zapis jest niezmienny. Utwórz nową wersję.",
  admin_create_version:
    "Utwórz wersję roboczą przed edycją opublikowanej treści.",
  admin_reason_required: "Podaj uzasadnienie od 8 do 600 znaków.",
  admin_publication_incomplete:
    "Publikację blokują niezaliczone pozycje checklisty lub brak zatwierdzonej recenzji.",
  admin_review_required:
    "Ta operacja wymaga potwierdzenia recenzji przez uprawnioną osobę.",
  admin_protected_sample:
    "Ta operacja dotyczy tylko właściwych kursów i bieżącej wersji. Publiczna lekcja próbna jest chroniona.",
  admin_pool_too_small:
    "W banku jest za mało zatwierdzonych pytań dla tej konfiguracji.",
  admin_invalid_quota: "Sprawdź minima modułów i liczbę dostępnych pytań.",
  admin_certificate_program_required:
    "Zdefiniuj program certyfikacji przed aktywacją egzaminu.",
  admin_duplicate_question:
    "Bank zawiera już pytanie o identycznej treści i kontekście.",
  admin_invalid_date: "Wybierz prawidłowy termin w przyszłości.",
  admin_material_in_use:
    "Przed wycofaniem pliku przygotuj nową wersję opublikowanej lekcji.",
  admin_media_unconfigured:
    "Nie skonfigurowano potwierdzania integralności plików.",
  admin_upload_expired: "Rezerwacja pliku wygasła. Wybierz plik ponownie.",
  admin_rate_limited: "Za dużo operacji w krótkim czasie. Spróbuj później.",
  admin_redirect_chain: "Przekierowanie utworzyłoby łańcuch lub pętlę.",
  "23505": "Rekord o tym identyfikatorze już istnieje.",
  "23503":
    "Sprawdź powiązania, na przykład kategorię, podkategorię, moduł lub wersję.",
  "23514": "Dane nie spełniają warunków zapisu.",
  "22P02": "Sprawdź format podanych danych.",
  "42501": "Nie masz uprawnień do tej operacji.",
};
export function messageFor(message: string | undefined, code?: string) {
  return (
    adminErrors[message ?? ""] ??
    adminErrors[code ?? ""] ??
    "Nie udało się wykonać operacji. Sprawdź wartości formularza i spróbuj ponownie."
  );
}
