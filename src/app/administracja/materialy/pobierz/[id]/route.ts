import { z } from "zod";
import { getAccount } from "@/lib/auth/session";
import { authDatabase } from "@/lib/supabase/server";
import { can } from "@/lib/admin/access";
import { obj, str } from "@/lib/admin/data";

const safePreview = ["image/png", "image/jpeg", "image/webp", "application/pdf", "audio/mpeg", "video/mp4"];
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success)
    return new Response(null, { status: 404 });
  const [account, db] = await Promise.all([getAccount(), authDatabase()]);
  if (!account || !db || !can(account.role, "media"))
    return new Response(null, { status: 404 });
  const found = await db.rpc("admin_media", {
    section: "file",
    filters: { id },
  });
  const file = obj(found.data),
    key = str(file.key),
    type = str(file.type, "application/octet-stream");
  if (found.error || !key) return new Response(null, { status: 404 });
  const signed = await db.storage
    .from("kursavio-private-materials")
    .createSignedUrl(key, 30);
  if (signed.error) return new Response(null, { status: 404 });
  const upstream = await fetch(signed.data.signedUrl, { cache: "no-store" });
  if (!upstream.ok || !upstream.body)
    return new Response(null, { status: 404 });
  const preview =
    new URL(request.url).searchParams.has("podglad") &&
    safePreview.includes(type);
  const extension =
    key
      .split(".")
      .at(-1)
      ?.replace(/[^a-z0-9]/gi, "") || "dat";
  return new Response(upstream.body, {
    headers: {
      "Content-Type": preview ? type : "application/octet-stream",
      "Content-Disposition": preview
        ? "inline"
        : `attachment; filename="kursavio-material.${extension}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": "sandbox; default-src 'none'",
    },
  });
}
