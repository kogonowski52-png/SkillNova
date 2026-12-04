import { z } from "zod";
import { allowAttempt } from "@/lib/auth/guards";
import { getAccount } from "@/lib/auth/session";
import { authDatabase } from "@/lib/supabase/server";
import { projectFile, verifiedProjectBytes } from "@/lib/projects/server";

export const runtime = "nodejs";
const headers = {
  "cache-control": "private, no-store",
  "content-security-policy":
    "sandbox; default-src 'none'; frame-ancestors 'none'",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
};
function unavailable() {
  return Response.json(
    { error: "Paczka niedostępna." },
    { status: 404, headers },
  );
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return unavailable();
  const [account, db] = await Promise.all([getAccount(), authDatabase()]);
  if (
    !account ||
    !db ||
    !(await allowAttempt("project-download", account.id, 100))
  )
    return unavailable();
  const info = await db.rpc("project_package_info", { target: id.data });
  const result = projectFile.safeParse(info.data);
  if (info.error || !result.success) return unavailable();
  const bytes = await verifiedProjectBytes(db, account.id, result.data);
  if (!bytes) return unavailable();
  return new Response(new Uint8Array(bytes), {
    headers: {
      ...headers,
      "content-type": "application/zip",
      "content-length": String(bytes.length),
      "content-disposition": 'attachment; filename="' + result.data.name + '"',
    },
  });
}
