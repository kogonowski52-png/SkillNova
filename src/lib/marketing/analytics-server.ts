import "server-only";
import { createHmac, randomUUID } from "node:crypto";
import { commerceConfig } from "@/lib/commerce/config";
import { publicDatabase } from "@/lib/supabase/server";
import type { z } from "zod";
import type { analyticsEvent } from "./analytics";

export function analyticsConfig() {
  return process.env.KURSAVIO_ANALYTICS_MODE === "local"
    ? commerceConfig()
    : null;
}

export async function collectAnalytics(event: z.infer<typeof analyticsEvent>) {
  const config = analyticsConfig();
  const database = publicDatabase();
  if (!config || !database) return false;
  const raw = JSON.stringify({ ...event, nonce: randomUUID() });
  const issued = Math.floor(Date.now() / 1000);
  const signature = createHmac("sha256", Buffer.from(config.machineKey, "hex"))
    .update(["kursavio-analytics-v1", issued, raw].join("\n"))
    .digest("hex");
  const { error } = await database.rpc("analytics_record_local", {
    raw,
    issued,
    signature,
  });
  return !error;
}
