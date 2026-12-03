import { createClient } from "@supabase/supabase-js";
import { allowAttempt } from "@/lib/auth/guards";
import { getAccount } from "@/lib/auth/session";
import { isLocalAuth, supabaseConfig } from "@/lib/supabase/config";
import { authDatabase } from "@/lib/supabase/server";
import { getCertificate } from "@/lib/assessment/server";
import { renderCertificate } from "@/lib/assessment/certificate-pdf";

export const runtime = "nodejs";
const bucket = "kursavio-private-certificates";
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
const jobs = new Map<string, Promise<boolean>>();
async function generateFor(
  record: NonNullable<Awaited<ReturnType<typeof getCertificate>>>,
) {
  const config = supabaseConfig();
  const secret = process.env.KURSAVIO_CERTIFICATE_STORAGE_KEY;
  if (!config || !secret) return false;
  const storage = createClient(config.url, secret, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
    },
  });
  const pdf = await renderCertificate(record);
  const result = await storage.storage
    .from(bucket)
    .upload(record.storageKey, pdf, {
      contentType: "application/pdf",
      upsert: false,
      cacheControl: "0",
    });
  return (
    !result.error ||
    [409, 400].includes(
      Number((result.error as { statusCode?: string } | null)?.statusCode),
    )
  );
}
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
  const store = db.storage.from(bucket);
  let file = await store.download(record.storageKey);
  if (!file.data) {
    let task = jobs.get(record.id);
    if (!task) {
      if (
        jobs.size >= 4 ||
        !(await allowAttempt("certificate-pdf", account.id, 12))
      )
        return failures(429, true);
      // The immutable object key and conditional upload also resolve retries across replicas.
      task = generateFor(record)
        .catch(() => false)
        .finally(() => jobs.delete(record.id));
      jobs.set(record.id, task);
    }
    await task;
    file = await store.download(record.storageKey);
  }
  if (!file.data) return failures(503, true);
  const query = new URL(request.url).searchParams;
  const inline = query.has("podglad") || query.has("natywny");
  return new Response(file.data, {
    headers: {
      ...baseHeaders,
      "content-type": "application/pdf",
      "content-length": String(file.data.size),
      "content-disposition": `${inline ? "inline" : "attachment"}; filename="${record.serial}.pdf"`,
    },
  });
}
