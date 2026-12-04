import { describe, expect, it } from "vitest";
import { csvCell } from "../src/lib/admin/csv";
import { commerceConfig } from "../src/lib/commerce/config";
import {
  accessPolicy,
  cartMutation,
  gross,
  normalizedSimulatorEvent,
  productSchema,
} from "../src/lib/commerce/model";
import { receiptText } from "../src/lib/commerce/receipt";
import {
  machineSignature,
  signedBody,
  simulator,
} from "../src/lib/commerce/simulator";

const webhook = "1a".repeat(32);
const machine = "2b".repeat(32);
const orderId = "1640ef24-009f-4775-907a-90cb637edce3";
const attemptId = "336b4451-fae3-497d-8701-23703ea396bb";
const eventId = "ef3dfb7e-ea04-41eb-9b82-9a9fbac6690e";
const event = {
  provider: "simulator",
  environment: "test",
  eventId,
  orderId,
  attemptId,
  sessionId: attemptId,
  amount: 2999,
  currency: "PLN",
  type: "paid",
};
const config = {
  KURSAVIO_DEPLOYMENT_ENV: "isolated-test",
  KURSAVIO_SALES_MODE: "simulator",
  KURSAVIO_AUTH_ORIGIN: "http://127.0.0.1:3120",
  KURSAVIO_SUPABASE_URL: "http://127.0.0.1:54321",
  KURSAVIO_COMMERCE_MACHINE_KEY: machine,
  KURSAVIO_COMMERCE_WEBHOOK_KEY: webhook,
};

function body(data: unknown = event) {
  return Buffer.from(JSON.stringify(data));
}
const headers = (data: Uint8Array, key = webhook, timestamp?: number) =>
  new Headers({ "x-kursavio-simulator": signedBody(key, data, timestamp) });
const adapter = simulator(
  config.KURSAVIO_AUTH_ORIGIN,
  webhook,
  async () => "pending",
);
const course = {
  id: "SN-89001",
  slug: "test-sprzedazy-arkusz",
  title: "Kurs testowy",
  version: "1.0.0",
  materials: [{ name: "Zbiór CSV", kind: "attachment" }],
};
const product = {
  id: "test-commerce-arkusz",
  slug: course.slug,
  cover: "excel-od-podstaw",
  title: course.title,
  category: "Arkusze",
  kind: "course" as const,
  owned: false,
  priceId: "147",
  amount: 2999,
  courses: [course],
  accessDays: 90,
  updatePolicy: "current_release",
};

describe("sumy, produkt i migawka", () => {
  it.each([
    [0, "0,00"],
    [1, "0,01"],
    [2999, "29,99"],
    [3179 + 11979, "151,58"],
    [120000, "1200,00"],
  ])("formatuje dokładnie %i gr", (amount, value) => {
    expect(gross(amount).replace(/\s/g, "\u00a0")).toBe(`${value}\u00a0zł`);
  });
  it("waliduje identyfikator i nie akceptuje części grosza", () => {
    expect(productSchema.safeParse(product).success).toBe(true);
    expect(productSchema.safeParse({ ...product, id: "SN-016" }).success).toBe(
      false,
    );
    expect(
      productSchema.safeParse({ ...product, amount: 2999.1 }).success,
    ).toBe(false);
    expect(
      cartMutation.safeParse({
        operation: "add",
        productId: product.id,
        amount: 1,
      }).data,
    ).toEqual({ operation: "add", productId: product.id });
  });
  it("rozróżnia czas udostępnienia w teście", () => {
    expect(accessPolicy(90)).toMatch(/90 dni od udostępnienia/);
    expect(accessPolicy(null)).toMatch(/w teście/);
  });
  it("pobranie zachowuje treść warunków oraz tytuł i cenę z migawki", () => {
    const order = {
      id: orderId,
      number: "TEST-KV-2026-5",
      environment: "test",
      createdAt: "2026-12-04T13:00:00Z",
      expiresAt: "2026-12-04T13:30:00Z",
      status: "paid",
      fulfillment: "fulfilled",
      review: null,
      total: 2999,
      paidAt: "2026-12-04T13:01:00Z",
      fulfilledAt: "2026-12-04T13:01:01Z",
      latestAttempt: "paid",
      items: [{ ...product, updatePolicy: "current_release" }],
      email: null,
      documents: [
        {
          kind: "terms",
          title: "Warunki testowe",
          version: "8A-test-1",
          body: "Treść przy zakupie",
          accepted: true,
        },
      ],
      attempts: [],
    } as const;
    const result = receiptText({
      ...order,
      items: [{ ...order.items[0] }],
      documents: [...order.documents],
      attempts: [],
    });
    expect(result).toContain("Treść przy zakupie");
    expect(result).toContain("Kurs testowy · 29,99");
    expect(result).toContain("dokument nieksięgowy");
  });
});

describe("izolacja i podpis", () => {
  it("otwiera symulator wyłącznie w jawnie izolowanym środowisku", () => {
    expect(commerceConfig(config)?.origin).toBe("http://127.0.0.1:3120");
    expect(commerceConfig({})).toBeNull();
  });
  it.each([
    { KURSAVIO_DEPLOYMENT_ENV: "production" },
    { KURSAVIO_SALES_MODE: "production" },
    { KURSAVIO_AUTH_ORIGIN: "https://kursavio.pl" },
    { KURSAVIO_SUPABASE_URL: "http://127.0.0.1.example.test:54321" },
    { KURSAVIO_COMMERCE_WEBHOOK_KEY: machine },
    { KURSAVIO_COMMERCE_MACHINE_KEY: "" },
  ])("odmawia konfiguracji %j", (variant) => {
    expect(commerceConfig({ ...config, ...variant })).toBeNull();
  });
  it("weryfikuje bajty oryginalnego żądania, a nie zserializowany ponownie JSON", () => {
    const bytes = body();
    expect(adapter.verifyWebhook(bytes, headers(bytes))).toEqual(event);
    expect(
      adapter.verifyWebhook(
        Buffer.concat([bytes, Buffer.from(" ")]),
        headers(bytes),
      ),
    ).toBeNull();
    expect(adapter.verifyWebhook(bytes, headers(bytes, machine))).toBeNull();
  });
  it("odrzuca przeterminowany podpis, błędny JSON i zbyt duże żądanie", () => {
    const bytes = body();
    expect(
      adapter.verifyWebhook(
        bytes,
        headers(bytes, webhook, Math.floor(Date.now() / 1000) - 181),
      ),
    ).toBeNull();
    const broken = Buffer.from('{"provider":');
    expect(adapter.verifyWebhook(broken, headers(broken))).toBeNull();
    const large = Buffer.alloc(4100);
    expect(adapter.verifyWebhook(large, headers(large))).toBeNull();
  });
  it.each([
    { environment: "production" },
    { amount: 0 },
    { amount: 2.99 },
    { currency: "PL" },
    { type: "refund" },
    { signature: "sekret" },
  ])("odrzuca nieprawidłowe zdarzenie %j", (variant) => {
    const input = { ...event, ...variant };
    const bytes = body(input);
    expect(normalizedSimulatorEvent.safeParse(input).success).toBe(false);
    expect(adapter.verifyWebhook(bytes, headers(bytes))).toBeNull();
  });
  it("normalizuje inną walutę do porównania w bazie i podpisuje odrębne operacje różnie", () => {
    const bytes = body({ ...event, currency: "EUR", amount: 1 });
    expect(adapter.verifyWebhook(bytes, headers(bytes))?.currency).toBe("EUR");
    expect(machineSignature(machine, "event", 0, "{}")).not.toBe(
      machineSignature(machine, "delay", 0, "{}"),
    );
  });
  it("wyznacza adres symulatora po identyfikatorze próby", async () => {
    const session = await adapter.createSession({
      orderId,
      attemptId,
      idempotencyKey: eventId,
      method: "blik",
      amount: 2999,
      currency: "PLN",
    });
    expect(session.checkoutUrl.href).toBe(
      `${config.KURSAVIO_AUTH_ORIGIN}/platnosc-testowa/${attemptId}`,
    );
    expect(await adapter.getStatus(session.providerSessionId)).toBe("pending");
  });
});

it.each(["=1+1", "  +SUM(A1)", "-1+2", "\tNowy", "@user", "\ufeff=1"])(
  "eksport neutralizuje prefiks %j",
  (value) => {
    expect(csvCell(value)).toMatch(/^"'/);
  },
);
