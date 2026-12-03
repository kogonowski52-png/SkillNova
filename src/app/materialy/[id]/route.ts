import { z } from "zod";
import { inlineMaterialTypes } from "@/domain/learning";
import { getAccount } from "@/lib/auth/session";
import { authDatabase } from "@/lib/supabase/server";

const headers = {
  "cache-control": "private, no-store",
  "referrer-policy": "no-referrer",
  "x-content-type-options": "nosniff",
};
const unavailable = () =>
  Response.json({ error: "Materiał niedostępny." }, { status: 404, headers });
const material = z.object({
  key: z.string(),
  mime: z.string().nullable(),
  bytes: z.number().int().positive().max(52_428_800).nullable(),
  name: z.string().nullable(),
});

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success || !(await getAccount())) return unavailable();
  const db = await authDatabase();
  if (!db) return unavailable();
  const info = await db.rpc("lms_material_info", { material_id: id.data });
  const parsed = material.safeParse(info.data);
  if (!parsed.success || info.error) return unavailable();
  const { key, mime, bytes, name } = parsed.data;
  const options = new URL(request.url).searchParams;
  const view = options.get("podglad") === "1";
  const native = options.get("natywny") === "1";
  if (native && mime !== "application/pdf") return unavailable();
  if (
    view &&
    (!mime || !bytes || !inlineMaterialTypes.some((type) => type === mime))
  )
    return unavailable();
  const extension = /\.[a-z0-9]+$/i.exec(key)?.[0] ?? "";
  const safeName = name?.replace(/[\r\n"\\/]/g, "_");
  const download = safeName
    ? safeName.endsWith(extension)
      ? safeName
      : safeName + extension
    : true;
  const signed = await db.storage
    .from("kursavio-private-materials")
    .createSignedUrl(key, 60, view || native ? undefined : { download });
  if (!signed.data || signed.error) return unavailable();
  if (!view)
    return new Response(null, {
      status: 303,
      headers: { ...headers, location: signed.data.signedUrl },
    });
  const range = request.headers.get("range");
  if (range && !/^bytes=(?:\d{1,12}-\d{0,12}|-\d{1,12})$/.test(range))
    return new Response(null, { status: 416, headers });
  try {
    const upstream = await fetch(signed.data.signedUrl, {
      cache: "no-store",
      redirect: "error",
      signal: request.signal,
      headers: range
        ? { range, "accept-encoding": "identity" }
        : { "accept-encoding": "identity" },
    });
    if (upstream.status === 416)
      return new Response(null, { status: 416, headers });
    const contentType = upstream.headers
      .get("content-type")
      ?.split(";", 1)[0]
      .toLowerCase();
    const length = Number(upstream.headers.get("content-length"));
    if (
      !upstream.ok ||
      !upstream.body ||
      !bytes ||
      contentType !== mime ||
      length > bytes
    ) {
      await upstream.body?.cancel();
      return unavailable();
    }
    const output = new Headers({
      ...headers,
      "content-type": mime!,
      "content-disposition": "inline",
      "content-security-policy":
        "sandbox; default-src 'none'; frame-ancestors 'self'",
    });
    if (upstream.status === 200) output.set("content-length", String(bytes));
    for (const header of ["content-range", "accept-ranges", "content-length"]) {
      const value = upstream.headers.get(header);
      if (value) output.set(header, value);
    }
    return new Response(upstream.body, {
      status: upstream.status,
      headers: output,
    });
  } catch {
    return unavailable();
  }
}
