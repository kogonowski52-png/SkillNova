import { createClient } from "@supabase/supabase-js";
import { uuid } from "./model";
import { financialDocument } from "./finance-model";
import { financeRead } from "./finance";
import { renderSalesPdf } from "./sales-pdf";
import { commerceConfig } from "./config";

const headers = {
  "cache-control": "private, no-store",
  "x-content-type-options": "nosniff",
};
const bucket = "kursavio-private-sales";

export async function downloadSalesDocument(id: string, admin = false) {
  if (!uuid.safeParse(id).success)
    return new Response(null, { status: 404, headers });
  const config = commerceConfig();
  const document = financialDocument.safeParse(
    await financeRead(admin ? "document" : "my_document", { id }),
  ).data;
  if (!config || !document) return new Response(null, { status: 404, headers });
  const secret = process.env.KURSAVIO_SALES_DOCUMENT_STORAGE_KEY;
  if (!secret) return new Response(null, { status: 503, headers });
  try {
    const storage = createClient(config.database, secret, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      global: {
        fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
      },
    }).storage.from(bucket);
    const key = document.id + "/v" + document.version + ".pdf";
    let file = (await storage.download(key)).data;
    if (!file) {
      const pdf = await renderSalesPdf(document);
      await storage.upload(key, Buffer.from(pdf), {
        contentType: "application/pdf",
        cacheControl: "0",
        upsert: false,
      });
      file = (await storage.download(key)).data;
    }
    if (!file) return new Response(null, { status: 503, headers });
    return new Response(file, {
      headers: {
        ...headers,
        "content-type": "application/pdf",
        "content-disposition": `attachment; filename="Kursavio-TEST-KV-${document.number}.pdf"`,
      },
    });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
