import { createHmac } from "node:crypto";
import { z } from "zod";
import { commerceConfig, localOrigin } from "../commerce/config";

export function marketingConfig() {
  const commerce = commerceConfig();
  const mailpit = localOrigin(process.env.KURSAVIO_COMMERCE_MAILPIT_URL);
  const key = process.env.KURSAVIO_SUPABASE_PUBLISHABLE_KEY;
  if (
    !commerce ||
    !mailpit ||
    !key ||
    process.env.KURSAVIO_MARKETING_MODE !== "mailpit"
  )
    return null;
  return { ...commerce, mailpit, key };
}
export async function marketingMachine(operation: string, data: object) {
  const config = marketingConfig();
  if (!config) return null;
  const raw = JSON.stringify(data);
  const issued = Math.floor(Date.now() / 1000);
  const signature = createHmac("sha256", Buffer.from(config.machineKey, "hex"))
    .update(["kursavio-marketing-v1", operation, issued, raw].join("\n"))
    .digest("hex");
  const response = await fetch(
    new URL("/rest/v1/rpc/marketing_machine", config.database),
    {
      method: "POST",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
      headers: {
        apikey: config.key,
        "content-type": "application/json",
        ...(!config.key.startsWith("sb_publishable_") && {
          Authorization: "Bearer " + config.key,
        }),
      },
      body: JSON.stringify({ operation, raw, issued, signature }),
    },
  );
  if (!response.ok) throw new Error("marketing_request_failed");
  return (await response.json()) as unknown;
}
export async function mailpitHasTag(origin: string, tag: string) {
  const search = new URL("/api/v1/search", origin);
  search.searchParams.set("query", "tag:" + tag);
  const found = await fetch(search, {
    redirect: "error",
    signal: AbortSignal.timeout(6000),
  });
  if (!found.ok) throw new Error("mailpit_search_failed");
  return (
    z.object({ count: z.int().nonnegative() }).parse(await found.json()).count >
    0
  );
}
