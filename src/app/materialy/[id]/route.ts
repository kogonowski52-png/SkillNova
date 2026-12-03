import { z } from "zod";
import { getAccount } from "@/lib/auth/session";
import { authDatabase } from "@/lib/supabase/server";

const headers = {
  "cache-control": "private, no-store",
  "referrer-policy": "no-referrer",
};
const unavailable = () =>
  Response.json({ error: "Materiał niedostępny." }, { status: 404, headers });

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success || !(await getAccount())) return unavailable();
  const db = await authDatabase();
  const object = await db?.rpc("get_material_key", { material_id: id.data });
  if (!object?.data || object.error) return unavailable();
  const signed = await db?.storage
    .from("kursavio-private-materials")
    .createSignedUrl(object.data, 60, { download: true });
  if (signed?.error || !signed?.data) return unavailable();
  return new Response(null, {
    status: 303,
    headers: { ...headers, location: signed.data.signedUrl },
  });
}
