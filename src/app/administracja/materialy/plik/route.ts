import { createHash, createHmac } from "node:crypto";
import { z } from "zod";
import { allowAttempt, sameOrigin } from "@/lib/auth/guards";
import { getAccount } from "@/lib/auth/session";
import { authDatabase } from "@/lib/supabase/server";
import { can } from "@/lib/admin/access";
import { messageFor, obj, str } from "@/lib/admin/data";
import { identifyMedia, maxMediaBytes } from "@/lib/admin/media-validation";

export const runtime = "nodejs";
const bucket = "kursavio-private-materials";
const metadata = z.object({
  request: z.uuid(),
  course: z.string().regex(/^SN-\d{3,15}$/),
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  module: z.coerce.number().int().min(1).max(9999),
  lesson: z.coerce.number().int().min(1).max(9999),
  file_version: z.string().regex(/^\d+\.\d+\.\d+$/),
  description: z.string().max(2000),
});
function result(message: string, status: number) {
  return Response.json(
    { message },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );
}
const hash = (bytes: Buffer) =>
  createHash("sha256").update(bytes).digest("hex");
export async function POST(request: Request) {
  if (!(await sameOrigin()))
    return result("Odśwież formularz i spróbuj ponownie.", 403);
  const [account, db] = await Promise.all([getAccount(), authDatabase()]);
  if (!account || !db || !can(account.role, "media"))
    return result("Brak dostępu do biblioteki.", 403);
  if (!(await allowAttempt("admin-media", account.id, 25)))
    return result(messageFor("admin_rate_limited"), 429);
  const length = Number(request.headers.get("content-length"));
  if (!Number.isInteger(length) || length < 1 || length > maxMediaBytes + 16384)
    return result("Jednorazowy limit wynosi 25 MB.", 413);
  const secret = process.env.KURSAVIO_ADMIN_MEDIA_ATTESTATION;
  if (!secret || !/^[a-f0-9]{64}$/.test(secret))
    return result(messageFor("admin_media_unconfigured"), 503);
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!form || !(file instanceof File) || file.size > maxMediaBytes)
    return result("Wybierz prawidłowy plik.", 400);
  const parsed = metadata.safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return result("Sprawdź kurs, wersję, moduł, lekcję i wersję pliku.", 400);
  const bytes = Buffer.from(await file.arrayBuffer());
  const format = identifyMedia(file.name, bytes);
  if (!format)
    return result(
      "Zawartość pliku jest niezgodna z rozszerzeniem lub format jest niedozwolony.",
      415,
    );
  const reserved = await db.rpc("admin_media_update", {
    operation: "reserve",
    payload: {
      ...parsed.data,
      extension: format.extension,
      bytes: file.size,
      name: file.name,
    },
  });
  if (reserved.error)
    return result(messageFor(reserved.error.message, reserved.error.code), 409);
  const reservation = obj(reserved.data),
    id = str(reservation.id),
    key = str(reservation.key);
  if (reservation.state === "ready")
    return result("Plik był już przyjęty do biblioteki.", 200);
  if (!id || !key) return result("Nie udało się zarezerwować pliku.", 502);
  const storage = db.storage.from(bucket);
  const saved = await storage.upload(key, bytes, {
    contentType: format.mime,
    upsert: false,
    cacheControl: "0",
  });
  if (saved.error) {
    const previous = await storage.download(key);
    if (
      previous.error ||
      !previous.data ||
      previous.data.size !== bytes.length ||
      hash(Buffer.from(await previous.data.arrayBuffer())) !== hash(bytes)
    )
      return result("Zapis pliku nie powiódł się. Ponów tę samą próbę.", 502);
  }
  const proof = createHmac("sha256", Buffer.from(secret, "hex"))
    .update([id, account.id, key, file.size, format.mime].join("|"))
    .digest("hex");
  const finished = await db.rpc("admin_media_update", {
    operation: "finish",
    payload: { id, proof },
  });
  if (finished.error)
    return result("Plik oczekuje na potwierdzenie. Ponów tę samą próbę.", 502);
  return result("Dodano prywatny plik do biblioteki.", 201);
}

export async function DELETE() {
  if (!(await sameOrigin())) return result("Odśwież formularz.", 403);
  const [account, db] = await Promise.all([getAccount(), authDatabase()]);
  if (!account || !db || !can(account.role, "media"))
    return result("Brak uprawnień.", 403);
  const pending = await db.rpc("admin_media", { section: "pending" });
  if (pending.error || !Array.isArray(pending.data))
    return result("Nie można odczytać rezerwacji.", 502);
  let count = 0;
  for (const entry of pending.data) {
    const row = obj(entry),
      id = str(row.id),
      key = str(row.key);
    if (key) await db.storage.from(bucket).remove([key]);
    const removed = await db.rpc("admin_media_update", {
      operation: "discard",
      payload: { id },
    });
    if (!removed.error) count += 1;
  }
  return result(`Usunięte wygasłe rezerwacje: ${count}.`, 200);
}
