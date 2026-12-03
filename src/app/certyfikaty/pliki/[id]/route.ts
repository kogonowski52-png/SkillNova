import { getAccount } from "@/lib/auth/session";
import { isLocalAuth } from "@/lib/supabase/config";
import { authDatabase } from "@/lib/supabase/server";
import { getCertificate } from "@/lib/assessment/server";
import { privateCertificatePdf } from "@/lib/assessment/certificate-storage";

export const runtime = "nodejs";
const baseHeaders = {
  "cache-control": "private, no-store",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "x-robots-tag": "noindex",
};
const failures = (status: number, retryable = false) =>
  Response.json(
    {
      error: retryable
        ? "Plik jest chwilowo niedostępny. Ponów pobranie."
        : "Certyfikat jest niedostępny.",
    },
    {
      status,
      headers: { ...baseHeaders, ...(retryable ? { "retry-after": "5" } : {}) },
    },
  );
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const account = await getAccount();
  if (!account) return failures(404);
  const record = await getCertificate((await params).id);
  if (!record || record.revoked || (record.example && !isLocalAuth()))
    return failures(404);
  const db = await authDatabase();
  if (!db) return failures(503, true);
  const { file, status } = await privateCertificatePdf(db, record, account.id);
  if (!file) return failures(status, true);
  const query = new URL(request.url).searchParams;
  const inline = query.has("podglad") || query.has("natywny");
  return new Response(file, {
    headers: {
      ...baseHeaders,
      "content-type": "application/pdf",
      "content-length": String(file.size),
      "content-disposition": `${inline ? "inline" : "attachment"}; filename="${record.serial}.pdf"`,
    },
  });
}
