import { describe, expect, it, vi } from "vitest";
import { hotPayOfflineConfig } from "../src/lib/commerce/config";
import {
  hotPay,
  hotPayCheckoutUrl,
  hotPayEndpoints,
  hotPayHash,
} from "../src/lib/commerce/hotpay";

const reference = "1eaf2732-9dde-4e31-bd86-4cb915dc7118";
const settings = {
  accountId: "dcc9273f-aeaa-421e-998e-35f4f991c325",
  serviceSecret: "service-QA",
  password: "pwd-QA",
  apiKey: "api-QA",
  currency: "PLN" as const,
  returnUrl: "https://kursavio.test/panel/zamowienia",
  redirect: { host: "checkout.kursavio.test", pathPrefix: "/platnosc/" },
};
const selection = {
  orderId: reference,
  attemptId: reference,
  reference,
  accountId: settings.accountId,
  amount: 2999,
  currency: "PLN" as const,
  method: "transfer" as const,
  idempotencyKey: reference,
};
const approvedUrl =
  "https://checkout.kursavio.test/platnosc/HP-2026?session=qa";
const paymentId = "HP-2026/120";
const initDigest =
  "7fbb31fc8650eccbcfc1fd08006f9034bfa56c92fb40df6f7333e74794ac769d";
const callbackDigest =
  "73409ba6ee8629a37097c599a498573b5d2cbbb01f013531a121fd50596ff4d1";

function requestFields(
  overrides: Record<string, string | undefined> = {},
  change?: (form: FormData) => void,
) {
  const values = {
    SEKRET: settings.serviceSecret,
    KWOTA: "29.99",
    ID_PLATNOSCI: paymentId,
    ID_ZAMOWIENIA: reference,
    STATUS: "SUCCESS",
    SECURE: "opaque-SECURE",
    HASH: callbackDigest,
    ...overrides,
  };
  const form = new FormData();
  for (const [field, value] of Object.entries(values))
    if (value !== undefined) form.append(field, value);
  change?.(form);
  return new Request("http://127.0.0.1/notyfikacje", {
    method: "POST",
    body: form,
  });
}

const transport = vi.fn(async () => {
  throw new Error("Sieć wyłączona w testach podpisu");
});
const webhook = async (request: Request) =>
  hotPay(settings, transport).verifyWebhook(
    new Uint8Array(await request.arrayBuffer()),
    request.headers,
  );

describe("HotPay · zaawansowane API przelewów", () => {
  it("używa niezależnego wektora podpisu INIT i przyjmuje URL bez identyfikatora płatności", async () => {
    const client = hotPay(settings, async (url, init) => {
      expect(url).toBe(hotPayEndpoints.initiate);
      expect(init).toMatchObject({
        method: "POST",
        redirect: "error",
        cache: "no-store",
      });
      expect(Object.fromEntries(init.body as FormData)).toEqual({
        NAZWA_USLUGI: "Kursavio",
        TYP: "INIT",
        ID_ZAMOWIENIA: reference,
        KWOTA: "29.99",
        ADRES_WWW: settings.returnUrl,
        SEKRET: settings.serviceSecret,
        HASH: initDigest,
      });
      return Response.json({ STATUS: true, URL: approvedUrl });
    });
    expect(await client.createSession(selection)).toEqual({
      checkoutUrl: new URL(approvedUrl),
    });
  });

  it("weryfikuje niezależny wektor SHA-256 i zachowuje identyfikator niebędący UUID", async () => {
    expect(await webhook(requestFields())).toEqual({
      provider: "hotpay",
      type: "paid",
      environment: "test",
      accountId: settings.accountId,
      reference,
      paymentId,
      amount: 2999,
      currency: "PLN",
    });
    expect(transport).not.toHaveBeenCalled();
  });

  it.each([
    { HASH: "0".repeat(64) },
    { KWOTA: "29.990" },
    { KWOTA: "029.99" },
    { SEKRET: "inna-usluga" },
    { ID_ZAMOWIENIA: "zamowienie" },
    { SECURE: "pole;z-separatorem" },
  ])("odrzuca zmienione pole podpisanej notyfikacji %o", async (overrides) => {
    expect(await webhook(requestFields(overrides))).toBeNull();
  });

  it("odrzuca brak SECURE, drugi STATUS, nieznane pole oraz przesłany plik", async () => {
    for (const change of [
      (f: FormData) => f.delete("SECURE"),
      (f: FormData) => f.append("STATUS", "FAILURE"),
      (f: FormData) => f.append("OTHER", "tekst"),
      (f: FormData) => f.set("SECURE", new Blob(["plik"]), "probe.txt"),
    ])
      expect(await webhook(requestFields({}, change))).toBeNull();
  });

  it("weryfikuje surowe pola, a kwotę przelicza dopiero po weryfikacji podpisu", async () => {
    for (const [raw, amount] of [
      ["29.90", 2990],
      ["29.9", 2990],
      ["30", 3000],
      ["1e2", null],
      ["29.990", null],
      ["-29.99", null],
      ["999999999.99", null],
    ] as const) {
      const HASH = hotPayHash([
        settings.password,
        raw,
        paymentId,
        reference,
        "SUCCESS",
        "opaque-SECURE",
        settings.serviceSecret,
      ]);
      expect(
        (await webhook(requestFields({ KWOTA: raw, HASH })))?.amount ?? null,
      ).toBe(amount);
    }
  });

  it("akceptuje dokładnie zatwierdzony host i ścieżkę powrotu do płatności", () => {
    expect(hotPayCheckoutUrl(approvedUrl, settings.redirect)?.href).toBe(
      approvedUrl,
    );
    for (const url of [
      "http://checkout.kursavio.test/platnosc/ok",
      "https://checkout.kursavio.test.fake.test/platnosc/ok",
      "https://fake.checkout.kursavio.test/platnosc/ok",
      "https://login@checkout.kursavio.test/platnosc/ok",
      "https://checkout.kursavio.test:443/platnosc/ok",
      "https://checkout.kursavio.test/platnosc/../tajne",
      "https://checkout.kursavio.test/platnosc/%2e%2e",
      "https://checkout.kursavio.test/platnosci/ok",
      "https://checkout.kursavio.test/platnosc//ok",
      "https://checkout.kursavio.test/platnosc/#fragment",
    ])
      expect(hotPayCheckoutUrl(url, settings.redirect), url).toBeNull();
  });

  it("traktuje STATUS=false i niepoprawne URL jako różne nieprawidłowe odpowiedzi", async () => {
    await expect(
      hotPay(settings, async () =>
        Response.json({ STATUS: false, WIADOMOSC: "tekst" }),
      ).createSession(selection),
    ).rejects.toMatchObject({ outcome: "declined" });
    await expect(
      hotPay(settings, async () =>
        Response.json({ STATUS: true, URL: "https://evil.test/" }),
      ).createSession(selection),
    ).rejects.toMatchObject({ outcome: "network" });
  });

  it("odczytuje wszystkie transakcje i dokładną kwotę, bez danych osobowych i mapowania statusu", async () => {
    const client = hotPay(settings, async (url, init) => {
      expect(url).toBe(hotPayEndpoints.lookup);
      expect(Object.fromEntries(init.body as FormData)).toEqual({
        API_KEY: settings.apiKey,
        USLUGA: settings.serviceSecret,
        ID_ZAMOWIENIA: reference,
      });
      return new Response(`{"STATUS":true,"TRANSAKCJE":[
        {"ID_PLATNOSCI":"${paymentId}","ID_ZAMOWIENIA":"${reference}","KWOTA":29.90,"KWOTA_SALDO":28.80,"STATUS":"SUCCESS","EMAIL":"test@example.test"},
        {"ID_PLATNOSCI":"HP-2","ID_ZAMOWIENIA":"${reference}","KWOTA":"29.99","STATUS":"NIEZNANY"}]}`);
    });
    expect(await client.reconcilePayment(reference)).toEqual({
      observations: [
        { reference, paymentId, amount: 2990, rawStatus: "SUCCESS" },
        { reference, paymentId: "HP-2", amount: 2999, rawStatus: "NIEZNANY" },
      ],
    });
    expect(await client.getStatus(reference)).toBeNull();
  });

  it("odczytuje po ID_PLATNOSCI i odróżnia odmowę od pustego wyniku", async () => {
    const client = hotPay(settings, async (_, init) => {
      expect((init.body as FormData).get("ID_PLATNOSCI")).toBe(paymentId);
      expect((init.body as FormData).has("ID_ZAMOWIENIA")).toBe(false);
      return Response.json({ STATUS: true, TRANSAKCJE: [] });
    });
    expect(await client.readTransactions({ paymentId })).toEqual([]);
    await expect(
      hotPay(settings, async () =>
        Response.json({ STATUS: false, TRANSAKCJE: [] }),
      ).getStatus(reference),
    ).rejects.toMatchObject({ outcome: "network" });
  });

  it.each(["29.990", "-29.99", "2.999e1", "29.990000000000001"])(
    "odrzuca niewłaściwy liczbowy zapis KWOTA %s",
    async (raw) => {
      const client = hotPay(
        settings,
        async () =>
          new Response(
            `{"STATUS":true,"TRANSAKCJE":[{"ID_PLATNOSCI":"x","ID_ZAMOWIENIA":"${reference}","KWOTA":${raw},"STATUS":"ABC"}]}`,
          ),
      );
      await expect(client.reconcilePayment(reference)).rejects.toMatchObject({
        outcome: "network",
      });
    },
  );

  it("otwiera adapter tylko w odseparowanym trybie z konfiguracją offline", () => {
    const env = {
      KURSAVIO_DEPLOYMENT_ENV: "isolated-test",
      KURSAVIO_SALES_MODE: "simulator",
      KURSAVIO_COMMERCE_TEST_PROVIDER: "hotpay-offline",
      KURSAVIO_AUTH_ORIGIN: "http://127.0.0.1:3135",
      KURSAVIO_SUPABASE_URL: "http://127.0.0.1:54345",
      KURSAVIO_HOTPAY_OFFLINE_ORIGIN: "http://127.0.0.1:3136",
      KURSAVIO_HOTPAY_OFFLINE_ACCOUNT: settings.accountId,
      KURSAVIO_COMMERCE_MACHINE_KEY: "a".repeat(64),
      KURSAVIO_COMMERCE_WEBHOOK_KEY: "b".repeat(64),
      KURSAVIO_HOTPAY_OFFLINE_MACHINE_KEY: "c".repeat(64),
      KURSAVIO_HOTPAY_OFFLINE_SERVICE_SECRET: "d".repeat(64),
      KURSAVIO_HOTPAY_OFFLINE_NOTIFICATION_PASSWORD: "e".repeat(64),
      KURSAVIO_HOTPAY_OFFLINE_API_KEY: "f".repeat(64),
    };
    expect(hotPayOfflineConfig(env)?.kind).toBe("hotpay");
    for (const override of [
      { KURSAVIO_SALES_MODE: "off" },
      { KURSAVIO_SALES_MODE: "live" },
      { KURSAVIO_SALES_MODE: "sandbox" },
      { KURSAVIO_DEPLOYMENT_ENV: "production" },
      { KURSAVIO_HOTPAY_OFFLINE_ORIGIN: hotPayEndpoints.initiate },
      {
        KURSAVIO_HOTPAY_OFFLINE_API_KEY:
          env.KURSAVIO_HOTPAY_OFFLINE_SERVICE_SECRET,
      },
    ])
      expect(hotPayOfflineConfig({ ...env, ...override })).toBeNull();
  });
});
