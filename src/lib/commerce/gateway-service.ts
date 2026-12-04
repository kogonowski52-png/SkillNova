import { z } from "zod";
import type {
  PaymentEvent,
  PaymentProvider,
  ProviderTransaction,
} from "@/domain/providers";
import { activeGateway, hotPayOfflineConfig } from "./config";
import {
  GatewayFailure,
  gatewayMachineSignature,
  gatewayMethod,
  labCheckoutUrl,
  localGateway,
} from "./gateway";
import {
  hotPay,
  hotPayEndpoints,
  HotPayFailure,
  hotPayPaymentId,
} from "./hotpay";
import { uuid } from "./model";

const attemptState = z.object({
  id: uuid,
  orderId: uuid,
  accountId: uuid,
  reference: uuid,
  providerSession: uuid.nullable(),
  paymentId: hotPayPaymentId.nullable(),
  amount: z.int().positive(),
  method: gatewayMethod,
  initiation: z.enum(["reserved", "sent", "ready", "uncertain", "rejected"]),
  status: z.enum(["pending", "paid", "failed", "cancelled", "expired"]),
});
export const gatewayAttempt = attemptState;
const dispatchState = attemptState.extend({ dispatch: z.boolean() });
const leasedAttempt = attemptState.extend({ lease: uuid });

type Operation = "dispatch" | "init_result" | "event" | "claim" | "poll_result";
export async function gatewayRpc(operation: Operation, payload: object) {
  const config = activeGateway();
  const key = process.env.KURSAVIO_SUPABASE_PUBLISHABLE_KEY;
  if (!config || !key) throw new Error("gateway_disabled");
  const raw = JSON.stringify(payload);
  const issued = Math.floor(Date.now() / 1000);
  const signature = gatewayMachineSignature(
    config.machineKey,
    config.accountId,
    operation,
    issued,
    raw,
  );
  const response = await fetch(
    new URL("/rest/v1/rpc/commerce_gateway_machine", config.base.database),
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
      body: JSON.stringify({
        operation,
        raw,
        issued,
        signature,
        account_id: config.accountId,
      }),
    },
  );
  if (!response.ok) throw new Error("gateway_storage_error");
  return (await response.json()) as unknown;
}

export function offlineHotPayAdapter(
  config: NonNullable<ReturnType<typeof hotPayOfflineConfig>>,
) {
  return hotPay(config, (address, init) => {
    if (
      address !== hotPayEndpoints.initiate &&
      address !== hotPayEndpoints.lookup
    )
      throw new HotPayFailure("network");
    return fetch(new URL(new URL(address).pathname, config.origin), init);
  });
}

export async function persistGatewayNotification(event: PaymentEvent) {
  const headers = { "cache-control": "no-store" };
  try {
    const response = await gatewayRpc("event", event);
    const result = (response as { result?: string } | null)?.result;
    const handled = [
      "applied",
      "ignored",
      "duplicate",
      "duplicate_payment",
      "late_payment",
      "different_payment",
    ];
    const status =
      result === "invalid" || result === "mismatch"
        ? 422
        : result === "conflict"
          ? 409
          : result && handled.includes(result)
            ? 200
            : 503;
    return Response.json(
      { result: result ?? "unavailable" },
      { status, headers },
    );
  } catch {
    return new Response(null, { status: 503, headers });
  }
}

function transactionPayload(transaction: ProviderTransaction) {
  return {
    result: "confirmed",
    type: transaction.status,
    paymentId: transaction.paymentId,
    sessionId: transaction.sessionId,
    amount: transaction.amount,
    currency: transaction.currency,
  };
}
export async function startGatewayAttempt(data: unknown, key: string) {
  const config = activeGateway();
  const attempt = attemptState.safeParse(data).data;
  if (!config || !attempt || attempt.accountId !== config.accountId)
    return null;
  if (attempt.status !== "pending")
    return { id: attempt.id, checkoutUrl: null };
  const provider: PaymentProvider =
    config.kind === "hotpay"
      ? offlineHotPayAdapter(config)
      : localGateway(config);
  let dispatch: unknown;
  try {
    dispatch = await gatewayRpc("dispatch", { attemptId: attempt.id });
  } catch {
    return { id: attempt.id, checkoutUrl: null };
  }
  const reserved = dispatchState.safeParse(dispatch).data;
  if (!reserved) return null;
  if (!reserved.dispatch)
    return {
      id: reserved.id,
      checkoutUrl:
        config.kind === "local_gateway" && reserved.providerSession
          ? labCheckoutUrl(config.origin, reserved.providerSession)
          : null,
    };
  let result: Record<string, unknown>;
  try {
    const session = await provider.createSession({
      orderId: reserved.orderId,
      attemptId: reserved.id,
      accountId: reserved.accountId,
      reference: reserved.reference,
      amount: reserved.amount,
      currency: "PLN",
      method: reserved.method,
      idempotencyKey: key,
    });
    result =
      config.kind === "hotpay"
        ? { result: "redirect_ready", checkoutUrl: session.checkoutUrl.href }
        : session.transaction
          ? transactionPayload(session.transaction)
          : { result: "network" };
  } catch (error) {
    result = {
      result:
        error instanceof GatewayFailure || error instanceof HotPayFailure
          ? error.outcome
          : "network",
    };
  }
  try {
    const saved = attemptState.safeParse(
      await gatewayRpc("init_result", { attemptId: reserved.id, ...result }),
    ).data;
    return {
      id: reserved.id,
      checkoutUrl:
        config.kind === "local_gateway" &&
        saved?.status === "pending" &&
        saved.providerSession
          ? labCheckoutUrl(config.origin, saved.providerSession)
          : null,
    };
  } catch {
    return { id: reserved.id, checkoutUrl: null };
  }
}

export async function reconcileGateway() {
  const config = activeGateway();
  if (!config) return;
  const provider =
    config.kind === "hotpay"
      ? offlineHotPayAdapter(config)
      : localGateway(config);
  for (let count = 0; count < 4; count++) {
    const job = leasedAttempt.safeParse(await gatewayRpc("claim", {})).data;
    if (!job) return;
    let result: Record<string, unknown>;
    try {
      const transaction = await provider.reconcilePayment(job.reference);
      result = transaction
        ? "observations" in transaction
          ? { result: "observed", transactions: transaction.observations }
          : transactionPayload(transaction)
        : { result: "not_found" };
    } catch {
      result = { result: "network" };
    }
    await gatewayRpc("poll_result", {
      attemptId: job.id,
      lease: job.lease,
      ...result,
    });
  }
}
