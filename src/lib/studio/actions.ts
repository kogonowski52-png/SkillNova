"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { allowAttempt, sameOrigin } from "@/lib/auth/guards";
import {
  getAdmin,
  messageFor,
  obj,
  str,
  type RecordData,
} from "@/lib/admin/data";
import { can } from "@/lib/admin/access";
import { lmsSlug } from "@/domain/learning";
import { validateDocument } from "@/domain/studio/blocks";
import { courseId, studioVersion, teachingPath } from "./data";

export type StudioState = {
  error?: string;
  notice?: string;
  revision?: number;
  conflict?: boolean;
};
const explanation: Record<string, string> = {
  studio_move_assessment:
    "Najpierw dostosuj przypisanie quizu tej lekcji w edytorze egzaminów.",
  studio_move_module_full: "Moduł docelowy zawiera już 120 lekcji.",
  studio_invalid_document:
    "Sprawdź zawartość lekcji i pliki przypisane do tej pozycji.",
  studio_stale_package:
    "Docelowa wersja zmieniła się od sprawdzenia paczki. Utwórz nowy raport próbny.",
  studio_worker_unavailable:
    "Brak odpowiedzi workera treści w ciągu ostatnich 90 sekund.",
};
const feedback = (message: string, code: string): StudioState => ({
  error: explanation[message] ?? messageFor(message, code),
  conflict: message === "admin_conflict",
});

export async function saveStudioLesson(input: unknown): Promise<StudioState> {
  const request = z
    .object({
      course: courseId,
      version: studioVersion,
      lesson: lmsSlug,
      revision: z.number().int().min(0),
      title: z.string().trim().min(2).max(180),
      minutes: z.number().int().min(1).max(600),
      required: z.boolean(),
      format: z.enum(["reading", "practice", "audio", "video"]),
      content: z.unknown(),
    })
    .safeParse(input);
  if (!request.success)
    return { error: "Sprawdź tytuł, czas i metadane lekcji." };
  const content = validateDocument(request.data.content);
  if (!content.data) return { error: content.error };
  if (!(await sameOrigin())) return { error: "Odśwież sesję przed zapisem." };
  const { db, account } = await getAdmin();
  if (!can(account.role, "author"))
    return { error: "Brak uprawnienia do edycji." };
  if (!(await allowAttempt("studio-lesson", account.id, 300)))
    return { error: "Za dużo zapisów. Zmiany pozostają w otwartej karcie." };
  const result = await db.rpc("studio_write", {
    operation: "save",
    payload: { ...request.data, content: content.data },
  });
  if (result.error) return feedback(result.error.message, result.error.code);
  const revision = obj(result.data).revision;
  return typeof revision === "number"
    ? { notice: "Zapisano szkic", revision }
    : { error: "Brak potwierdzenia zapisu." };
}

const operations = [
  "module",
  "relocate",
  "lesson",
  "duplicate",
  "restore",
  "note",
  "resolve",
  "task",
  "assign",
  "source",
  "template",
] as const;
export async function studioForm(
  operation: (typeof operations)[number],
  _state: StudioState,
  form: FormData,
): Promise<StudioState> {
  if (!operations.includes(operation) || !(await sameOrigin()))
    return { error: "Odśwież formularz i spróbuj ponownie." };
  const { account, db } = await getAdmin();
  if (
    !can(
      account.role,
      ["note", "resolve", "assign"].includes(operation) ? "publish" : "author",
    )
  )
    return { error: "Brak uprawnień do tej operacji." };
  if (!(await allowAttempt("studio-form", account.id, 200)))
    return { error: "Za dużo operacji. Spróbuj ponownie później." };
  const payload: RecordData = {};
  for (const [key, value] of form) {
    if (key.startsWith("$ACTION")) continue;
    if (typeof value !== "string" || value.length > 300000)
      return { error: "Przekroczono rozmiar danych." };
    if (value !== "") payload[key] = value;
  }
  if (operation === "template") {
    try {
      const parsed = JSON.parse(str(payload.content));
      if (payload.kind === "lesson") {
        const document = validateDocument(parsed);
        if (!document.data) return { error: document.error };
        payload.content = document.data;
      } else {
        const modules = z
          .array(z.string().trim().min(2).max(180))
          .min(1)
          .max(15)
          .safeParse(parsed);
        if (!modules.success)
          return {
            error: "Szablon kursu wymaga od jednego do piętnastu modułów.",
          };
        payload.content = modules.data;
      }
    } catch {
      return { error: "Nie udało się odczytać szablonu." };
    }
  } else if (
    !courseId.safeParse(payload.course).success ||
    !studioVersion.safeParse(payload.version).success
  ) {
    return { error: "Sprawdź kurs i wydanie." };
  }
  if (operation === "source" && typeof payload.lessons === "string")
    payload.lessons = payload.lessons.split(/\s+/).filter(Boolean);
  if (operation === "assign") payload.update = payload.update === "on";
  if (operation === "relocate") {
    const details = z
      .object({
        course: courseId,
        version: studioVersion,
        lesson: lmsSlug,
        destination: z.coerce.number().int().min(1).max(100),
        revision: z.coerce.number().int().min(0),
      })
      .safeParse(payload);
    if (!details.success)
      return { error: "Sprawdź lekcję, wydanie i moduł docelowy." };
    const { course, version, lesson, destination, revision } = details.data;
    const moved = await db.rpc("studio_move_lesson", {
      target: course,
      edition: version,
      lesson_slug: lesson,
      destination,
      expected: revision,
    });
    if (moved.error) return feedback(moved.error.message, moved.error.code);
    revalidatePath(teachingPath(course, "program"), "page");
    return { notice: "Lekcja została przeniesiona." };
  }
  const result = await db.rpc("studio_write", { operation, payload });
  if (result.error) return feedback(result.error.message, result.error.code);
  revalidatePath("/administracja/studio", "layout");
  const slug = str(obj(result.data).lesson);
  if ((operation === "lesson" || operation === "duplicate") && slug)
    redirect(
      teachingPath(
        str(payload.course),
        "lekcje/" + encodeURIComponent(slug),
        str(payload.version),
      ),
    );
  return { notice: "Zapisano zmianę." };
}

export async function moveStudioOrder(input: unknown): Promise<StudioState> {
  const parsed = z
    .object({
      course: courseId,
      version: studioVersion,
      revision: z.number().int().min(0),
      module: z.number().int().positive().optional(),
      order: z.array(z.number().int().positive()).min(1).max(120),
    })
    .safeParse(input);
  if (!parsed.success || !(await sameOrigin()))
    return { error: "Sprawdź kolejność elementów." };
  const { db, account } = await getAdmin();
  if (!(await allowAttempt("studio-order", account.id, 160)))
    return { error: "Spróbuj ponownie później." };
  const result = await db.rpc("studio_write", {
    operation: "order",
    payload: parsed.data,
  });
  if (result.error) return feedback(result.error.message, result.error.code);
  revalidatePath("/administracja/studio", "layout");
  return {
    notice: "Zapisano kolejność.",
    revision: obj(result.data).course_revision as number,
  };
}

export async function loadStudioRevision(input: unknown) {
  const query = z
    .object({
      course: courseId,
      version: studioVersion,
      lesson: lmsSlug,
      revision: z.number().int().min(0),
    })
    .safeParse(input);
  if (!query.success || !(await sameOrigin())) return null;
  const { db } = await getAdmin();
  const response = await db.rpc("studio_read", {
    section: "revision",
    filters: query.data,
  });
  const body = validateDocument(obj(response.data).content);
  return body.data ?? null;
}

export async function createStudioCourse(
  _state: StudioState,
  form: FormData,
): Promise<StudioState> {
  if (!(await sameOrigin())) return { error: "Odśwież formularz." };
  const { db, account } = await getAdmin();
  if (
    !can(account.role, "author") ||
    !(await allowAttempt("studio-create", account.id, 20))
  )
    return { error: "Nie można teraz utworzyć szkicu." };
  const plan = Object.fromEntries(
    [...form].filter(
      ([key, value]) =>
        !key.startsWith("$ACTION") &&
        typeof value === "string" &&
        value.length <= 15000,
    ),
  );
  const result = await db.rpc("studio_write", {
    operation: "create",
    payload: plan,
  });
  if (result.error) return feedback(result.error.message, result.error.code);
  const id = str(obj(result.data).id);
  if (!id) return { error: "Brak potwierdzenia utworzenia szkicu." };
  revalidatePath("/administracja/studio", "layout");
  redirect(teachingPath(id, "program"));
}

export async function studioJobForm(
  operation: "handbook" | "enqueue" | "cancel" | "retry_book" | "retry_import",
  _state: StudioState,
  form: FormData,
): Promise<StudioState> {
  if (
    !["handbook", "enqueue", "cancel", "retry_book", "retry_import"].includes(
      operation,
    ) ||
    !(await sameOrigin())
  )
    return { error: "Odśwież formularz." };
  const { db, account, mfa } = await getAdmin();
  const sensitive = operation === "enqueue" || operation === "retry_import";
  if (!can(account.role, sensitive ? "publish" : "author"))
    return { error: "Brak uprawnień do tej operacji." };
  if (sensitive && !mfa)
    return { error: "Potwierdź dostęp MFA, aby zatwierdzić import." };
  const values = Object.fromEntries(
    [...form].filter(
      ([key, value]) =>
        !key.startsWith("$ACTION") &&
        typeof value === "string" &&
        value.length <= 512,
    ),
  );
  const result = await db.rpc("studio_jobs_write", {
    operation,
    payload: {
      ...values,
      confirmed: values.confirmed === "on",
      solutions: values.solutions === "on",
    },
  });
  if (result.error) return feedback(result.error.message, result.error.code);
  revalidatePath("/administracja/studio", "layout");
  return {
    notice:
      operation === "handbook"
        ? "Zlecono generowanie. Odśwież listę, aby sprawdzić wynik."
        : "Zapisano stan zadania.",
  };
}

export async function enqueueStudioBatch(
  _state: StudioState,
  form: FormData,
): Promise<StudioState> {
  if (!(await sameOrigin())) return { error: "Odśwież formularz." };
  const { db, account, mfa } = await getAdmin();
  if (!can(account.role, "publish") || !mfa)
    return {
      error: "Zatwierdzenie partii wymaga uprawnienia i aktywnego MFA.",
    };
  if (form.get("confirmed") !== "on")
    return { error: "Potwierdź sprawdzenie zaznaczonych raportów." };
  const parsed = z
    .array(
      z
        .string()
        .regex(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}:[0-9a-f]{64}$/),
    )
    .min(1)
    .max(12)
    .safeParse(form.getAll("job"));
  if (!parsed.success)
    return { error: "Wybierz od 1 do 12 zweryfikowanych raportów." };
  const selection = parsed.data.map((value) => {
    const [id, digest] = value.split(":");
    return { id, digest };
  });
  const result = await db.rpc("studio_batch_enqueue", { selection });
  if (result.error) return feedback(result.error.message, result.error.code);
  revalidatePath("/administracja/studio/import");
  return {
    notice:
      result.data === 1
        ? "Dodano do kolejki 1 paczkę."
        : `Dodano do kolejki ${result.data} paczek.`,
  };
}
