import { machineSignature } from "./simulator";
import { commerceConfig } from "./config";

type Operation =
  "event" | "delay" | "tick" | "finance_tick" | "mail_claim" | "mail_ack";

export async function machine(operation: Operation, payload: object) {
  const config = commerceConfig();
  const key = process.env.KURSAVIO_SUPABASE_PUBLISHABLE_KEY;
  if (!config || !key) throw new Error("commerce_disabled");
  const raw = JSON.stringify(payload);
  const issued = Math.floor(Date.now() / 1000);
  const signature = machineSignature(config.machineKey, operation, issued, raw);
  const res = await fetch(
    new URL("/rest/v1/rpc/commerce_machine", config.database),
    {
      method: "POST",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
      headers: {
        apikey: key,
        "content-type": "application/json",
        ...(!key.startsWith("sb_publishable_") && {
          Authorization: `Bearer ${key}`,
        }),
      },
      body: JSON.stringify({ operation, raw, issued, signature }),
    },
  );
  if (!res.ok) throw new Error("commerce_storage_error");
  return { data: (await res.json()) as unknown };
}
