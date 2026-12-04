import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { createServer, type Server } from "node:http";
import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { hotPayOfflineConfig } from "../src/lib/commerce/config";
import {
  gatewayAttempt,
  gatewayRpc,
  reconcileGateway,
  startGatewayAttempt,
} from "../src/lib/commerce/gateway-service";
import { machine } from "../src/lib/commerce/machine";
import { browserSession, verifyMfa } from "./admin-fixture";
import {
  addViaDatabase,
  orderViaDatabase,
  placeViaDatabase,
  privateFile,
  quote,
  runWorker,
  sheet,
} from "./commerce-fixture";
import { verifiedApiUser } from "./supabase-fixture";

const config = hotPayOfflineConfig();
const runMarker = randomUUID().slice(0, 8);
const canTest =
  process.env.KURSAVIO_TEST_HOTPAY === "true" &&
  config?.base.database === "http://127.0.0.1:54345" &&
  config.base.origin ===
    (process.env.KURSAVIO_TEST_HOTPAY_APP_ORIGIN ?? "http://127.0.0.1:3135") &&
  config.origin === "http://127.0.0.1:3136";

test.skip(
  !canTest,
  "Wymagany wydzielony Supabase i transport protokołu HotPay na 127.0.0.1.",
);
test.describe.configure({ mode: "serial" });

function sql(query: string) {
  if (!canTest) throw new Error("Odmowa użycia innej bazy.");
  return execFileSync(
    "docker",
    [
      "exec",
      "-i",
      "kursavio-e2e-db",
      "psql",
      "-X",
      "-U",
      "postgres",
      "-d",
      "kursavio_8b1_hotpay_offline",
      "-Atq",
      "-v",
      "ON_ERROR_STOP=1",
    ],
    { encoding: "utf8", input: query },
  ).trim();
}

function digest(text: string) {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

type Callback = { reference: string };
async function callback(
  attempt: Callback,
  status: string,
  paymentId: string,
  amount = "29.99",
) {
  const externalId = `${paymentId}-${runMarker}`;
  const values = {
    SEKRET: config!.serviceSecret,
    KWOTA: amount,
    ID_PLATNOSCI: externalId,
    ID_ZAMOWIENIA: attempt.reference,
    STATUS: status,
    SECURE: "offline",
    HASH: digest(
      `${config!.password};${amount};${externalId};${attempt.reference};${status};offline;${config!.serviceSecret}`,
    ),
  };
  const form = new FormData();
  for (const [field, value] of Object.entries(values))
    form.append(field, value);
  const response = await fetch(
    config!.base.origin + "/api/platnosci/hotpay/notyfikacje",
    { method: "POST", body: form },
  );
  const result = response.headers.get("content-type")?.includes("json")
    ? (await response.json()).result
    : null;
  return { status: response.status, result };
}

type Reply = { STATUS: boolean; TRANSAKCJE?: object[] };
const reads = new Map<string, Reply>();
const initCount = new Map<string, number>();
const modes = new Map<string, "lost" | "early" | "badurl" | "refuse">();
let server: Server;

test.beforeAll(async () => {
  if (!canTest) return;
  server = createServer(async (req, res) => {
    try {
      if (req.method !== "POST") {
        res.writeHead(405).end();
        return;
      }
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of req as AsyncIterable<Buffer>) {
        size += chunk.length;
        if (size > 8192) {
          res.writeHead(413).end();
          return;
        }
        chunks.push(chunk);
      }
      const form = await new Response(Buffer.concat(chunks), {
        headers: { "content-type": req.headers["content-type"] ?? "" },
      }).formData();
      const reference = String(form.get("ID_ZAMOWIENIA") ?? "");
      res.setHeader("content-type", "application/json");
      if (req.url === "/KONTO/PRZELEW/") {
        if (
          form.get("API_KEY") !== config!.apiKey ||
          form.get("USLUGA") !== config!.serviceSecret ||
          [...form.keys()].length !== 3
        ) {
          res.writeHead(403).end();
          return;
        }
        res.end(
          JSON.stringify(
            reads.get(reference) ?? { STATUS: true, TRANSAKCJE: [] },
          ),
        );
        return;
      }
      const expected = digest(
        `${config!.password};${form.get("KWOTA")};Kursavio;${config!.returnUrl};${reference};${config!.serviceSecret}`,
      );
      if (
        req.url !== "/" ||
        [...form.keys()].length !== 7 ||
        form.get("TYP") !== "INIT" ||
        form.get("HASH") !== expected ||
        form.get("SEKRET") !== config!.serviceSecret ||
        form.get("NAZWA_USLUGI") !== "Kursavio" ||
        form.get("ADRES_WWW") !== config!.returnUrl
      ) {
        res.writeHead(403).end();
        return;
      }
      initCount.set(reference, (initCount.get(reference) ?? 0) + 1);
      const mode = modes.get(reference);
      if (mode === "lost") {
        res.destroy();
        return;
      }
      if (mode === "refuse") {
        res.end(JSON.stringify({ STATUS: false, WIADOMOSC: "Odmowa testowa" }));
        return;
      }
      if (mode === "early") {
        const notified = await callback({ reference }, "SUCCESS", "HP-WCZESNA");
        if (notified.status !== 200) {
          res.writeHead(500).end();
          return;
        }
      }
      res.end(
        JSON.stringify({
          STATUS: true,
          URL:
            mode === "badurl"
              ? "https://obcy.example.test/platnosc/token"
              : `https://checkout.kursavio.test/platnosc/${reference}?token=prywatny`,
        }),
      );
    } catch {
      res.writeHead(500).end();
    }
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(3136, "127.0.0.1", resolve);
  });
});

test.afterAll(async () => {
  if (server)
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
});

async function placeOfflineOrder() {
  const buyer = await verifiedApiUser("Kursant QA");
  await addViaDatabase(buyer.client, sheet.product);
  const id = (
    await placeViaDatabase(buyer.client, (await quote(buyer.client)).quote)
  ).id!;
  return { buyer, id };
}

async function order() {
  const { buyer, id } = await placeOfflineOrder();
  const key = randomUUID();
  const response = await buyer.client.rpc("commerce_gateway_customer", {
    operation: "begin",
    target: id,
    account_id: config!.accountId,
    request_key: key,
    selected_method: "transfer",
  });
  expect(response.error).toBeNull();
  const attempt = gatewayAttempt.parse(response.data);
  return { buyer, id, key, attempt };
}

function reconcileNow(id: string) {
  sql(`update app_private.payment_reconciliation set available_at=now()+interval '1 hour' where state='queued';
    update app_private.payment_reconciliation set available_at=now() where attempt_id='${id}'`);
}
function queueResult(id: string) {
  return sql(
    `select state||'|'||result from app_private.payment_reconciliation where attempt_id='${id}'`,
  );
}
function grants(id: string) {
  return sql(
    `select count(*) from public.course_entitlements where source_reference='commerce:test:${id}'`,
  );
}
function record(reference: string, paymentId: string, status = "SUCCESS") {
  return {
    ID_ZAMOWIENIA: reference,
    ID_PLATNOSCI: paymentId,
    STATUS: status,
    KWOTA: "29.99",
    KWOTA_SALDO: 28.5,
    EMAIL: "test@example.test",
  };
}

test("inicjalizacja bez ID_PLATNOSCI, powrót bez potwierdzenia, 24 równoległe SUCCESS i jedna lekcja", async ({
  page,
}) => {
  const { buyer, id } = await placeOfflineOrder();
  await browserSession(page, buyer);
  await page.goto(`/panel/zamowienia/${id}?success=true`);
  expect(grants(id)).toBe("0");
  await page
    .getByRole("button", { name: "Sprawdź inicjalizację HotPay offline" })
    .click();
  await expect(
    page
      .getByText("Oczekujemy na potwierdzenie płatności", { exact: false })
      .first(),
  ).toBeVisible();
  const orderState = await orderViaDatabase(buyer.client, id);
  const state = await buyer.client.rpc("commerce_gateway_customer", {
    operation: "lookup",
    target: orderState.attempts[0].id,
    account_id: config!.accountId,
  });
  const attempt = gatewayAttempt.parse(state.data);
  expect(initCount.get(attempt.reference)).toBe(1);
  expect(
    sql(`select initiation, provider_payment is null, provider_session is null, hotpay_checkout_url like 'https://checkout.kursavio.test/%'
    from app_private.payment_attempts where id='${attempt.id}'`),
  ).toBe("ready|t|t|t");
  expect(grants(id)).toBe("0");
  expect((await page.request.get(privateFile)).status()).toBe(404);
  await expect(
    page.locator('a[href^="https://checkout.kursavio.test"]'),
  ).toHaveCount(0);
  const payment = "HP-ORD/170";
  expect(await callback(attempt, "PENDING", payment)).toMatchObject({
    status: 200,
  });
  expect(grants(id)).toBe("0");
  const results = await Promise.all(
    Array.from({ length: 24 }, () => callback(attempt, "SUCCESS", payment)),
  );
  expect(results.filter((reply) => reply.result === "applied")).toHaveLength(1);
  expect(results.filter((reply) => reply.result === "duplicate")).toHaveLength(
    23,
  );
  expect(results.every((reply) => reply.status === 200)).toBe(true);
  await Promise.all([machine("tick", {}), machine("tick", {})]);
  expect(grants(id)).toBe("1");
  expect(
    sql(
      `select count(*) from app_private.notification_outbox where order_id='${id}' and kind='access'`,
    ),
  ).toBe("1");
  await page.reload();
  await expect(page.getByText("Możesz już rozpocząć naukę")).toBeVisible();
  await page.getByRole("link", { name: /Rozpocznij naukę/ }).click();
  await expect(page).toHaveURL(/\/nauka\/test-sprzedazy-arkusz/);
  const attachment = await page.request.get(privateFile);
  expect(attachment.ok()).toBe(true);
  expect(await attachment.text()).toContain("tydzien,wynik");
});

test("odmowa, późne oczekiwanie po sukcesie i wpłata o innym numerze zachowują historię", async () => {
  const { buyer, id, key, attempt } = await order();
  await startGatewayAttempt(attempt, key);
  expect((await callback(attempt, "FAILURE", "HP-2-OK")).status).toBe(200);
  expect((await orderViaDatabase(buyer.client, id)).status).toBe("failed");
  expect(grants(id)).toBe("0");
  expect((await callback(attempt, "SUCCESS", "HP-2-OK")).status).toBe(200);
  expect(await callback(attempt, "PENDING", "HP-2-OK")).toEqual({
    status: 200,
    result: "ignored",
  });
  expect(await callback(attempt, "SUCCESS", "HP-2-EXTRA")).toEqual({
    status: 200,
    result: "duplicate_payment",
  });
  expect((await orderViaDatabase(buyer.client, id)).status).toBe("paid");
  expect(queueResult(attempt.id)).toBe("review|mismatch");
  await machine("tick", {});
  expect(grants(id)).toBe("1");
});

test("utracona odpowiedź, pusta tablica, nieznany status oraz kilka rekordów nie uruchamiają ponownej inicjalizacji", async () => {
  for (const [mode, response, expected, count] of [
    ["lost", () => ({ STATUS: true, TRANSAKCJE: [] }), "queued|not_found", 0],
    [
      "lost",
      (reference: string) => ({
        STATUS: true,
        TRANSAKCJE: [record(reference, "HP-ODCZYT")],
      }),
      "review|unclassified",
      1,
    ],
    [
      "lost",
      (reference: string) => ({
        STATUS: true,
        TRANSAKCJE: [
          record(reference, "HP-READ/A"),
          record(reference, "HP-READ/B", "KOD"),
        ],
      }),
      "review|multiple",
      2,
    ],
    ["refuse", () => ({ STATUS: false }), "queued|network", 0],
    ["badurl", () => ({ STATUS: true, TRANSAKCJE: [] }), "queued|not_found", 0],
  ] as const) {
    const { id, key, attempt } = await order();
    modes.set(attempt.reference, mode);
    await startGatewayAttempt(attempt, key);
    await startGatewayAttempt(attempt, key);
    expect(initCount.get(attempt.reference)).toBe(1);
    expect(
      sql(
        `select initiation from app_private.payment_attempts where id='${attempt.id}'`,
      ),
    ).toBe("uncertain");
    reads.set(attempt.reference, response(attempt.reference));
    reconcileNow(attempt.id);
    await reconcileGateway();
    expect(queueResult(attempt.id)).toBe(expected);
    expect(
      sql(
        `select count(*) from app_private.hotpay_payment_observations where attempt_id='${attempt.id}'`,
      ),
    ).toBe(String(count));
    expect(grants(id)).toBe("0");
  }
});

test("notyfikacja przed odpowiedzią i awaria zapisu z ponowieniem po restarcie workera", async () => {
  test.setTimeout(80000);
  const first = await order();
  modes.set(first.attempt.reference, "early");
  await startGatewayAttempt(first.attempt, first.key);
  expect((await orderViaDatabase(first.buyer.client, first.id)).status).toBe(
    "paid",
  );
  expect(
    sql(
      `select initiation from app_private.payment_attempts where id='${first.attempt.id}'`,
    ),
  ).toBe("ready");

  const { buyer, id, key, attempt } = await order();
  await startGatewayAttempt(attempt, key);
  expect(await callback(attempt, "SUCCESS", "HP-AWARIA", "30.00")).toEqual({
    status: 422,
    result: "mismatch",
  });
  expect(grants(id)).toBe("0");
  sql(`create function app_private.hotpay_qa_unavailable() returns trigger language plpgsql set search_path='' as $$
    begin if new.order_id='${id}'::uuid then raise exception 'test_awarii'; end if; return new; end $$;
    create trigger hotpay_qa_unavailable before insert on app_private.payment_events for each row execute function app_private.hotpay_qa_unavailable()`);
  try {
    expect((await callback(attempt, "SUCCESS", "HP-AWARIA")).status).toBe(503);
    expect((await orderViaDatabase(buyer.client, id)).status).toBe("pending");
  } finally {
    sql(
      "drop trigger hotpay_qa_unavailable on app_private.payment_events; drop function app_private.hotpay_qa_unavailable()",
    );
  }
  expect((await callback(attempt, "SUCCESS", "HP-AWARIA")).status).toBe(200);
  runWorker("http://127.0.0.1:1");
  expect(grants(id)).toBe("1");
  expect(
    sql(
      `select sent_at is null from app_private.notification_outbox where order_id='${id}' and kind='access'`,
    ),
  ).toBe("t");
  sql(
    `update app_private.notification_outbox set next_at=now() where order_id='${id}'`,
  );
  for (let count = 0; count < 2; count++) runWorker();
  expect(grants(first.id)).toBe("1");
  expect(grants(id)).toBe("1");
  expect(
    sql(
      `select count(*) from app_private.notification_outbox where order_id='${id}' and kind='access'`,
    ),
  ).toBe("1");
});

test("konto bramki zna kolejkę, ale podpis HotPay nie może obsługiwać innej próby", async () => {
  const first = await order();
  const second = await order();
  await startGatewayAttempt(first.attempt, first.key);
  await startGatewayAttempt(second.attempt, second.key);
  expect(
    (await callback(first.attempt, "PENDING", "HP-TYLKO-JEDNA")).status,
  ).toBe(200);
  expect(await callback(second.attempt, "SUCCESS", "HP-TYLKO-JEDNA")).toEqual({
    status: 409,
    result: "conflict",
  });
  expect(
    await callback({ reference: randomUUID() }, "SUCCESS", "HP-INNY"),
  ).toEqual({ status: 422, result: "invalid" });
  expect(grants(second.id)).toBe("0");
  expect(
    await gatewayRpc("event", {
      provider: "local_gateway",
      environment: "test",
      accountId: config!.accountId,
      reference: second.attempt.reference,
      paymentId: "HP-ZLY-OPERATOR",
      type: "paid",
      amount: 2999,
      currency: "PLN",
    }),
  ).toEqual({ result: "invalid" });
  expect(
    (
      await fetch(
        config!.base.origin + "/api/platnosci/laboratorium/notyfikacje",
        { method: "POST" },
      )
    ).status,
  ).toBe(404);
});

test("Chromium pokazuje status HotPay, kolejkę i blokadę LIVE w centrum operatora", async ({
  page,
}) => {
  const owner = await verifiedApiUser("Administrator QA");
  sql(
    `update public.user_roles set role='superadmin' where user_id='${owner.id}'`,
  );
  await verifyMfa(owner);
  await browserSession(page, owner);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/administracja/platnosci/operator");
  await expect(
    page.getByRole("heading", { name: "Centrum operatora" }),
  ).toBeVisible();
  await expect(page.getByText("HotPay · test protokołu offline")).toBeVisible();
  await expect(
    page.getByText("Kilka płatności dla próby").first(),
  ).toBeVisible();
  await expect(
    page.getByText(/Sandboxa oczekuje potwierdzenia/i),
  ).toBeVisible();
  if (process.env.KURSAVIO_CAPTURE_HOTPAY === "true") {
    const directory = "docs/screenshots/stage-8b1";
    await mkdir(directory, { recursive: true });
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.screenshot({
      path: `${directory}/01-centrum-operatora.png`,
      animations: "disabled",
    });
    await page.locator("#kolejka").scrollIntoViewIfNeeded();
    await page.screenshot({
      path: `${directory}/02-kolejka-uzgadniania.png`,
      animations: "disabled",
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/administracja/platnosci/operator");
    await expect(
      page.getByRole("heading", { name: "Centrum operatora" }),
    ).toBeVisible();
    await page.screenshot({
      path: `${directory}/03-centrum-mobilne.png`,
      animations: "disabled",
    });
  }
});
