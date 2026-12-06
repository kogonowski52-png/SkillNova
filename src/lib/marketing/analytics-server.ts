import "server-only";
import { createHmac, randomUUID } from "node:crypto";
import { commerceConfig } from "@/lib/commerce/config";
import { publicDatabase } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { analyticsVisitCookie, type LocalAnalyticsEvent } from "./analytics";
import { currentPrivacy, privacyCookie, privacyHistory } from "./privacy";

export const visitId = z.uuid();

export function analyticsConfig() {
  return process.env.KURSAVIO_ANALYTICS_MODE === "local"
    ? commerceConfig()
    : null;
}

export async function collectAnalytics(
  event: LocalAnalyticsEvent,
  session: string,
  nonce: string = randomUUID(),
) {
  const config = analyticsConfig();
  const database = publicDatabase();
  if (!config || !database) return false;
  const raw = JSON.stringify({ ...event, nonce, session });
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

// The calling actions have already verified origin and completed the operation.
export async function collectCompletedAction(
  event: Extract<
    LocalAnalyticsEvent,
    { event: "add_payment_info" | "sign_up" | "generate_lead" }
  >,
  nonce?: string,
) {
  if (!analyticsConfig()) return;
  const store = await cookies();
  if (
    !currentPrivacy(privacyHistory(store.get(privacyCookie)?.value))?.analytics
  )
    return;
  const session = visitId.safeParse(
    store.get(analyticsVisitCookie)?.value,
  ).data;
  if (!session) return;
  try {
    await collectAnalytics(event, session, nonce);
  } catch {
    // The local collector must not change the result of an account or payment action.
  }
}
