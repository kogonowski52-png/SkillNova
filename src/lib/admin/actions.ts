"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { authoredQuestion } from "@/domain/assessment";
import { allowAttempt, sameOrigin } from "@/lib/auth/guards";
import { getAccount } from "@/lib/auth/session";
import { authDatabase } from "@/lib/supabase/server";
import { can, type Permission } from "./access";
import {
  getAdmin,
  messageFor,
  obj,
  str,
  type RecordData,
  type WriteSource,
} from "./data";

export type FormState = { error?: string; notice?: string };
type Rule = [WriteSource, Permission, boolean?];
const rules: Record<string, Rule> = {
  create: ["admin_catalog_update", "author"],
  edit: ["admin_catalog_update", "author"],
  copy_version: ["admin_catalog_update", "author"],
  module: ["admin_catalog_update", "author"],
  lesson: ["admin_catalog_update", "author"],
  review: ["admin_catalog_update", "author"],
  review_approve: ["admin_catalog_update", "publish", true],
  publish: ["admin_catalog_update", "publish", true],
  archive: ["admin_catalog_update", "publish", true],
  bulk_archive: ["admin_catalog_update", "publish", true],
  category: ["admin_catalog_update", "author"],
  price: ["admin_catalog_update", "pricing", true],
  offer: ["admin_catalog_update", "pricing", true],
  grant: ["admin_desk_update", "access"],
  revoke: ["admin_desk_update", "access"],
  case: ["admin_desk_update", "support"],
  suspend: ["admin_desk_update", "owner", true],
  privacy: ["admin_desk_update", "owner", true],
  role: ["admin_desk_update", "owner", true],
  expert: ["admin_desk_update", "owner", true],
  settings: ["admin_desk_update", "owner", true],
  issuer: ["admin_desk_update", "owner", true],
  website_save: ["admin_content_update", "website"],
  website_publish: ["admin_content_update", "publish", true],
  website_restore: ["admin_content_update", "publish", true],
  website_archive: ["admin_content_update", "publish", true],
  redirect: ["admin_content_update", "publish", true],
  legal_save: ["admin_content_update", "owner"],
  legal_publish: ["admin_content_update", "owner", true],
  legal_withdraw: ["admin_content_update", "owner", true],
  bank: ["admin_assessments_update", "questions"],
  question: ["admin_assessments_update", "questions", true],
  approve: ["admin_assessments_update", "publish", true],
  exam: ["admin_assessments_update", "questions"],
  activate: ["admin_assessments_update", "publish", true],
  certificate_program: ["admin_assessments_update", "publish", true],
  media_publish: ["admin_media_update", "publish"],
  media_retire: ["admin_media_update", "publish"],
};

function lines(value: unknown): string[] {
  return str(value)
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);
}
function pairs(value: unknown) {
  return lines(value).map((line) => {
    const separator = line.indexOf("|");
    return separator < 0
      ? [line, ""]
      : [line.slice(0, separator).trim(), line.slice(separator + 1).trim()];
  });
}
function boolean(value: unknown) {
  return value === "on" || value === "true";
}
function validNumber(value: unknown) {
  return /^\d+$/.test(str(value)) ? Number(value) : NaN;
}

function questionPayload(values: RecordData) {
  const kind = str(values.kind);
  const contextType = str(values.context, "plain");
  const ctx: RecordData = { kind: contextType };
  if (contextType === "scenario") {
    ctx.title = values.context_label;
    ctx.text = values.context_text;
  }
  if (contextType === "image") {
    ctx.source = values.context_source;
    ctx.alt = values.context_label;
    ctx.caption = values.context_text;
  }
  if (contextType === "table") {
    ctx.caption = values.context_label;
    ctx.columns = str(values.context_columns)
      .split("|")
      .map((part) => part.trim());
    ctx.rows = lines(values.context_text).map((line) =>
      line.split("|").map((part) => part.trim()),
    );
  }
  if (contextType === "code") {
    ctx.language = values.context_label;
    ctx.text = values.context_text;
  }
  if (contextType === "formula") ctx.text = values.context_text;
  const correct = ["single", "boolean"].includes(kind)
    ? str(values.correct).trim()
    : lines(values.correct);
  return authoredQuestion.safeParse({
    code: values.code,
    edition: validNumber(values.edition),
    module: validNumber(values.module),
    topic: values.topic,
    objective: values.objective,
    difficulty: validNumber(values.difficulty),
    points: validNumber(values.points),
    kind,
    prompt: values.prompt,
    data: {
      context: ctx,
      ...(kind === "match" ? { left: lines(values.left) } : {}),
    },
    choices:
      kind === "fill"
        ? []
        : pairs(values.choices).map(([id, text]) => ({ id, text })),
    correct,
    explanation: values.explanation,
    ...(str(values.source) ? { source: values.source } : {}),
    ...(kind === "fill"
      ? {
          normalization: {
            caseSensitive: boolean(values.case_sensitive),
            collapseSpaces: boolean(values.collapse),
          },
        }
      : {}),
    quality: boolean(values.expert) ? "expert-pending" : "draft",
    published: false,
  });
}

function parseContent(form: RecordData) {
  const fields: RecordData = {};
  const kinds: Record<string, string[]> = {
    home: [
      "headline",
      "description",
      "image",
      "primary_label",
      "primary_href",
      "secondary_label",
      "secondary_href",
      "notice",
      "email",
      "footer",
    ],
    blog: [
      "title",
      "description",
      "category",
      "image",
      "seo_title",
      "seo_description",
      "updated",
    ],
    seo: ["path", "title", "description", "image", "canonical"],
    policy: ["title", "body"],
  };
  const kind = str(form.kind);
  for (const key of kinds[kind] ?? [])
    if (str(form[key])) fields[key] = form[key];
  if (kind === "home") {
    for (const key of ["courses", "categories", "bundles", "paths"])
      if (str(form[key])) fields[key] = lines(form[key]);
    for (const key of ["benefits", "faq"])
      if (str(form[key])) fields[key] = pairs(form[key]);
  }
  if (kind === "blog") {
    fields.tags = lines(form.tags);
    if (str(form.sources)) fields.sources = pairs(form.sources);
    if (str(form.related_courses))
      fields.related_courses = lines(form.related_courses);
    fields.sections = pairs(form.sections);
    fields.minutes = validNumber(form.minutes);
    fields.art = validNumber(form.art) || 0;
  }
  if (kind === "seo") fields.index = boolean(form.index);
  return fields;
}

export async function saveAdmin(
  mode: string,
  _state: FormState,
  data: FormData,
): Promise<FormState> {
  const rule = rules[mode];
  if (!rule || !(await sameOrigin()))
    return { error: "Sesja formularza wygasła. Odśwież stronę." };
  const { account, mfa, db } = await getAdmin();
  if (!can(account.role, rule[1]))
    return { error: messageFor("admin_forbidden") };
  if (rule[2] && !mfa) return { error: messageFor("admin_mfa_required") };
  if (!(await allowAttempt("admin-write", account.id, 240)))
    return { error: messageFor("admin_rate_limited") };
  const values: RecordData = {};
  for (const [key, value] of data) {
    if (key.startsWith("$ACTION")) continue;
    if (typeof value !== "string" || value.length > 100000)
      return { error: "Formularz przekracza dozwolony rozmiar." };
    values[key] = value;
  }
  const payload: RecordData = { ...values };
  for (const key of [
    "required",
    "enabled",
    "certificate",
    "expert",
    "visible",
    "new_edition",
    "confirmed",
    "suspended",
  ]) {
    if (key in payload) payload[key] = boolean(payload[key]);
  }
  for (const key of ["revision", "expected"]) {
    if (
      key in payload &&
      !mode.startsWith("legal_") &&
      !mode.startsWith("media_") &&
      mode !== "issuer"
    )
      payload[key] = validNumber(payload[key]);
  }
  if (["edit", "category", "offer", "certificate_program"].includes(mode)) {
    for (const key of [
      "goals",
      "audience",
      "prerequisites",
      "tags",
      "formats",
      "subjects",
      "courses",
      "skills",
      "competencies",
    ])
      if (key in payload) payload[key] = lines(payload[key]);
  }
  if (mode === "review_approve")
    payload.checks = Object.fromEntries(
      [
        "design",
        "illustrations",
        "practice",
        "solutions",
        "technical",
        "substantive",
        "rights",
        "expert",
      ].map((key) => [key, boolean(values[key])]),
    );
  if (mode === "question") {
    const validated = questionPayload(values);
    if (!validated.success)
      return {
        error: validated.error.issues[0]?.message ?? "Sprawdź dane pytania.",
      };
    payload.question = validated.data;
  }
  if (mode === "exam") {
    let quotas: Record<string, number> = {};
    const requested = pairs(values.module_minimums);
    if (
      requested.some(
        ([module, count]) =>
          !/^[1-9]\d{0,3}$/.test(module) || !/^[1-9]\d?$/.test(count),
      )
    )
      return { error: "Wpisz minima jako numer modułu | liczba pytań." };
    quotas = Object.fromEntries(
      requested.map(([module, count]) => [module, Number(count)]),
    );
    const checks = [
      "requires_lessons",
      "required_quiz",
      "reveal_answers",
      "grants_certificate",
      "certificate_score",
    ];
    payload.config = {
      ...Object.fromEntries(
        [
          "bank_id",
          "slug",
          "kind",
          "title",
          "summary",
          "module_position",
          "lesson_position",
          "question_count",
          "pass_percent",
          "time_minutes",
          "max_attempts",
          "cooldown_minutes",
        ].map((key) => [key, values[key]]),
      ),
      ...Object.fromEntries(checks.map((key) => [key, boolean(values[key])])),
      difficulties: data.getAll("difficulties").map(Number),
      module_minimums: quotas,
    };
  }
  if (mode === "website_save") payload.value = parseContent(values);
  if (mode === "bulk_archive") {
    const picked = data
      .getAll("selected")
      .flatMap((key) =>
        typeof key === "string" && /^SN-\d{3,15}:\d+$/.test(key)
          ? [key.split(":")]
          : [],
      );
    if (!picked.length) return { error: "Zaznacz co najmniej jeden rekord." };
    payload.ids = picked.map(([id]) => id);
    payload.revisions = Object.fromEntries(
      picked.map(([id, rev]) => [id, Number(rev)]),
    );
  }
  if (mode === "settings") {
    const configuration: Record<string, string[]> = {
      brand: ["name", "tagline", "logo", "favicon", "contact"],
      learning: ["default_exam_minutes", "pass_percent", "support_contact"],
      notifications: ["sender_name", "support_email"],
      availability: ["course_catalog", "account_registration"],
    };
    payload.value = Object.fromEntries(
      (configuration[str(values.key)] ?? []).map((key) => [
        key,
        str(values[key]),
      ]),
    );
  }
  if (mode === "price" && !/^\d{1,7}(?:[,.]\d{1,2})?$/.test(str(values.amount)))
    return { error: "Wpisz cenę w złotych, na przykład 39,99." };
  if (mode === "price")
    payload.amount = Math.round(
      Number(str(values.amount).replace(",", ".")) * 100,
    );
  if (mode === "grant" && !z.uuid().safeParse(payload.reference).success)
    return { error: "Brak identyfikatora tej operacji. Odśwież formularz." };
  const rpcOperation = mode.startsWith("website_")
    ? mode.slice(8)
    : mode.startsWith("media_")
      ? mode.slice(6)
      : mode;
  const result = await db.rpc(rule[0], { operation: rpcOperation, payload });
  if (result.error) {
    return { error: messageFor(result.error.message, result.error.code) };
  }
  revalidatePath("/administracja", "layout");
  if (rule[0] === "admin_content_update" || rule[0] === "admin_catalog_update")
    revalidatePath("/", "layout");
  const id = str(obj(result.data).id);
  if (id && mode === "create")
    redirect(`/administracja/kursy/${encodeURIComponent(id)}?tab=edycja`);
  if (id && mode === "bank")
    redirect(`/administracja/banki-pytan/${encodeURIComponent(id)}`);
  if (id && mode === "exam")
    redirect(`/administracja/egzaminy/${encodeURIComponent(id)}`);
  if (id && mode === "copy_version")
    redirect(
      `/administracja/kursy/${encodeURIComponent(id)}?wersja=${encodeURIComponent(str(obj(result.data).version))}&tab=program`,
    );
  if (id && mode === "website_save" && values.kind === "blog")
    redirect(`/administracja/blog/${encodeURIComponent(id)}`);
  return { notice: "Zapisano zmiany." };
}

export async function questionKey(id: string, edition: number) {
  if (
    !z.uuid().safeParse(id).success ||
    !Number.isInteger(edition) ||
    edition < 1 ||
    edition > 32767 ||
    !(await sameOrigin())
  )
    return { error: "Nie można otworzyć klucza." };
  const { account, db, mfa } = await getAdmin();
  if (
    !can(account.role, "questions") ||
    !mfa ||
    !(await allowAttempt("admin-answer-key", account.id, 80))
  )
    return { error: messageFor("admin_mfa_required") };
  const result = await db.rpc("admin_assessments", {
    section: "answer_key",
    filters: { id, edition },
  });
  return result.error
    ? { error: messageFor(result.error.message, result.error.code) }
    : { key: obj(obj(result.data).question) };
}

export type MfaState = { error?: string; factor?: string; qr?: string };
export async function startAdminMfa(): Promise<MfaState> {
  if (!(await sameOrigin())) return { error: "Odśwież formularz." };
  const { account } = await getAdmin();
  if (!(await allowAttempt("admin-mfa", account.id, 12)))
    return { error: messageFor("admin_rate_limited") };
  const db = await authDatabase(true);
  if (!db) return { error: "Uwierzytelnianie jest chwilowo niedostępne." };
  const factors = await db.auth.mfa.listFactors();
  if (factors.error) return { error: "Nie udało się odczytać ustawień MFA." };
  const current = factors.data.totp.find(
    (factor) => factor.status === "verified",
  );
  if (current) return { factor: current.id };
  for (const pending of factors.data.all.filter(
    (factor) => factor.factor_type === "totp" && factor.status === "unverified",
  ))
    await db.auth.mfa.unenroll({ factorId: pending.id });
  const result = await db.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: "Kursavio",
  });
  if (result.error)
    return { error: "Nie udało się rozpocząć konfiguracji MFA." };
  return { factor: result.data.id, qr: result.data.totp.qr_code };
}

export async function verifyAdminMfa(
  _state: MfaState,
  data: FormData,
): Promise<MfaState> {
  if (!(await sameOrigin())) return { error: "Odśwież formularz." };
  const { account } = await getAdmin();
  const factor = str(data.get("factor"));
  const code = str(data.get("code")).trim();
  if (!/^\d{6}$/.test(code) || !z.uuid().safeParse(factor).success)
    return { error: "Wpisz sześć cyfr z aplikacji uwierzytelniającej." };
  if (!(await allowAttempt("admin-mfa-code", account.id, 15)))
    return { error: messageFor("admin_rate_limited") };
  const db = await authDatabase(true);
  const result = await db?.auth.mfa.challengeAndVerify({
    factorId: factor,
    code,
  });
  if (!result || result.error)
    return {
      error:
        "Nie udało się potwierdzić kodu. Sprawdź aktualny kod w aplikacji.",
    };
  revalidatePath("/administracja", "layout");
  redirect("/administracja");
}

export async function sendSupport(
  _state: FormState,
  data: FormData,
): Promise<FormState> {
  if (!(await sameOrigin())) return { error: "Odśwież formularz." };
  const account = await getAccount();
  const db = await authDatabase();
  if (!account || !db) return { error: "Zaloguj się ponownie." };
  const id = str(data.get("id"));
  const result = await db.rpc("support_self_send", {
    case_id: id || null,
    category: str(data.get("category")) || null,
    title: str(data.get("title")) || null,
    body: str(data.get("body")).trim(),
  });
  if (result.error)
    return { error: messageFor(result.error.message, result.error.code) };
  revalidatePath("/panel/zgloszenia");
  redirect(`/panel/zgloszenia?sprawa=${encodeURIComponent(result.data)}`);
}
