"use server";

import { collectCompletedAction } from "@/lib/marketing/analytics-server";

import { createHash, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { allowAttempt, sameOrigin } from "@/lib/auth/guards";
import { requireAccount } from "@/lib/auth/session";
import { authDatabase } from "@/lib/supabase/server";
import { activeGateway, commerceConfig, simulatorEnabled } from "./config";
import { startGatewayAttempt } from "./gateway-service";
import { machine } from "./machine";
import { errors, paymentInput, scenario, uuid } from "./model";
import { customerAttempt, syncGuestCart } from "./server";
import { signedBody, simulator } from "./simulator";

export type ActionResult = { error?: string; notice?: string };
function errorResult(data: unknown): ActionResult {
  const code = (data as { error?: string } | null)?.error ?? "offline";
  return { error: errors[code] ?? errors.offline };
}
function identifier(data: unknown) {
  return uuid.safeParse((data as { id?: unknown } | null)?.id).data;
}

export async function placeOrder(
  _: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  if (!commerceConfig() || !(await sameOrigin())) return errorResult(null);
  await requireAccount("/zamowienie");
  const db = await authDatabase();
  const quote = form.get("quote");
  const key = uuid.safeParse(form.get("key")).data;
  if (!db || !key || typeof quote !== "string" || !/^[0-9a-f]{64}$/.test(quote))
    return errorResult({ error: "input" });
  const payload = {
    quote,
    key,
    terms: form.get("terms") === "on",
    delivery: form.get("delivery") === "on",
    commencement: form.get("commencement") === "on",
    withdrawal: form.get("withdrawal") === "on",
    marketing: form.get("marketing") === "on",
  };
  if (!(
    payload.terms &&
    payload.delivery &&
    payload.commencement &&
    payload.withdrawal
  ))
    return errorResult({ error: "acceptances" });
  if (!(await syncGuestCart(db))) return errorResult(null);
  const { data } = await db.rpc("commerce_cart", {
    operation: "checkout",
    payload,
  });
  const id = identifier(data);
  if (!id && (data as { error?: string } | null)?.error === "changed")
    redirect("/zamowienie?stan=zmiana");
  if (!id) return errorResult(data);
  revalidatePath("/", "layout");
  redirect(`/panel/zamowienia/${id}`);
}

export async function startPayment(
  _: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const config = commerceConfig();
  if (!config || !(await sameOrigin())) return errorResult(null);
  const input = paymentInput.safeParse({
    id: form.get("id"),
    key: form.get("key"),
    method: form.get("method"),
  }).data;
  if (!input) return errorResult({ error: "input" });
  await requireAccount(`/panel/zamowienia/${input.id}`);
  const db = await authDatabase();
  const gateway = activeGateway();
  if (gateway) {
    const result = await db?.rpc("commerce_gateway_customer", {
      operation: "begin",
      target: input.id,
      request_key: input.key,
      selected_method: input.method,
      account_id: gateway.accountId,
    });
    const started = await startGatewayAttempt(result?.data, input.key);
    if (!started) return errorResult(result?.data);
    await collectCompletedAction(
      { event: "add_payment_info", path: "/zamowienie" },
      started.id,
    );
    redirect(
      gateway.kind === "hotpay"
        ? `/panel/zamowienia/${input.id}`
        : `/platnosc-laboratoryjna/${started.id}`,
    );
  }
  if (!simulatorEnabled()) return errorResult(null);
  const response = await db?.rpc("commerce_payment", {
    operation: "start",
    target: input.id,
    request_key: input.key,
    selected_method: input.method,
  });
  const id = identifier(response?.data);
  if (!id) return errorResult(response?.data);
  const { checkoutUrl } = await simulator(
    config.origin,
    config.webhookKey,
    async (id) => (await customerAttempt(id))?.status ?? null,
  ).createSession({
    orderId: input.id,
    attemptId: id,
    amount: (response?.data as { amount: number }).amount,
    currency: "PLN",
    method: input.method,
    idempotencyKey: input.key,
  });
  await collectCompletedAction(
    { event: "add_payment_info", path: "/zamowienie" },
    id,
  );
  redirect(checkoutUrl.pathname);
}

export async function cancelOrder(form: FormData) {
  if (!commerceConfig() || !(await sameOrigin())) return;
  const target = uuid.safeParse(form.get("id")).data;
  if (!target) return;
  await requireAccount(`/panel/zamowienia/${target}`);
  const db = await authDatabase();
  await db?.rpc("commerce_payment", { operation: "cancel", target });
  revalidatePath(`/panel/zamowienia/${target}`);
}

export async function simulatePayment(
  _: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const config = commerceConfig();
  if (!config || !simulatorEnabled() || !(await sameOrigin()))
    return errorResult(null);
  const id = uuid.safeParse(form.get("id")).data;
  const choice = scenario.safeParse(form.get("scenario")).data;
  if (!id || !choice) return errorResult({ error: "input" });
  const account = await requireAccount();
  if (!(await allowAttempt("simulate-payment", account.id, 100)))
    return errorResult({ error: "rate" });
  const attempt = await customerAttempt(id);
  if (!attempt?.providerSession) return errorResult({ error: "unavailable" });
  if (choice === "offline") return errorResult(null);
  if (choice === "delay") {
    try {
      const scheduled = await machine("delay", { attemptId: id });
      if (!(scheduled.data as { scheduled?: boolean } | null)?.scheduled)
        return { error: "Próba ma już wynik lub zaplanowane potwierdzenie." };
    } catch {
      return errorResult(null);
    }
    redirect(`/panel/zamowienia/${attempt.orderId}?oczekuje=1`);
  }
  const eventId = randomUUID();
  const type =
    choice === "failed" || choice === "cancelled" || choice === "expired"
      ? choice
      : "paid";
  const body = Buffer.from(
    JSON.stringify({
      provider: "simulator",
      environment: "test",
      eventId,
      attemptId: id,
      orderId: attempt.orderId,
      sessionId: attempt.providerSession,
      type,
      amount: attempt.amount + (choice === "amount" ? 100 : 0),
      currency: choice === "currency" ? "EUR" : attempt.currency,
    }),
  );
  const signature =
    choice === "signature"
      ? signedBody(
          createHash("sha256").update(config.webhookKey).digest("hex"),
          body,
        )
      : signedBody(config.webhookKey, body);
  try {
    const send = () =>
      fetch(new URL("/api/platnosci/testowe", config.origin), {
        method: "POST",
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(6000),
        headers: {
          "Content-Type": "application/json",
          "x-kursavio-simulator": signature,
        },
        body,
      });
    const response = await send();
    if (response.status === 401)
      return {
        error: "Powiadomienie odrzucono z powodu niepoprawnego podpisu.",
      };
    if (response.status === 422)
      return {
        error:
          "Powiadomienie odrzucono. Kwota lub waluta różni się od zamówienia.",
      };
    if (!response.ok) return errorResult(null);
    if (choice === "duplicate" && !(await send()).ok) return errorResult(null);
  } catch {
    return errorResult(null);
  }
  redirect(`/panel/zamowienia/${attempt.orderId}`);
}
