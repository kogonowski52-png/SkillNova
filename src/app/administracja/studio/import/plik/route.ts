import { sha256 } from "@/lib/studio/archive";
import { z } from "zod";
import { can } from "@/lib/admin/access";
import { obj, str } from "@/lib/admin/data";
import { allowAttempt, sameOrigin } from "@/lib/auth/guards";
import { getAccount } from "@/lib/auth/session";
import { authDatabase } from "@/lib/supabase/server";
import { zipLimit } from "@/domain/studio/package";
import { inspectPackage } from "@/lib/studio/inspect";

export const runtime = "nodejs";
const response = (value: Record<string, unknown>, status: number) =>
  Response.json(value, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
export async function POST(request: Request) {
  if (!(await sameOrigin()))
    return response({ error: "Odśwież formularz i spróbuj ponownie." }, 403);
  const [account, db] = await Promise.all([getAccount(), authDatabase()]);
  if (!account || !db || !can(account.role, "author"))
    return response({ error: "Brak uprawnienia do importu." }, 403);
  if (!(await allowAttempt("studio-zip", account.id, 16)))
    return response(
      { error: "Za dużo przesłań. Odczekaj przed ponowieniem." },
      429,
    );
  const wire = Number(request.headers.get("content-length"));
  if (!Number.isInteger(wire) || wire < 1 || wire > zipLimit + 16384)
    return response({ error: "Paczka ZIP nie może przekraczać 40 MiB." }, 413);
  const data = await request.formData().catch(() => null);
  const file = data?.get("package");
  if (
    !(file instanceof File) ||
    !file.name.toLowerCase().endsWith(".zip") ||
    file.size < 1 ||
    file.size > zipLimit
  )
    return response({ error: "Wybierz paczkę kursu w formacie ZIP." }, 400);
  const bytes = Buffer.from(await file.arrayBuffer());
  let checked: ReturnType<typeof inspectPackage>;
  try {
    checked = inspectPackage(bytes);
  } catch (error) {
    const validation =
      error instanceof z.ZodError
        ? "Niepoprawne pole: " +
          (error.issues[0]?.path.join(".") || "struktura paczki") +
          "."
        : error instanceof Error
          ? error.message
          : "Nieprawidłowa paczka.";
    return response(
      { error: validation.replace(/[<>]/g, "").slice(0, 420) },
      422,
    );
  }
  const queued = await db.rpc("studio_jobs_write", {
    operation: "allocate",
    payload: { size: file.size, report: checked.report },
  });
  if (queued.error)
    return response(
      { error: "Nie można przygotować zadania dla tej paczki." },
      409,
    );
  const row = obj(queued.data),
    id = str(row.id),
    key = str(row.key);
  if (!id || !key)
    return response({ error: "Nie udało się zarezerwować paczki." }, 502);
  if (row.state === "receiving") {
    const store = db.storage.from("kursavio-studio-inbox");
    const result = await store.upload(key, bytes, {
      upsert: false,
      contentType: "application/zip",
      cacheControl: "0",
    });
    if (result.error) {
      const previous = await store.download(key);
      if (
        previous.error ||
        previous.data.size !== file.size ||
        sha256(Buffer.from(await previous.data.arrayBuffer())) !==
          checked.report.digest
      ) {
        return response(
          {
            error: "Prywatny magazyn nie przyjął paczki. Ponów tę samą próbę.",
          },
          502,
        );
      }
    }
    const dry = await db.rpc("studio_jobs_write", {
      operation: "dry_run",
      payload: { job: id },
    });
    if (dry.error)
      return response(
        {
          error:
            "Paczka oczekuje na potwierdzenie rozmiaru. Ponów tę samą próbę.",
        },
        502,
      );
  }
  return response({ id }, 201);
}
