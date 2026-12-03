import { createClient } from "@supabase/supabase-js";
import type { Certificate } from "@/domain/assessment";
import { renderCertificate } from "@/lib/assessment/certificate-pdf";
import { allowAttempt } from "@/lib/auth/guards";
import { supabaseConfig } from "@/lib/supabase/config";
import type { authDatabase } from "@/lib/supabase/server";

export const certificateBucket = "kursavio-private-certificates";
const jobs = new Map<string, Promise<boolean>>();
async function generateFor(record: Certificate & { storageKey: string }) {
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
    .from(certificateBucket)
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
export async function privateCertificatePdf(
  db: NonNullable<Awaited<ReturnType<typeof authDatabase>>>,
  record: Certificate & { storageKey: string },
  actor: string,
) {
  const store = db.storage.from(certificateBucket);
  let file = await store.download(record.storageKey);
  if (!file.data) {
    let task = jobs.get(record.id);
    if (!task) {
      if (jobs.size >= 4 || !(await allowAttempt("certificate-pdf", actor, 12)))
        return { file: null, status: 429 };
      task = generateFor(record)
        .catch(() => false)
        .finally(() => jobs.delete(record.id));
      jobs.set(record.id, task);
    }
    await task;
    file = await store.download(record.storageKey);
  }
  return { file: file.data, status: file.data ? 200 : 503 };
}
