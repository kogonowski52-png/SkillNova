import { z } from "zod";
import type { ProviderTransaction } from "@/domain/providers";
import { gatewayConfig } from "./config";
import {
  GatewayFailure,
  gatewayMachineSignature,
  gatewayMethod,
  labCheckoutUrl,
  localGateway,
} from "./gateway";
import { uuid } from "./model";

const attemptState = z.object({
  id: uuid,
  orderId: uuid,
  accountId: uuid,
  reference: uuid,
  providerSession: uuid.nullable(),
  paymentId: uuid.nullable(),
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
  const config = gatewayConfig();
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
  const config = gatewayConfig();
  const attempt = attemptState.safeParse(data).data;
  if (!config || !attempt || attempt.accountId !== config.accountId)
    return null;
  if (attempt.status !== "pending")
    return { id: attempt.id, checkoutUrl: null };
  const provider = localGateway(config);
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
      checkoutUrl: reserved.providerSession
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
    result = session.transaction
      ? transactionPayload(session.transaction)
      : { result: "network" };
  } catch (error) {
    result = {
      result: error instanceof GatewayFailure ? error.outcome : "network",
    };
  }
  try {
    const saved = attemptState.safeParse(
      await gatewayRpc("init_result", { attemptId: reserved.id, ...result }),
    ).data;
    return {
      id: reserved.id,
      checkoutUrl:
        saved?.status === "pending" && saved.providerSession
          ? labCheckoutUrl(config.origin, saved.providerSession)
          : null,
    };
  } catch {
    return { id: reserved.id, checkoutUrl: null };
  }
}

export async function reconcileGateway() {
  const config = gatewayConfig();
  if (!config) return;
  const provider = localGateway(config);
  for (let count = 0; count < 4; count++) {
    const job = leasedAttempt.safeParse(await gatewayRpc("claim", {})).data;
    if (!job) return;
    let result: Record<string, unknown>;
    try {
      const transaction = await provider.reconcilePayment(job.reference);
      result = transaction
        ? transactionPayload(transaction)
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
