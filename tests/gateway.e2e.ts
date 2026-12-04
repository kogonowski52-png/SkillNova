import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { browserSession, verifyMfa } from "./admin-fixture";
import {
  addInBrowser,
  checkoutInBrowser,
  orderViaDatabase,
  privateFile,
  runWorker,
} from "./commerce-fixture";
import {
  claimLab,
  fixtureFault,
  fixtureMetrics,
  fixtureStatus,
  gatewayTesting,
  labBegin,
  labCallback,
  labLookup,
  labOrder,
  labSql,
  labStaff,
  labStart,
  payThroughBrowser,
  recoverLab,
} from "./gateway-fixture";
import { gatewayConfig } from "../src/lib/commerce/config";
import { gatewayRpc } from "../src/lib/commerce/gateway-service";
import { machine } from "../src/lib/commerce/machine";

test.skip(
  !gatewayTesting,
  "Wymagane osobny lokalny Supabase i lokalna bramka Kursavio.",
);
test.describe.configure({ mode: "serial" });

test("Chromium: wybór BLIK, niezaufany powrót, odrębna bramka, 24 kopie zdarzenia i prywatny plik", async ({
  page,
  browser,
  baseURL,
}) => {
  const buyer = await labStaff();
  await browserSession(page, buyer);
  await addInBrowser(page);
  await page.goto("/zamowienie");
  const id = await checkoutInBrowser(page);
  await expect(page.getByRole("radio", { name: "Karta" })).toHaveCount(0);
  await page.goto(`/panel/zamowienia/${id}?success=true`);
  await expect(
    page.getByRole("heading", { name: "Oczekuje na płatność" }),
  ).toBeVisible();
  const attempt = await payThroughBrowser(page);
  await page
    .getByRole("button", { name: "Potwierdź płatność testową" })
    .click();
  await expect(page).toHaveURL(new RegExp(`/panel/zamowienia/${id}$`));
  const payment = await labLookup(buyer, attempt);
  const callbacks = await Promise.all(
    Array.from({ length: 24 }, () => labCallback(payment, "paid")),
  );
  expect(
    callbacks.every(
      (event) => event.status === 200 && event.result === "duplicate",
    ),
  ).toBe(true);
  await Promise.all([recoverLab(), recoverLab()]);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Możesz już rozpocząć naukę" }),
  ).toBeVisible();
  expect(await (await page.request.get(privateFile)).text()).toContain(
    "tydzien,zgloszenia",
  );
  expect(
    labSql(
      `select count(*) from app_private.payment_events where order_id='${id}' and event_type='paid'`,
    ),
  ).toBe("1");
  expect(
    labSql(
      `select count(*) from app_private.notification_outbox where order_id='${id}' and kind in ('paid','access')`,
    ),
  ).toBe("2");
  const visitor = await browser.newPage({ baseURL });
  expect((await visitor.request.get(privateFile)).status()).toBe(404);
  await visitor.close();
});

test("utracona odpowiedź przy inicjalizacji nie tworzy drugiej sesji i jest odzyskiwana wyłącznie odczytem", async () => {
  const buyer = await labStaff();
  const id = await labOrder(buyer);
  const first = await labBegin(buyer, id);
  const before = await fixtureMetrics();
  await fixtureFault("lost");
  const checkout = await Promise.all([labStart(first), labStart(first)]);
  expect(checkout.every((x) => x?.checkoutUrl === null)).toBe(true);
  expect((await labLookup(buyer, first.data.id)).initiation).toBe("uncertain");
  const again = await labBegin(buyer, id);
  expect(again.data.id).toBe(first.data.id);
  expect((await labStart(again))?.checkoutUrl).toBeNull();
  expect(
    (await fixtureMetrics()).init_requests - (before.init_requests ?? 0),
  ).toBe(1);
  await fixtureStatus(first.data.reference, "paid", false);
  labSql(
    `update app_private.payment_reconciliation set available_at=now() where attempt_id='${first.data.id}'`,
  );
  await recoverLab();
  expect((await labLookup(buyer, first.data.id)).initiation).toBe("ready");
  expect((await orderViaDatabase(buyer.client, id)).fulfillment).toBe(
    "fulfilled",
  );
  expect((await fixtureMetrics()).read_requests).toBeGreaterThan(
    before.read_requests ?? 0,
  );
});

test("notyfikacja przed odpowiedzią oraz równoległe stany i statusy po sukcesie", async () => {
  const buyer = await labStaff();
  const id = await labOrder(buyer);
  const attempt = await labBegin(buyer, id, "transfer");
  await fixtureFault("early");
  await labStart(attempt);
  const row = await labLookup(buyer, attempt.data.id);
  expect([row.status, row.initiation]).toEqual(["paid", "ready"]);
  const results = await Promise.all([
    labCallback(row, "pending"),
    labCallback(row, "failed"),
    labCallback(row, "paid"),
  ]);
  expect(results.map((x) => x.result)).toEqual([
    "ignored",
    "ignored",
    "duplicate",
  ]);
  await recoverLab();
  expect((await orderViaDatabase(buyer.client, id)).fulfillment).toBe(
    "fulfilled",
  );
});

test("nieznana referencja, wadliwy multipart, zły podpis, zła kwota i izolacja podpisu symulatora", async ({
  baseURL,
}) => {
  const buyer = await labStaff();
  const id = await labOrder(buyer);
  const attempt = await labBegin(buyer, id);
  await labStart(attempt);
  const row = await labLookup(buyer, attempt.data.id);
  expect((await labCallback(row, "paid", {}, { badKey: true })).status).toBe(
    401,
  );
  expect((await labCallback(row, "paid", {}, { duplicate: true })).status).toBe(
    401,
  );
  expect(
    (await labCallback(row, "paid", { reference: randomUUID() })).status,
  ).toBe(422);
  expect((await labCallback(row, "paid", { total: "27.99" })).result).toBe(
    "mismatch",
  );
  expect((await labCallback(row, "paid", { currency: "EUR" })).result).toBe(
    "mismatch",
  );
  const config = gatewayConfig()!;
  const direct = await machine("event", {
    provider: "local_gateway",
    environment: "test",
    eventId: randomUUID(),
    attemptId: row.id,
    orderId: id,
    accountId: config.accountId,
    reference: row.reference,
    paymentId: row.paymentId,
    amount: row.amount,
    currency: "PLN",
    type: "paid",
  });
  expect(direct.data).toEqual({ result: "invalid" });
  expect((await orderViaDatabase(buyer.client, id)).status).toBe("pending");
  expect(
    (
      await fetch(new URL("/api/platnosci/hotpay/notyfikacje", baseURL), {
        method: "POST",
      })
    ).status,
  ).toBe(404);
  expect(
    (
      await fetch(new URL("/api/platnosci/testowe", baseURL), {
        method: "POST",
      })
    ).status,
  ).toBe(404);
  const other = await labStaff();
  expect(
    (
      await other.client.rpc("commerce_gateway_customer", {
        operation: "lookup",
        target: row.id,
        account_id: config.accountId,
      })
    ).data,
  ).toBeNull();
});

test("odrębna druga wpłata oraz płatność po zamknięciu zachowują finansową historię", async () => {
  const buyer = await labStaff();
  const order = await labOrder(buyer);
  const first = await labBegin(buyer, order);
  await labStart(first);
  const firstRow = await labLookup(buyer, first.data.id);
  expect((await labCallback(firstRow, "failed")).result).toBe("applied");
  const second = await labBegin(buyer, order, "transfer");
  await labStart(second);
  const secondRow = await labLookup(buyer, second.data.id);
  expect(secondRow.paymentId).not.toBe(firstRow.paymentId);
  expect((await labCallback(secondRow, "paid")).result).toBe("applied");
  expect((await labCallback(firstRow, "paid")).result).toBe(
    "duplicate_payment",
  );
  await recoverLab();
  expect((await orderViaDatabase(buyer.client, order)).review).toBe(
    "duplicate_payment",
  );
  const other = await labStaff();
  const expired = await labOrder(other);
  const late = await labBegin(other, expired);
  await labStart(late);
  const lateRow = await labLookup(other, late.data.id);
  labSql(
    `update app_private.orders set created_at=now()-interval '31 min', expires_at=now()-interval '1 min' where id='${expired}'`,
  );
  expect((await labCallback(lateRow, "paid")).result).toBe("late_payment");
  await recoverLab();
  expect((await orderViaDatabase(other.client, expired)).fulfillment).toBe(
    "needs_review",
  );
});

test("dzierżawa, awaria zapisu, ponowienie i równoległy odczyt zachowują jedną realizację", async () => {
  const buyer = await labStaff();
  const id = await labOrder(buyer);
  const decision = await labBegin(buyer, id);
  await labStart(decision);
  const row = await labLookup(buyer, decision.data.id);
  labSql(`update app_private.payment_reconciliation set available_at=now()+interval '1 hour' where state='queued';
    update app_private.payment_reconciliation set available_at=now() where attempt_id='${row.id}'`);
  const lease = await claimLab();
  expect(lease?.id).toBe(row.id);
  labSql(
    `update app_private.payment_reconciliation set lease_until=now()-interval '1 second' where attempt_id='${row.id}'`,
  );
  expect(
    await gatewayRpc("poll_result", {
      attemptId: row.id,
      lease: lease?.lease,
      result: "not_found",
    }),
  ).toEqual({ result: "stale" });
  labSql(`create function app_private.gateway_test_failure() returns trigger language plpgsql set search_path='' as $$ begin
    if new.order_id='${id}'::uuid and new.event_type='paid' then raise exception 'test_awarii_zapisu'; end if; return new; end $$;
    create trigger gateway_test_failure before insert on app_private.payment_events for each row execute function app_private.gateway_test_failure()`);
  try {
    expect((await labCallback(row, "paid")).status).toBe(503);
  } finally {
    labSql(
      "drop trigger gateway_test_failure on app_private.payment_events; drop function app_private.gateway_test_failure()",
    );
  }
  await fixtureStatus(row.reference, "paid", false);
  await Promise.all([recoverLab(), labCallback(row, "paid")]);
  await recoverLab();
  expect((await orderViaDatabase(buyer.client, id)).fulfillment).toBe(
    "fulfilled",
  );
  expect(
    labSql(
      `select count(*) from app_private.fulfillment_events where order_id='${id}' and outcome='granted'`,
    ),
  ).toBe("1");
});

test("odrzucenie, awaria usługi, wadliwa odpowiedź i obcy adres nie tworzą kolejnego obciążenia", async () => {
  for (const fault of ["declined", "outage", "malformed", "redirect"]) {
    await test.step(fault, async () => {
      const buyer = await labStaff();
      const id = await labOrder(buyer);
      const attempt = await labBegin(buyer, id);
      const before = await fixtureMetrics();
      await fixtureFault(fault);
      const result = await labStart(attempt);
      expect(result?.checkoutUrl).toBeNull();
      const saved = await labLookup(buyer, attempt.data.id);
      expect(saved.initiation).toBe(
        fault === "declined" ? "rejected" : "uncertain",
      );
      expect(saved.providerSession).toBeNull();
      expect(
        (await fixtureMetrics()).init_requests - before.init_requests,
      ).toBe(1);
      expect((await orderViaDatabase(buyer.client, id)).fulfillment).toBe(
        "not_started",
      );
    });
  }
});

test("potwierdzona płatność przetrwa awarię realizacji, równoległe ponowienia i restart workera", async () => {
  test.setTimeout(80000);
  const [buyer, operator] = await Promise.all([labStaff(), labStaff("admin")]);
  await verifyMfa(operator);
  const id = await labOrder(buyer);
  const decision = await labBegin(buyer, id);
  await labStart(decision);
  const row = await labLookup(buyer, decision.data.id);
  expect((await labCallback(row, "paid")).result).toBe("applied");
  expect(await orderViaDatabase(buyer.client, id)).toMatchObject({
    status: "paid",
    fulfillment: "pending",
  });

  labSql(`create function app_private.gateway_test_entitlement_failure() returns trigger language plpgsql set search_path='' as $$ begin
    if new.source_reference='commerce:test:${id}' then raise exception 'test_awarii_dostepu'; end if; return new; end $$;
    create trigger gateway_test_entitlement_failure before insert on public.course_entitlements for each row execute function app_private.gateway_test_entitlement_failure()`);
  try {
    runWorker();
    expect(await orderViaDatabase(buyer.client, id)).toMatchObject({
      status: "paid",
      fulfillment: "needs_review",
      review: "fulfillment_error",
    });
    expect(
      labSql(
        `select count(*) from public.course_entitlements where source_reference='commerce:test:${id}'`,
      ),
    ).toBe("0");
  } finally {
    labSql(
      "drop trigger gateway_test_entitlement_failure on public.course_entitlements; drop function app_private.gateway_test_entitlement_failure()",
    );
  }

  const retries = await Promise.all(
    Array.from({ length: 4 }, () =>
      operator.client.rpc("commerce_admin", { section: "retry", target: id }),
    ),
  );
  expect(retries.every(({ error }) => error === null)).toBe(true);
  expect(retries.flatMap(({ data }) => (data ? [data] : []))).toEqual([{ id }]);
  runWorker();
  expect(await orderViaDatabase(buyer.client, id)).toMatchObject({
    status: "paid",
    fulfillment: "fulfilled",
    review: null,
  });
  expect(
    labSql(
      `select count(*) from public.course_entitlements where source_reference='commerce:test:${id}'`,
    ),
  ).toBe("1");
  expect(
    labSql(
      `select kind || ':' || count(*) from app_private.notification_outbox where order_id='${id}' group by kind order by kind`,
    ),
  ).toBe("access:1\nfulfillment_issue:1\npaid:1\nreceived:1");
});

test("uzgadnianie i limit wymagają uprawnień, a monitoring liczy szacunek z udokumentowanych wpisów", async ({
  page,
}) => {
  const [owner, support] = await Promise.all([
    labStaff("superadmin"),
    labStaff("support"),
  ]);
  expect(
    (
      await support.client.rpc("commerce_gateway_admin", {
        operation: "report",
      })
    ).error,
  ).toBeTruthy();
  expect(
    (
      await owner.client.rpc("commerce_limit", {
        operation: "entry",
        payload: {},
      })
    ).error,
  ).toBeTruthy();
  await verifyMfa(owner);
  const date = labSql("select (now() at time zone 'Europe/Warsaw')::date");
  const before = (
    await owner.client.rpc("commerce_limit", { operation: "report" })
  ).data.estimate as number;
  const data = await owner.client.rpc("commerce_limit", {
    operation: "entry",
    payload: {
      kind: "other_accrued",
      amount: 3700,
      date,
      note: "Syntetyczny dokument QA",
    },
  });
  expect(data.data?.id).toBeTruthy();
  const report = await owner.client.rpc("commerce_limit", {
    operation: "report",
  });
  expect(report.data.estimate).toBe(before + 3700);
  await browserSession(page, owner);
  await page.goto("/administracja/platnosci/operator");
  await expect(
    page.getByRole("heading", { name: "Centrum operatora" }),
  ).toBeVisible();
  await expect(
    page.getByText("Lokalna bramka demonstracyjna", { exact: true }),
  ).toBeVisible();
  await page.goto("/administracja/platnosci/limit");
  await expect(
    page.getByRole("heading", { name: "Limit działalności nierejestrowanej" }),
  ).toBeVisible();
  await expect(
    page.getByText("Syntetyczny dokument QA", { exact: true }).first(),
  ).toBeVisible();
});
