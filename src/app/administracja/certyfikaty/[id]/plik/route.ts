import { z } from "zod";
import { certificateSchema } from "@/domain/assessment";
import { can } from "@/lib/admin/access";
import { getAccount } from "@/lib/auth/session";
import { authDatabase } from "@/lib/supabase/server";
import { isLocalAuth } from "@/lib/supabase/config";
import { privateCertificatePdf } from "@/lib/assessment/certificate-storage";

export const runtime = "nodejs";
const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success)
    return new Response(null, { status: 404, headers });
  const [account, db] = await Promise.all([getAccount(), authDatabase()]);
  if (!account || !db || !can(account.role, "certificates"))
    return new Response(null, { status: 404, headers });
  const result = await db.rpc("admin_certificate_file", { document: id });
  const parsed = certificateSchema
    .extend({ storageKey: z.string().regex(/^[a-f0-9-]+\/[a-f0-9-]+\.pdf$/) })
    .safeParse(result.data);
  if (
    result.error ||
    !parsed.success ||
    !parsed.data.storageKey ||
    parsed.data.revoked ||
    (parsed.data.example && !isLocalAuth())
  )
    return new Response(null, { status: 404, headers });
  const { file, status } = await privateCertificatePdf(
    db,
    { ...parsed.data, storageKey: parsed.data.storageKey },
    account.id,
  );
  if (!file)
    return Response.json(
      { message: "PDF jest chwilowo niedostępny. Ponów pobranie." },
      { status, headers },
    );
  const inline = new URL(request.url).searchParams.has("podglad");
  return new Response(file, {
    headers: {
      ...headers,
      "Content-Type": "application/pdf",
      "Content-Disposition":
        (inline ? "inline" : "attachment") +
        '; filename="' +
        parsed.data.serial +
        '.pdf"',
    },
  });
}
