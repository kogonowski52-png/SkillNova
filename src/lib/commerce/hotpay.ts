import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { PaymentProvider, PaymentRefundRequest } from "@/domain/providers";
import { toDecimal } from "./gateway";
import { uuid } from "./model";

export const hotPayEndpoints = {
  initiate: "https://platnosc.hotpay.pl/",
  lookup: "https://api.hotpay.pl/KONTO/PRZELEW/",
} as const;

export const hotPayPaymentId = z.string().regex(/^[!-:<-~]{1,128}$/);
const token = z.string().regex(/^[A-Za-z0-9._ -]{1,64}$/);
const signedField = z
  .string()
  .min(1)
  .max(512)
  .regex(/^[^;\p{Cc}\uFFFD]+$/u);
const callbackStatuses = {
  PENDING: "pending",
  SUCCESS: "paid",
  FAILURE: "failed",
} as const;

export interface HotPaySettings {
  accountId: string;
  serviceSecret: string;
  password: string;
  apiKey: string;
  returnUrl: string;
  currency: "PLN";
  redirect: { host: string; pathPrefix: string };
}

export function hotPayRefundForm(
  refund: PaymentRefundRequest,
  service: Pick<HotPaySettings, "accountId" | "apiKey" | "serviceSecret">,
) {
  if (refund.accountId !== service.accountId || refund.currency !== "PLN")
    throw new Error("Nieprawidłowa usługa dyspozycji zwrotu.");
  const form = new FormData();
  form.set("API_KEY", signedField.parse(service.apiKey));
  form.set("USLUGA", signedField.parse(service.serviceSecret));
  form.set("ID_PLATNOSCI", hotPayPaymentId.parse(refund.paymentId));
  form.set("KWOTA", toDecimal(refund.amount));
  return form;
}

type Transport = (url: string, init: RequestInit) => Promise<Response>;
type Selector = { reference: string } | { paymentId: string };

export class HotPayFailure extends Error {
  constructor(public readonly outcome: "declined" | "network") {
    super(outcome);
  }
}

export function hotPayHash(fields: readonly string[]) {
  return createHash("sha256")
    .update(fields.map((field) => signedField.parse(field)).join(";"), "utf8")
    .digest("hex");
}

function sameText(a: string, b: string) {
  const digest = (text: string) =>
    createHash("sha256").update(text, "utf8").digest();
  return timingSafeEqual(digest(a), digest(b));
}

export function hotPayAmount(raw: string): number | null {
  const parts = /^(0|[1-9][0-9]{0,8})(?:\.([0-9]{1,2}))?$/.exec(raw);
  if (!parts) return null;
  const amount =
    BigInt(parts[1]) * 100n + BigInt((parts[2] ?? "").padEnd(2, "0"));
  return amount > 0n && amount <= 25769803764n ? Number(amount) : null;
}

export function hotPayCheckoutUrl(
  candidate: string,
  rule: HotPaySettings["redirect"],
) {
  if (
    !/^https:\/\/[a-z0-9.-]+\/[A-Za-z0-9_~./-]+(?:\?[^#\s\\]*)?$/.test(
      candidate,
    ) ||
    /\p{Cc}/u.test(candidate) ||
    candidate.length > 1500 ||
    !/^\/[A-Za-z0-9_~/-]+\/$/.test(rule.pathPrefix)
  )
    return null;
  const url = URL.parse(candidate);
  if (!url) return null;
  const rawPath = candidate.slice(candidate.indexOf("/", 8)).split("?")[0];
  return url.hostname === rule.host &&
    rawPath === url.pathname &&
    !rawPath.includes("//") &&
    url.pathname.startsWith(rule.pathPrefix) &&
    url.pathname.length > rule.pathPrefix.length
    ? url
    : null;
}

const notificationFields = [
  "SEKRET",
  "KWOTA",
  "ID_PLATNOSCI",
  "ID_ZAMOWIENIA",
  "STATUS",
  "SECURE",
  "HASH",
] as const;
const multipart =
  /^multipart\/form-data;\s*boundary=(?:[a-zA-Z0-9'()+_,.\/:=?-]{1,70}|"[a-zA-Z0-9'()+_,.\/:=?-]{1,70}")$/i;

async function responseJson(response: Response) {
  if (!response.ok || !response.body) throw new HotPayFailure("network");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > 65536) {
        await reader.cancel();
        throw new HotPayFailure("network");
      }
      chunks.push(part.value);
    }
    // Parse the original decimal token, including when the operator uses a JSON number.
    return JSON.parse(
      Buffer.concat(chunks).toString("utf8"),
      (key, value, context?: { source?: string }) =>
        key === "KWOTA" && typeof value === "number"
          ? (context?.source ?? null)
          : value,
    ) as unknown;
  } finally {
    reader.releaseLock();
  }
}

const reply = z.object({ STATUS: z.boolean() });
const transaction = z.object({
  ID_PLATNOSCI: hotPayPaymentId,
  ID_ZAMOWIENIA: uuid,
  KWOTA: z.string().max(16),
  STATUS: token,
});

export function hotPay(settings: HotPaySettings, transport: Transport) {
  const credentials = [
    settings.serviceSecret,
    settings.password,
    settings.apiKey,
  ];
  const returnUrl = URL.parse(settings.returnUrl);
  if (
    !uuid.safeParse(settings.accountId).success ||
    settings.currency !== "PLN" ||
    !credentials.every((value) => signedField.safeParse(value).success) ||
    !signedField.safeParse(settings.returnUrl).success ||
    returnUrl?.protocol !== "https:" ||
    returnUrl.username ||
    returnUrl.password ||
    returnUrl.hash ||
    new Set(credentials).size !== credentials.length
  )
    throw new HotPayFailure("network");

  async function exchange(url: string, fields: Record<string, string>) {
    const body = new FormData();
    for (const [name, value] of Object.entries(fields))
      body.append(name, value);
    try {
      return await responseJson(
        await transport(url, {
          method: "POST",
          body,
          redirect: "error",
          cache: "no-store",
          signal: AbortSignal.timeout(6000),
        }),
      );
    } catch {
      throw new HotPayFailure("network");
    }
  }

  async function readTransactions(selector: Selector) {
    const selected: Record<string, string> =
      "reference" in selector
        ? { ID_ZAMOWIENIA: uuid.parse(selector.reference) }
        : { ID_PLATNOSCI: hotPayPaymentId.parse(selector.paymentId) };
    const data = await exchange(hotPayEndpoints.lookup, {
      API_KEY: settings.apiKey,
      USLUGA: settings.serviceSecret,
      ...selected,
    });
    if (!reply.safeParse(data).data?.STATUS) throw new HotPayFailure("network");
    const rows = z
      .object({ TRANSAKCJE: z.array(transaction).max(16) })
      .safeParse(data).data;
    if (!rows) throw new HotPayFailure("network");
    return rows.TRANSAKCJE.map((row) => {
      const amount = hotPayAmount(row.KWOTA);
      if (amount === null) throw new HotPayFailure("network");
      return {
        reference: row.ID_ZAMOWIENIA,
        paymentId: row.ID_PLATNOSCI,
        amount,
        rawStatus: row.STATUS,
      };
    });
  }

  return {
    // Metody konkretnej usługi pozostają do potwierdzenia przez operatora.
    capabilities: () => ({ methods: [], statusRead: true, refunds: false }),
    async createSession(attempt) {
      if (
        attempt.accountId !== settings.accountId ||
        attempt.currency !== settings.currency
      )
        throw new HotPayFailure("network");
      const reference = uuid.parse(attempt.reference);
      const amount = toDecimal(attempt.amount);
      const name = "Kursavio";
      const data = await exchange(hotPayEndpoints.initiate, {
        SEKRET: settings.serviceSecret,
        KWOTA: amount,
        NAZWA_USLUGI: name,
        ADRES_WWW: settings.returnUrl,
        ID_ZAMOWIENIA: reference,
        TYP: "INIT",
        HASH: hotPayHash([
          settings.password,
          amount,
          name,
          settings.returnUrl,
          reference,
          settings.serviceSecret,
        ]),
      });
      if (reply.safeParse(data).data?.STATUS === false)
        throw new HotPayFailure("declined");
      const value = reply
        .extend({ URL: z.string().max(1500) })
        .safeParse(data).data;
      const checkoutUrl =
        value?.STATUS && hotPayCheckoutUrl(value.URL, settings.redirect);
      if (!checkoutUrl) throw new HotPayFailure("network");
      return { checkoutUrl };
    },
    async verifyWebhook(body, headers) {
      const contentType = headers.get("content-type") ?? "";
      if (body.byteLength > 8192 || !multipart.test(contentType)) return null;
      let form: FormData;
      try {
        form = await new Response(Buffer.from(body), {
          headers: { "content-type": contentType },
        }).formData();
      } catch {
        return null;
      }
      const entries = [...form.entries()];
      if (
        entries.length !== notificationFields.length ||
        notificationFields.some((field) => form.getAll(field).length !== 1) ||
        entries.some(([, field]) => !signedField.safeParse(field).success)
      )
        return null;
      const fields = Object.fromEntries(entries) as Record<
        (typeof notificationFields)[number],
        string
      >;
      const {
        SEKRET,
        KWOTA,
        ID_PLATNOSCI,
        ID_ZAMOWIENIA,
        STATUS,
        SECURE,
        HASH,
      } = fields;
      if (
        !/^[a-fA-F0-9]{64}$/.test(HASH) ||
        !sameText(SEKRET, settings.serviceSecret) ||
        !timingSafeEqual(
          Buffer.from(HASH, "hex"),
          Buffer.from(
            hotPayHash([
              settings.password,
              KWOTA,
              ID_PLATNOSCI,
              ID_ZAMOWIENIA,
              STATUS,
              SECURE,
              SEKRET,
            ]),
            "hex",
          ),
        )
      )
        return null;
      const type = Object.hasOwn(callbackStatuses, STATUS)
        ? callbackStatuses[STATUS as keyof typeof callbackStatuses]
        : null;
      const amount = hotPayAmount(KWOTA);
      return type &&
        amount !== null &&
        uuid.safeParse(ID_ZAMOWIENIA).success &&
        hotPayPaymentId.safeParse(ID_PLATNOSCI).success
        ? {
            provider: "hotpay",
            environment: "test",
            accountId: settings.accountId,
            reference: ID_ZAMOWIENIA,
            paymentId: ID_PLATNOSCI,
            amount,
            currency: settings.currency,
            type,
          }
        : null;
    },
    async getStatus(reference) {
      await readTransactions({ reference });
      return null;
    },
    async reconcilePayment(reference) {
      return { observations: await readTransactions({ reference }) };
    },
    readTransactions,
  } satisfies PaymentProvider & { readTransactions: typeof readTransactions };
}
