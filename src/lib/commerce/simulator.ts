import { createHmac, timingSafeEqual } from "node:crypto";
import type { PaymentProvider } from "@/domain/providers";
import { normalizedSimulatorEvent } from "./model";

function signWith(key: string, prefix: string, body: Uint8Array) {
  return createHmac("sha256", Buffer.from(key, "hex"))
    .update(prefix)
    .update(body)
    .digest("hex");
}
export function signedBody(
  key: string,
  body: Uint8Array,
  timestamp = Math.floor(Date.now() / 1000),
) {
  return `${timestamp}.${signWith(key, `kursavio-simulator-v1\n${timestamp}\n`, body)}`;
}
export function machineSignature(
  key: string,
  operation: string,
  issued: number,
  raw: string,
) {
  return signWith(
    key,
    `kursavio-commerce-v1\n${operation}\n${issued}\n`,
    Buffer.from(raw),
  );
}
export function simulator(
  origin: string,
  webhookKey: string,
  getStatus: PaymentProvider["getStatus"],
) {
  return {
    capabilities: () => ({
      methods: ["blik", "transfer", "card"],
      statusRead: true,
      refunds: false,
    }),
    async reconcilePayment() {
      return null;
    },
    async createSession(attempt) {
      return {
        providerSessionId: attempt.attemptId,
        checkoutUrl: new URL(`/platnosc-testowa/${attempt.attemptId}`, origin),
      };
    },
    getStatus,
    verifyWebhook(body, headers) {
      const parts = /^(\d{10})\.([0-9a-f]{64})$/.exec(
        headers.get("x-kursavio-simulator") ?? "",
      );
      const now = Math.floor(Date.now() / 1000);
      if (
        !parts ||
        Math.abs(now - Number(parts[1])) > 180 ||
        body.length > 4096
      )
        return null;
      const actual = Buffer.from(parts[2], "hex");
      const expected = Buffer.from(
        signWith(webhookKey, `kursavio-simulator-v1\n${parts[1]}\n`, body),
        "hex",
      );
      if (!timingSafeEqual(actual, expected)) return null;
      try {
        return (
          normalizedSimulatorEvent.safeParse(
            JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body)),
          ).data ?? null
        );
      } catch {
        return null;
      }
    },
  } satisfies PaymentProvider;
}
