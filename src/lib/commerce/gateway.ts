import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { PaymentProvider } from "@/domain/providers";
import { gatewayConfig, localOrigin } from "./config";
import { uuid } from "./model";

export const gatewayMethod = z.enum(["blik", "transfer"]);
const gatewayStatus = z.enum([
  "pending",
  "paid",
  "failed",
  "cancelled",
  "expired",
]);
const integerAmount = z.int().positive().max(25769803764);
const uint = /^(0|[1-9][0-9]{0,8})\.([0-9]{2})$/;
export const labMethods = ["blik", "transfer"] as const;
export const labFields = [
  "account",
  "reference",
  "payment",
  "total",
  "currency",
  "status",
  "sentAt",
] as const;
export type LabFields = Record<(typeof labFields)[number], string>;

export function toDecimal(grosze: number) {
  const amount = BigInt(integerAmount.parse(grosze));
  return `${amount / 100n}.${String(amount % 100n).padStart(2, "0")}`;
}
function fromDecimal(raw: string) {
  const parts = uint.exec(raw);
  if (!parts) return null;
  return (
    integerAmount.safeParse(Number(BigInt(parts[1]) * 100n + BigInt(parts[2])))
      .data ?? null
  );
}
function hmac(key: string, value: string) {
  return createHmac("sha256", Buffer.from(key, "hex"))
    .update(value)
    .digest("hex");
}
// Signatures here are the private lab protocol. They are intentionally unrelated to any merchant API.
export function labSignature(key: string, fields: LabFields) {
  return hmac(
    key,
    JSON.stringify([
      "kursavio-local-gateway-v1",
      ...labFields.map((field) => fields[field]),
    ]),
  );
}
function sameHex(received: string, expected: string) {
  return (
    /^[a-f0-9]{64}$/.test(received) &&
    timingSafeEqual(Buffer.from(received, "hex"), Buffer.from(expected, "hex"))
  );
}
export function gatewayMachineSignature(
  key: string,
  accountId: string,
  operation: string,
  issued: number,
  raw: string,
) {
  return hmac(
    key,
    [
      "kursavio-gateway-machine-v1",
      accountId,
      operation,
      String(issued),
      raw,
    ].join("\n"),
  );
}
export function labCheckoutUrl(
  origin: string,
  sessionId: string,
  candidate?: string,
) {
  if (!localOrigin(origin) || !uuid.safeParse(sessionId).success) return null;
  const expected = new URL(`/bramka/${sessionId}`, origin);
  if (candidate !== undefined && candidate !== expected.href) return null;
  return expected;
}

const labResponse = z.strictObject({
  account: uuid,
  reference: uuid,
  payment: uuid,
  session: uuid,
  total: z.string().regex(uint),
  currency: z.literal("PLN"),
  status: gatewayStatus,
  checkoutUrl: z.string().max(300),
});
export class GatewayFailure extends Error {
  constructor(public readonly outcome: "declined" | "network") {
    super(outcome);
  }
}

type Config = NonNullable<ReturnType<typeof gatewayConfig>>;
export function localGateway(config: Config) {
  if (!localOrigin(config.origin)) throw new GatewayFailure("network");
  async function exchange(
    reference: string,
    payment?: { amount: number; method: string; orderId: string },
  ) {
    const id = uuid.parse(reference);
    const url = new URL(
      payment ? "/v1/sessions" : `/v1/payments/${id}`,
      config.origin,
    );
    try {
      const response = await fetch(url, {
        method: payment ? "POST" : "GET",
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(3000),
        headers: {
          "content-type": "application/json",
          [payment ? "x-kursavio-gateway-api" : "x-kursavio-gateway-read"]:
            payment ? config.apiKey : config.readKey,
        },
        body: payment
          ? JSON.stringify({
              account: config.accountId,
              reference: id,
              order: uuid.parse(payment.orderId),
              currency: "PLN",
              total: toDecimal(payment.amount),
              method: gatewayMethod.parse(payment.method),
            })
          : undefined,
      });
      if (!payment && response.status === 404) return null;
      if (payment && response.status === 422)
        throw new GatewayFailure("declined");
      if (!response.ok || !response.body) throw new GatewayFailure("network");
      const reader = response.body.getReader();
      const chunks: Buffer[] = [];
      let size = 0;
      try {
        while (true) {
          const part = await reader.read();
          if (part.done) break;
          size += part.value.byteLength;
          if (size > 4096) {
            await reader.cancel();
            throw new GatewayFailure("network");
          }
          chunks.push(Buffer.from(part.value));
        }
      } finally {
        reader.releaseLock();
      }
      const data = labResponse.parse(
        JSON.parse(Buffer.concat(chunks).toString("utf8")),
      );
      const amount = fromDecimal(data.total);
      const checkoutUrl = labCheckoutUrl(
        config.origin,
        data.session,
        data.checkoutUrl,
      );
      if (
        data.reference !== id ||
        data.account !== config.accountId ||
        !amount ||
        !checkoutUrl ||
        (payment && amount !== payment.amount)
      )
        throw new GatewayFailure("network");
      return {
        checkoutUrl,
        transaction: {
          reference: data.reference,
          paymentId: data.payment,
          sessionId: data.session,
          amount,
          currency: data.currency,
          status: data.status,
        },
      };
    } catch (error) {
      throw error instanceof GatewayFailure
        ? error
        : new GatewayFailure("network");
    }
  }
  return {
    capabilities: () => ({
      methods: labMethods,
      statusRead: true,
      refunds: false,
    }),
    async createSession(attempt) {
      if (attempt.accountId !== config.accountId || !attempt.reference)
        throw new GatewayFailure("network");
      const result = await exchange(attempt.reference, {
        amount: attempt.amount,
        method: attempt.method,
        orderId: attempt.orderId,
      });
      if (!result) throw new GatewayFailure("network");
      return {
        ...result,
        providerSessionId: result.transaction.sessionId,
        paymentId: result.transaction.paymentId,
      };
    },
    async getStatus(reference) {
      return (await exchange(reference))?.transaction.status ?? null;
    },
    async reconcilePayment(reference) {
      return (await exchange(reference))?.transaction ?? null;
    },
    async verifyWebhook(body, headers) {
      const contentType = headers.get("content-type") ?? "";
      if (
        !/^multipart\/form-data;\s*boundary=(?:[a-zA-Z0-9'()+_,.\/:=?-]{1,70}|"[a-zA-Z0-9'()+_,.\/:=?-]{1,70}")$/i.test(
          contentType,
        ) ||
        body.byteLength > 8192
      )
        return null;
      let form: FormData;
      try {
        form = await new Response(Buffer.from(body), {
          headers: { "content-type": contentType },
        }).formData();
      } catch {
        return null;
      }
      const expected = [...labFields, "signature"];
      const entries = [...form.entries()];
      if (
        entries.length !== expected.length ||
        new Set(entries.map(([name]) => name)).size !== expected.length ||
        entries.some(
          ([name, value]) =>
            !expected.includes(name) ||
            typeof value !== "string" ||
            value.length > 96,
        )
      )
        return null;
      const fields = Object.fromEntries(entries) as LabFields & {
        signature: string;
      };
      if (
        !sameHex(fields.signature, labSignature(config.callbackKey, fields)) ||
        fields.account !== config.accountId ||
        !/^\d{10}$/.test(fields.sentAt) ||
        Math.abs(Date.now() / 1000 - Number(fields.sentAt)) > 180
      )
        return null;
      const type = gatewayStatus.safeParse(fields.status).data;
      const amount = fromDecimal(fields.total);
      if (
        !type ||
        !amount ||
        !uuid.safeParse(fields.reference).success ||
        !uuid.safeParse(fields.payment).success ||
        !/^[A-Z]{3}$/.test(fields.currency)
      )
        return null;
      return {
        provider: "local_gateway",
        environment: "test",
        accountId: fields.account,
        reference: fields.reference,
        paymentId: fields.payment,
        type,
        amount,
        currency: fields.currency,
      };
    },
  } satisfies PaymentProvider;
}
