import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { authDatabase } from "@/lib/supabase/server";
import { commerceConfig } from "./config";
import { uuid } from "./model";

function claimStorage() {
  const config = commerceConfig();
  const key = process.env.KURSAVIO_SALES_DOCUMENT_STORAGE_KEY;
  if (!config || !key) return null;
  return createClient(config.database, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
    },
  }).storage.from("kursavio-private-claims");
}
const keyFor = (claim: string, file: string) => claim + "/" + file + ".pdf";
const headers = {
  "cache-control": "private, no-store",
  "x-content-type-options": "nosniff",
};

export async function uploadClaimFile(
  claim: string,
  value: FormDataEntryValue | null,
) {
  if (
    !uuid.safeParse(claim).success ||
    !(value instanceof File) ||
    value.type !== "application/pdf" ||
    value.size < 6 ||
    value.size > 786432
  )
    return false;
  const buffer = Buffer.from(await value.arrayBuffer());
  if (buffer.subarray(0, 5).toString("ascii") !== "%PDF-") return false;
  const db = await authDatabase();
  const allowed = await db?.rpc("commerce_claim_files", {
    operation: "prepare",
    claim,
  });
  const storage = claimStorage();
  if (!storage || !allowed?.data) return false;
  const file = randomUUID();
  const uploaded = await storage.upload(keyFor(claim, file), buffer, {
    contentType: "application/pdf",
    upsert: false,
    cacheControl: "0",
  });
  if (uploaded.error) return false;
  const recorded = await db?.rpc("commerce_claim_files", {
    operation: "register",
    claim,
    file,
    payload: {
      size: buffer.length,
      sha256: createHash("sha256").update(buffer).digest("hex"),
    },
  });
  return Boolean(recorded?.data);
}

export async function claimFiles(claim: string) {
  const db = await authDatabase();
  return (await db?.rpc("commerce_claim_files", { operation: "list", claim }))
    ?.data;
}

export async function downloadClaimFile(claim: string, file: string) {
  if (!uuid.safeParse(claim).success || !uuid.safeParse(file).success)
    return new Response(null, { status: 404, headers });
  const db = await authDatabase();
  if (
    !(await db?.rpc("commerce_claim_files", { operation: "read", claim, file }))
      ?.data
  )
    return new Response(null, { status: 404, headers });
  const stored = await claimStorage()?.download(keyFor(claim, file));
  return stored?.data
    ? new Response(stored.data, {
        headers: {
          ...headers,
          "content-type": "application/pdf",
          "content-disposition":
            'attachment; filename="Kursavio-zalacznik.pdf"',
        },
      })
    : new Response(null, { status: 404, headers });
}
