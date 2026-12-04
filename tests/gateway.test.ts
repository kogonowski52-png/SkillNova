import { describe, expect, it, vi } from "vitest";
import { gatewayConfig, paymentMode } from "../src/lib/commerce/config";
import {
  labCheckoutUrl,
  labSignature,
  localGateway,
  toDecimal,
  type LabFields,
} from "../src/lib/commerce/gateway";
import { enteredGrosze, refundCapacity } from "../src/lib/commerce/monitoring";
import { redactDiagnosticLine } from "../scripts/ops/diagnostics";

const fields: LabFields = {
  account: "4b369199-7ac1-4ae1-b255-b6c1a669b404",
  reference: "e2f7292f-76f3-4f40-9f4f-5a3f77e2c29f",
  payment: "7cb04db5-40c8-4a2d-b362-932af99451c1",
  total: "29.99",
  currency: "PLN",
  status: "paid",
  sentAt: "1796398000",
};
const env = {
  KURSAVIO_DEPLOYMENT_ENV: "isolated-test",
  KURSAVIO_SALES_MODE: "simulator",
  KURSAVIO_COMMERCE_TEST_PROVIDER: "local-gateway",
  KURSAVIO_SUPABASE_URL: "http://127.0.0.1:54335",
  KURSAVIO_AUTH_ORIGIN: "http://127.0.0.1:3130",
  KURSAVIO_COMMERCE_GATEWAY_ORIGIN: "http://127.0.0.1:3131",
  KURSAVIO_COMMERCE_GATEWAY_ACCOUNT: fields.account,
  KURSAVIO_COMMERCE_GATEWAY_WEBHOOK_KEY: "18".repeat(32),
  KURSAVIO_COMMERCE_GATEWAY_MACHINE_KEY: "21".repeat(32),
  KURSAVIO_COMMERCE_GATEWAY_API_KEY: "23".repeat(32),
  KURSAVIO_COMMERCE_GATEWAY_READ_KEY: "24".repeat(32),
  KURSAVIO_COMMERCE_MACHINE_KEY: "25".repeat(32),
  KURSAVIO_COMMERCE_WEBHOOK_KEY: "26".repeat(32),
};
const config = gatewayConfig(env)!;
function makeForm(values: Partial<LabFields>, signature: string) {
  const form = new FormData();
  for (const [key, value] of Object.entries(values)) form.append(key, value);
  form.append("signature", signature);
  return form;
}
async function verify(form: FormData) {
  const response = new Response(form);
  const bytes = await response.arrayBuffer();
  return localGateway(config).verifyWebhook(
    new Uint8Array(bytes),
    response.headers,
  );
}

describe("lokalna bramka z rozdzieleniem trybów", () => {
  it.each(["off", "sandbox", "live"])(
    "tryb %s blokuje połączenia z bramką laboratoryjną",
    (mode) => {
      const values = { ...env, KURSAVIO_SALES_MODE: mode };
      expect(paymentMode(values)).toBe(mode);
      expect(gatewayConfig(values)).toBeNull();
    },
  );
  it("wymaga odrębnych kluczy i lokalnego adresu", () => {
    expect(gatewayConfig(env)).toEqual(config);
    expect(
      gatewayConfig({ ...env, KURSAVIO_DEPLOYMENT_ENV: "production" }),
    ).toBeNull();
    expect(
      gatewayConfig({
        ...env,
        KURSAVIO_COMMERCE_GATEWAY_READ_KEY:
          env.KURSAVIO_COMMERCE_GATEWAY_API_KEY,
      }),
    ).toBeNull();
    expect(
      gatewayConfig({
        ...env,
        KURSAVIO_COMMERCE_GATEWAY_ORIGIN: "https://example.test",
      }),
    ).toBeNull();
  });
  it.each([
    [1, "0.01"],
    [2999, "29.99"],
    [1081350, "10813.50"],
  ])("kwota %i nie używa liczb zmiennoprzecinkowych", (value, expected) => {
    expect(toDecimal(value)).toBe(expected);
  });
  it("przyjmuje wyłącznie powrót pod dokładnie przypisany adres bramki", () => {
    const url = `${config.origin}/bramka/${fields.payment}`;
    expect(labCheckoutUrl(config.origin, fields.payment, url)?.href).toBe(url);
    expect(
      labCheckoutUrl(config.origin, fields.payment, `${url}?success=true`),
    ).toBeNull();
    expect(
      labCheckoutUrl(
        config.origin,
        fields.payment,
        `http://127.0.0.1:3132/bramka/${fields.payment}`,
      ),
    ).toBeNull();
    expect(
      labCheckoutUrl(
        config.origin,
        fields.payment,
        "https://example.test/bramka/strona",
      ),
    ).toBeNull();
  });
  it("odróżnia przyjętą odpowiedź od statusu płatności", async () => {
    const session = fields.payment;
    const mocked = vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          account: fields.account,
          reference: fields.reference,
          payment: fields.payment,
          session,
          total: "29.99",
          currency: "PLN",
          status: "pending",
          checkoutUrl: `${config.origin}/bramka/${session}`,
        }),
      ),
    );
    try {
      expect(await localGateway(config).getStatus(fields.reference)).toBe(
        "pending",
      );
    } finally {
      mocked.unstubAllGlobals();
    }
  });
});

describe("podpis i walidacja multipart lokalnego protokołu", () => {
  const independent =
    "939c4120c4f32520a0043cde5f058f2322809ccff9acef2a062754f56bf4d0c3";
  it("pasuje do niezależnego wektora HMAC-SHA256 utworzonego w Pythonie", () => {
    expect(labSignature(config.callbackKey, fields)).toBe(independent);
  });
  it("przetwarza potwierdzenie i oczekiwanie jako różne zdarzenia", async () => {
    vi.useFakeTimers({ toFake: ["Date"] }).setSystemTime(
      Number(fields.sentAt) * 1000,
    );
    try {
      expect((await verify(makeForm(fields, independent)))?.type).toBe("paid");
      const pending = { ...fields, status: "pending" };
      expect(
        (
          await verify(
            makeForm(pending, labSignature(config.callbackKey, pending)),
          )
        )?.type,
      ).toBe("pending");
    } finally {
      vi.useRealTimers();
    }
  });
  it("odrzuca złą kwotę w podpisie, nieznany status, dodatkowe i powtórzone pola", async () => {
    vi.useFakeTimers({ toFake: ["Date"] }).setSystemTime(
      Number(fields.sentAt) * 1000,
    );
    try {
      expect(
        await verify(makeForm({ ...fields, total: "029.99" }, independent)),
      ).toBeNull();
      const unknown = { ...fields, status: "UNKNOWN" };
      expect(
        await verify(
          makeForm(unknown, labSignature(config.callbackKey, unknown)),
        ),
      ).toBeNull();
      const doubled = makeForm(fields, independent);
      doubled.append("total", "29.99");
      expect(await verify(doubled)).toBeNull();
      const missing = makeForm(fields, independent);
      missing.delete("payment");
      expect(await verify(missing)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
  it("odrzuca przeterminowane powiadomienie", async () => {
    vi.useFakeTimers({ toFake: ["Date"] }).setSystemTime(
      (Number(fields.sentAt) + 181) * 1000,
    );
    try {
      expect(await verify(makeForm(fields, independent))).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});

it("maskuje pola operatora i nie zapisuje sekretów z adresu", () => {
  const line = redactDiagnosticLine(
    'SEKRET="credA" HASH=credB HASLO_POWIADOMIEN=credC SECURE=credD https://example.test/?klucz_api=credE',
  );
  expect(line).not.toMatch(/cred[A-E]/);
  expect(line.match(/\[ukryto\]/g)).toHaveLength(5);
});
it("wpis monitora i propozycja kwoty zwrotu są rozliczane w groszach", () => {
  expect(enteredGrosze("10813,50")).toBe(1081350);
  expect(enteredGrosze("4.001")).toBeNull();
  const proposal = {
    accountId: fields.account,
    paymentId: fields.payment,
    amount: 300,
    currency: "PLN" as const,
    idempotencyKey: fields.reference,
    reason: "Próba",
  };
  expect(
    refundCapacity({ paid: 1000, completed: 400, pending: 200 }, proposal),
  ).toEqual({ remaining: 400, afterProposal: 100 });
  expect(
    refundCapacity({ paid: 1000, completed: 400, pending: 400 }, proposal),
  ).toBeNull();
});
