import { z } from "zod";
import { allowAttempt, sameOrigin } from "@/lib/auth/guards";
import { getAccount } from "@/lib/auth/session";
import { can } from "@/lib/admin/access";
import { authDatabase } from "@/lib/supabase/server";
import { inspectProjectZip, projectZipLimit } from "@/lib/projects/archive";
import {
  boundedBody,
  projectCourse,
  projectDigest,
  projectFile,
  projectStorage,
  projectValidationProof,
  projectVersion,
  verifiedProjectBytes,
} from "@/lib/projects/server";

export const runtime = "nodejs";
const scope = z.object({ course: projectCourse, version: projectVersion });
const lesson = scope.extend({
  module: z.coerce.number().int().min(1).max(9999),
  lesson: z.coerce.number().int().min(1).max(9999),
});
const review = scope.extend({ id: z.uuid(), digest: projectDigest });
const result = (message: string, status: number) =>
  Response.json(
    { message },
    { status, headers: { "cache-control": "private, no-store" } },
  );

function back(request: Request, data: z.infer<typeof scope>, state: string) {
  const url = new URL(
    "/administracja/studio/" + data.course + "/materialy",
    request.url,
  );
  url.searchParams.set("wersja", data.version);
  url.searchParams.set("projekt", state);
  return Response.redirect(url, 303);
}

export async function POST(request: Request) {
  if (!(await sameOrigin()))
    return result("Odśwież formularz i ponów próbę.", 403);
  const [account, db] = await Promise.all([getAccount(), authDatabase()]);
  if (!account || !db || !can(account.role, "media"))
    return result("Brak dostępu do paczek projektowych.", 403);
  if (!(await allowAttempt("project-management", account.id, 40)))
    return result("Przekroczono limit operacji.", 429);
  const claims = await db.auth.getClaims();
  if (claims.data?.claims.aal !== "aal2")
    return result("Wymagana jest aktywna sesja MFA.", 403);

  const raw = await boundedBody(request, projectZipLimit + 16384);
  if (!raw) return result("Paczka wraz z formularzem przekracza limit.", 413);
  const form = await new Response(new Uint8Array(raw), {
    headers: { "content-type": request.headers.get("content-type") ?? "" },
  })
    .formData()
    .catch(() => null);
  if (!form) return result("Formularz zawiera nieprawidłowe dane.", 400);
  const fields = Object.fromEntries(form);
  if (fields.intent === "approve" || fields.intent === "retire") {
    if (!can(account.role, "publish"))
      return result("Decyzja wymaga uprawnień administracyjnych.", 403);
    const parsed = review.safeParse(fields);
    if (!parsed.success) return result("Brak poprawnej wersji lub sumy.", 400);
    const changed = await db.rpc("project_package_write", {
      operation: fields.intent,
      payload: { ...parsed.data, reviewed: fields.reviewed === "yes" },
    });
    if (changed.error)
      return result(
        "Decyzja wymaga właściwego stanu i niezależnej recenzji dokładnie tej paczki.",
        409,
      );
    return back(request, parsed.data, fields.intent);
  }

  const file = form.get("file");
  const parsed = lesson.safeParse(fields);
  if (fields.intent !== "upload" || !parsed.success || !(file instanceof File))
    return result("Wybierz lekcję i plik ZIP.", 400);
  const bytes = Buffer.from(await file.arrayBuffer());
  let checked: ReturnType<typeof inspectProjectZip>;
  try {
    checked = inspectProjectZip(file.name, bytes);
  } catch (error) {
    return result(
      error instanceof Error ? error.message : "Paczka nie przeszła kontroli.",
      415,
    );
  }
  const reserved = await db.rpc("project_package_write", {
    operation: "reserve",
    payload: {
      ...parsed.data,
      name: file.name,
      digest: checked.digest,
      bytes: bytes.length,
    },
  });
  const entry = z
    .object({ id: z.uuid(), key: z.string(), state: z.string() })
    .safeParse(reserved.data);
  if (!entry.success || reserved.error)
    return result(
      "Nie udało się przypisać paczki do tej wersji i lekcji.",
      409,
    );
  if (entry.data.state !== "reserved")
    return back(request, parsed.data, "upload");
  const item = projectFile.safeParse({
    ...entry.data,
    name: file.name,
    digest: checked.digest,
    bytes: bytes.length,
  });
  if (!item.success) return result("Niepoprawna rezerwacja paczki.", 502);
  const proof = projectValidationProof(account.id, item.data);
  if (!proof) return result("Brak skonfigurowanej atestacji paczek.", 503);
  const saved = await projectStorage(db, account.id, item.data.key, bytes);
  await saved?.body?.cancel();
  if (!(await verifiedProjectBytes(db, account.id, item.data)))
    return result(
      "Zapis nie przeszedł porównania SHA-256. Ponów tę samą próbę.",
      502,
    );
  const finished = await db.rpc("project_package_write", {
    operation: "validate",
    payload: { id: item.data.id, digest: checked.digest, proof },
  });
  if (finished.error)
    return result("Nie można zatwierdzić wyniku kontroli.", 502);
  return back(request, parsed.data, "upload");
}
