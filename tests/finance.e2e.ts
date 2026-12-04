import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { browserSession, verifyMfa } from "./admin-fixture";
import {
  addViaDatabase,
  bundle,
  chart,
  orderViaDatabase,
  placeViaDatabase,
  privateFile,
  quote,
  runWorker,
  sheet,
} from "./commerce-fixture";
import { verifiedApiUser } from "./supabase-fixture";
import { hotPayOfflineConfig } from "../src/lib/commerce/config";
import {
  gatewayAttempt,
  gatewayRpc,
} from "../src/lib/commerce/gateway-service";
import { machine } from "../src/lib/commerce/machine";

const config = hotPayOfflineConfig();
const financeTesting =
  process.env.KURSAVIO_TEST_FINANCE === "true" &&
  config?.base.database === "http://127.0.0.1:54345" &&
  config.base.origin ===
    (process.env.KURSAVIO_TEST_FINANCE_ORIGIN ?? "http://127.0.0.1:3141");
test.skip(!financeTesting, "Wymagana odseparowana baza i aplikacja Etapu 8C.");
test.describe.configure({ mode: "serial" });
type Actor = Awaited<ReturnType<typeof verifiedApiUser>>;
let maker: Actor, checker: Actor, customer: Actor, other: Actor, support: Actor;
const captures: Record<string, string> = {};
const run = randomUUID().slice(0, 8);
const chartPrice = 3999;
const sql = (query: string) => {
  if (!financeTesting) throw Error("Odmowa użycia innej bazy.");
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
    { input: query, encoding: "utf8" },
  ).trim();
};
function escapeSql(value: string) {
  if (!/^[a-f0-9-]{36}$/.test(value)) throw Error("Identyfikator testowy");
  return value;
}
async function operator(
  role: "admin" | "superadmin" | "support",
  name: string,
  stepped: boolean,
) {
  const person = await verifiedApiUser(name);
  sql(
    `update public.user_roles set role='${role}' where user_id='${escapeSql(person.id)}'`,
  );
  if (stepped) await verifyMfa(person);
  return person;
}
test.beforeAll(async () => {
  if (!financeTesting) return;
  [maker, checker, customer, other, support] = await Promise.all([
    operator("admin", "Operator QA", true),
    operator("superadmin", "Właściciel QA", true),
    verifiedApiUser("Kursant QA"),
    verifiedApiUser("Drugi kursant QA"),
    operator("support", "Obsługa QA", false),
  ]);
  if (
    sql(
      "select count(*) from app_private.commerce_limit_versions where year=2026",
    ) === "0"
  ) {
    const seed = await checker.client.rpc("commerce_limit", {
      operation: "configure",
      payload: {
        year: 2026,
        amount: 1081350,
        approved: false,
        source:
          "https://podatki.gov.pl/poradniki-i-informatory/dzialalnosc-nierejestrowana",
      },
    });
    expect(seed.error?.message ?? null).toBeNull();
  }
});
const finance = (
  actor: Actor,
  operation: string,
  payload: Record<string, unknown> = {},
) => actor.client.rpc("commerce_finance_action", { operation, payload });
const read = (
  actor: Actor,
  operation: string,
  filters: Record<string, unknown> = {},
) => actor.client.rpc("commerce_finance_read", { operation, filters });
async function action(
  actor: Actor,
  operation: string,
  payload: Record<string, unknown> = {},
) {
  const { data, error } = await finance(actor, operation, payload);
  expect(error?.message ?? null).toBeNull();
  return data as {
    id: string;
    duplicate?: boolean;
    rows?: Record<string, unknown>[];
    balance?: number;
  };
}
async function purchase(
  products: string[],
  buyer = customer,
  options: { late?: boolean; excess?: boolean } = {},
) {
  for (const product of products) {
    expect(await addViaDatabase(buyer.client, product)).not.toHaveProperty(
      "error",
    );
  }
  const id = escapeSql(
    (await placeViaDatabase(buyer.client, (await quote(buyer.client)).quote))
      .id!,
  );
  const rpc = await buyer.client.rpc("commerce_gateway_customer", {
    operation: "begin",
    target: id,
    account_id: config!.accountId,
    request_key: randomUUID(),
    selected_method: "transfer",
  });
  const a = gatewayAttempt.parse(rpc.data);
  await gatewayRpc("dispatch", { attemptId: a.id });
  if (options.late)
    sql(
      `update app_private.orders set created_at=now()-interval '31 minutes', expires_at=now()-interval '1 minute' where id='${id}'`,
    );
  const notify = (paymentId: string) =>
    gatewayRpc("event", {
      provider: "hotpay",
      environment: "test",
      accountId: config!.accountId,
      reference: a.reference,
      paymentId,
      amount: a.amount,
      currency: "PLN",
      type: "paid",
    });
  const external = "HP-8C-" + randomUUID();
  expect(await notify(external)).toEqual({
    result: options.late ? "late_payment" : "applied",
  });
  if (options.excess)
    expect(await notify("EXTRA-" + external)).toEqual({
      result: "duplicate_payment",
    });
  await machine("tick", {});
  const event = escapeSql(
    sql(
      `select event_id from app_private.finance_payments where order_id='${id}' and outcome='${options.excess ? "duplicate_payment" : options.late ? "late_payment" : "applied"}'`,
    ),
  );
  return {
    id,
    event,
    total: a.amount,
    external: options.excess ? "EXTRA-" + external : external,
  };
}
const reservation = (
  order: Awaited<ReturnType<typeof purchase>>,
  scope: Record<string, unknown>,
) => ({
  order: order.id,
  payment: order.event,
  provider: "hotpay",
  reason: "Uzasadniona dyspozycja syntetyczna",
  key: randomUUID(),
  ...scope,
});
const getRefund = (id: string) => read(checker, "refund", { id });
const decision = (id: string, scenario = "success") =>
  action(checker, "refund_approve", {
    id,
    scenario,
    reason: "Zatwierdzono poprawną dyspozycję testową",
  });
function due(id: string) {
  sql(
    `update app_private.refund_jobs set next_at=now() where refund_id='${escapeSql(id)}'`,
  );
}
async function advance(id: string, steps = 1) {
  for (let number = 0; number < steps; number++) {
    due(id);
    await machine("finance_tick", {});
  }
}
async function status(id: string) {
  const response = await getRefund(id);
  expect(response.error).toBeNull();
  return response.data.status as string;
}
function grants(order: string, course?: string) {
  return sql(
    `select count(*) from public.course_entitlements where source_reference='commerce:test:${escapeSql(order)}' and revoked_at is null ${course ? `and course_id='${course}'` : ""}`,
  );
}

test("pełny zwrot 29,99 zł, dwie role, prywatny plik i jedno rozliczenie po restarcie", async ({
  page,
}) => {
  const o = await purchase([sheet.product]);
  expect(o.total).toBe(2999);
  captures.order = o.id;
  expect(grants(o.id)).toBe("1");
  const progress = await customer.client.rpc("lms_progress", {
    target: sheet.course,
    edition: "1.0.0",
    section: 1,
    item: 1,
    event: "complete",
  });
  expect(progress.error?.message ?? null).toBeNull();
  const proposal = reservation(o, { mode: "order", revoke: true });
  // Reserve through the application HTML form.
  await browserSession(page, maker);
  await page.goto(
    "/administracja/zwroty?zamowienie=" + o.id + "&platnosc=" + o.event,
  );
  await page.getByLabel("Zakres").selectOption("order");
  await page.getByLabel("Uzasadnienie", { exact: true }).fill(proposal.reason);
  await page
    .getByLabel("Cofnij dostęp z właściwej pozycji po pełnym zwrocie")
    .check();
  await page.getByRole("button", { name: "Zarezerwuj zwrot" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Zapisano" }),
  ).toBeVisible();
  const id = escapeSql(
    sql(`select id from app_private.payment_refunds where order_id='${o.id}'`),
  );
  captures.full = id;
  expect(
    (
      await finance(maker, "refund_approve", {
        id,
        reason: "Nie wolno zatwierdzić własnego zwrotu",
      })
    ).error?.message,
  ).toContain("finance_dual_control");
  expect(
    (
      await finance(support, "refund_approve", {
        id,
        reason: "Nie wolno zatwierdzać bez uprawnień",
      })
    ).error,
  ).toBeTruthy();
  await decision(id);
  await advance(id);
  expect(await status(id)).toBe("sent");
  expect(grants(o.id)).toBe("1");
  due(id);
  runWorker();
  expect(await status(id)).toBe("pending");
  due(id);
  await Promise.all([machine("finance_tick", {}), machine("finance_tick", {})]);
  expect(await status(id)).toBe("completed");
  expect(grants(o.id)).toBe("0");
  expect((await orderViaDatabase(customer.client, o.id)).status).toBe("paid");
  expect(
    sql(`select count(*) from public.learning_progress where user_id='${escapeSql(customer.id)}'
    and course_id='${sheet.course}' and completed_at is not null`),
  ).toBe("1");
  expect(
    sql(
      `select count(*) from app_private.financial_entries where refund_id='${id}'`,
    ),
  ).toBe("1");
  await page.context().clearCookies();
  await browserSession(page, customer);
  expect((await page.request.get(privateFile)).status()).toBe(404);
  const d = (await getRefund(id)).data.document;
  captures.refundDoc = d;
  const pdf = await page.request.get("/panel/dokumenty/" + d + "/plik");
  expect(pdf.status()).toBe(200);
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
});

test("dwa częściowe zwroty, idempotencja, salda i równoległa blokada", async () => {
  const o = await purchase([chart.product], other);
  expect(o.total).toBe(chartPrice);
  const p = reservation(o, { mode: "amount", amount: 1000 });
  const first = await action(maker, "refund_reserve", p);
  captures.partial = first.id;
  expect(await action(maker, "refund_reserve", p)).toMatchObject({
    id: first.id,
    duplicate: true,
  });
  expect(
    (await finance(maker, "refund_reserve", { ...p, amount: 1100 })).error
      ?.message,
  ).toContain("finance_idempotency");
  const requests = await Promise.all(
    [0, 1].map(() =>
      finance(
        maker,
        "refund_reserve",
        reservation(o, { mode: "amount", amount: 2000 }),
      ),
    ),
  );
  expect(requests.filter((row) => row.data?.id)).toHaveLength(1);
  expect(
    requests.filter((row) => row.error?.message.includes("finance_capacity")),
  ).toHaveLength(1);
  const second = requests.find((row) => row.data?.id)!.data.id;
  expect(
    (
      await finance(
        maker,
        "refund_reserve",
        reservation(o, { mode: "amount", amount: 1000 }),
      )
    ).error?.message,
  ).toBe("finance_capacity");
  for (const id of [first.id, second]) {
    await decision(id);
    await advance(id, 3);
  }
  expect(grants(o.id)).toBe("1");
  expect(
    sql(
      `select sum(amount_grosze) from app_private.financial_entries where order_id='${o.id}'`,
    ),
  ).toBe("3000");
});

test("nadpłata, spóźniona wpłata, pozycja i pakiet; inne źródło dostępu", async () => {
  const extra = await purchase([sheet.product], customer, { excess: true });
  expect(
    (
      await finance(
        maker,
        "refund_reserve",
        reservation(extra, { mode: "order", revoke: true }),
      )
    ).error?.message,
  ).toBe("finance_access_scope");
  const refund = await action(
    maker,
    "refund_reserve",
    reservation(extra, { mode: "amount", amount: extra.total }),
  );
  captures.excess = refund.id;
  await decision(refund.id);
  await advance(refund.id, 3);
  expect(grants(extra.id)).toBe("1");
  const late = await purchase([sheet.product], other, { late: true });
  const lateRefund = await action(
    maker,
    "refund_reserve",
    reservation(late, { mode: "amount", amount: late.total }),
  );
  await decision(lateRefund.id);
  await advance(lateRefund.id, 3);
  expect(grants(late.id)).toBe("0");
  const multiBuyer = await verifiedApiUser("Kursant kilku kursów QA");
  const multiple = await purchase([sheet.product, chart.product], multiBuyer);
  sql(`insert into public.course_entitlements(user_id,course_id,source,source_reference)
    values('${escapeSql(multiBuyer.id)}','${sheet.course}','admin','finance-qa-other-source')`);
  const item = escapeSql(
    sql(
      `select id from app_private.order_items where order_id='${multiple.id}' and product_id='${sheet.product}'`,
    ),
  );
  const line = await action(
    maker,
    "refund_reserve",
    reservation(multiple, { mode: "item", item, revoke: true }),
  );
  await decision(line.id);
  await advance(line.id, 3);
  expect(grants(multiple.id, sheet.course)).toBe("0");
  expect(grants(multiple.id, chart.course)).toBe("1");
  expect(
    sql(`select count(*) from public.course_entitlements where user_id='${escapeSql(multiBuyer.id)}'
    and course_id='${sheet.course}' and source='admin' and revoked_at is null`),
  ).toBe("1");
  expect(grants(extra.id, sheet.course)).toBe("1");
  const pack = await purchase([bundle.product], other);
  const reversal = await action(
    maker,
    "refund_reserve",
    reservation(pack, { mode: "order", revoke: true }),
  );
  await decision(reversal.id);
  await advance(reversal.id, 3);
  expect(grants(pack.id)).toBe("0");
});

test("wynik niejednoznaczny, powtórzenie procesu, awaria transakcji i nieudany zwrot", async () => {
  const o = await purchase(
    [sheet.product],
    await verifiedApiUser("Zwrot nierozstrzygnięty QA"),
  );
  const request = await action(
    maker,
    "refund_reserve",
    reservation(o, { mode: "amount", amount: 2000 }),
  );
  captures.uncertain = request.id;
  await decision(request.id, "uncertain");
  sql(`create function app_private.finance_test_interruption() returns trigger language plpgsql set search_path='' as $$
 begin if new.refund_id='${request.id}'::uuid then raise exception 'test_awarii_finance'; end if; return new; end $$;
 create trigger finance_test_interruption before update on app_private.refund_jobs for each row execute function app_private.finance_test_interruption()`);
  try {
    await expect(machine("finance_tick", {})).rejects.toThrow(
      "commerce_storage_error",
    );
    expect(await status(request.id)).toBe("queued");
  } finally {
    sql(
      "drop trigger finance_test_interruption on app_private.refund_jobs; drop function app_private.finance_test_interruption()",
    );
  }
  await advance(request.id, 2);
  expect(await status(request.id)).toBe("uncertain");
  await advance(request.id);
  expect(await status(request.id)).toBe("uncertain");
  expect(
    (
      await finance(
        maker,
        "refund_reserve",
        reservation(o, { mode: "amount", amount: 1000 }),
      )
    ).error?.message,
  ).toBe("finance_capacity");
  await action(checker, "refund_observe", {
    id: request.id,
    reason: "Odczyt utrwalonej dyspozycji testowej",
  });
  await advance(request.id);
  expect(await status(request.id)).toBe("completed");
  const fail = await action(
    maker,
    "refund_reserve",
    reservation(o, { mode: "amount", amount: 999 }),
  );
  await decision(fail.id, "failed");
  await advance(fail.id, 2);
  expect(await status(fail.id)).toBe("failed");
  const next = await action(
    maker,
    "refund_reserve",
    reservation(o, { mode: "amount", amount: 999 }),
  );
  expect(next.id).toBeTruthy();
  expect(grants(o.id)).toBe("1");
});

test("reklamacja, odpowiedź, odstąpienie, prywatny załącznik i trwałe dokumenty PDF", async ({
  page,
  browser,
}) => {
  test.setTimeout(80000);
  const o = await purchase([chart.product], customer);
  captures.docOrder = o.id;
  const complaint = {
    order: o.id,
    key: randomUUID(),
    kind: "complaint",
    body: "Materiał ćwiczeniowy wymaga wyjaśnienia po teście.",
  };
  const c = await action(customer, "claim_open", complaint);
  captures.claim = c.id;
  expect(await action(customer, "claim_open", complaint)).toMatchObject({
    id: c.id,
    duplicate: true,
  });
  expect((await read(other, "my_claim", { id: c.id })).data).toBeNull();
  await action(support, "claim_assign", { id: c.id, assignee: support.id });
  await action(support, "claim_draft", {
    id: c.id,
    body: "Wewnętrzny szkic odpowiedzi niewidoczny dla klienta.",
  });
  expect(
    JSON.stringify((await read(customer, "my_claim", { id: c.id })).data),
  ).not.toContain("Wewnętrzny szkic");
  await action(support, "claim_reply", {
    id: c.id,
    body: "Sprawdziliśmy scenariusz i przygotowaliśmy odpowiedź testową.",
  });
  const w = await action(support, "claim_open", {
    order: o.id,
    key: randomUUID(),
    kind: "withdrawal",
    body: "Oświadczenie przyjęte w lokalnym kanale testowym.",
    channel: "email",
  });
  captures.withdrawal = w.id;
  expect(
    (await read(customer, "my_claim", { id: w.id })).data.due_at,
  ).toBeNull();
  const documentRequest = await action(customer, "claim_open", {
    order: o.id,
    key: randomUUID(),
    kind: "document",
    body: "Proszę o testową wersję dokumentu zakupu.",
    documentKind: "payment",
    customerType: "consumer",
  });
  await action(checker, "seller_set", {
    label: "Profil syntetyczny Kursavio",
    reason: "Dane przeznaczone wyłącznie do lokalnych testów.",
  });
  const [receipt, contract] = await Promise.all([
    action(checker, "document_issue", {
      order: o.id,
      key: randomUUID(),
      kind: "payment",
      claim: documentRequest.id,
    }),
    action(checker, "document_issue", {
      order: o.id,
      key: randomUUID(),
      kind: "contract",
    }),
  ]);
  captures.receipt = receipt.id;
  const corrected = await action(checker, "document_issue", {
    order: o.id,
    key: randomUUID(),
    kind: "correction",
    original: receipt.id,
    reason: "Korekta opisu wystawionego dokumentu testowego.",
  });
  captures.correction = corrected.id;
  const extra = await Promise.all(
    ["order", "bill_sample", "invoice_sample"].map((kind) =>
      action(checker, "document_issue", {
        order: o.id,
        key: randomUUID(),
        kind,
        customerType: kind === "invoice_sample" ? "business" : "consumer",
      }),
    ),
  );
  const documents = [receipt, contract, corrected, ...extra];
  expect(new Set(documents.map((d) => d.id)).size).toBe(6);
  const visitor = await browser.newPage();
  await browserSession(visitor, other);
  expect(
    (
      await visitor.request.get("/panel/dokumenty/" + receipt.id + "/plik")
    ).status(),
  ).toBe(404);
  await browserSession(page, customer);
  let attachment: Buffer | undefined;
  for (const d of documents) {
    const pdf = await page.request.get("/panel/dokumenty/" + d.id + "/plik");
    expect(pdf.status()).toBe(200);
    const buffer = await pdf.body();
    expect(buffer.subarray(0, 5).toString()).toBe("%PDF-");
    await mkdir("/tmp/kursavio8c-pdfs", { recursive: true });
    await writeFile("/tmp/kursavio8c-pdfs/" + d.id + ".pdf", buffer);
    if (d.id === receipt.id) attachment = buffer;
  }
  await page.goto("/panel/reklamacje/" + c.id);
  await page.getByLabel("Załącznik PDF do 768 KiB").setInputFiles({
    name: "pismo.pdf",
    mimeType: "application/pdf",
    buffer: attachment!,
  });
  await page.getByRole("button", { name: "Dodaj prywatny załącznik" }).click();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Prywatny załącznik został zapisany" }),
  ).toBeVisible();
  const path = (await page
    .getByRole("link", { name: /Pobierz PDF ·/ })
    .getAttribute("href"))!;
  expect((await page.request.get(path)).status()).toBe(200);
  expect((await visitor.request.get(path)).status()).toBe(404);
  await visitor.close();
  sql(
    `update app_private.notification_outbox set next_at=now()-interval '2 days' where order_id='${o.id}' and kind in ('claim_received','claim_reply')`,
  );
  runWorker("http://127.0.0.1:1");
  expect(
    sql(
      `select count(*) from app_private.notification_outbox where order_id='${o.id}' and sent_at is null and attempts>0`,
    ),
  ).not.toBe("0");
  sql(
    `update app_private.notification_outbox set next_at=now()-interval '2 days' where order_id='${o.id}'`,
  );
  for (let i = 0; i < 4; i++) runWorker();
  expect(
    sql(
      `select count(*) from app_private.notification_outbox where order_id='${o.id}' and kind='claim_reply' and sent_at is not null`,
    ),
  ).toBe("1");
});

test("ewidencja, koszty, saldo, ponowny import i niezmienny limit roku", async () => {
  const o = await purchase([chart.product], other);
  const sale = await action(checker, "sale_register", {
    kind: "accrued",
    order: o.id,
    amount: chartPrice,
    date: "2026-10-01",
    evidence: "Dowód wpłaty testowej 8C",
  });
  await action(checker, "sale_register", {
    kind: "correction",
    original: sale.id,
    amount: -1000,
    date: "2026-10-02",
    evidence: "Korekta dowodu sprzedaży 8C",
  });
  await action(checker, "sale_register", {
    kind: "outside",
    amount: 1000,
    date: "2026-09-30",
    evidence: "Udokumentowane inne źródło 8C",
  });
  const cost = await action(maker, "expense_add", {
    kind: "hosting",
    amount: 1500,
    date: "2026-10-01",
    evidence: "Dowód kosztu 8C",
    body: "Wydatek na testowy hosting",
  });
  await action(checker, "expense_verify", { id: cost.id });
  const rows = [
    {
      kind: "payment",
      reference: o.external,
      amount: chartPrice + 1,
      date: "2026-10-01",
    },
    { kind: "fee", reference: o.external, amount: 99, date: "2026-10-01" },
    {
      kind: "payout",
      reference: "WYPLATA-" + run,
      amount: 3700,
      date: "2026-10-02",
    },
    {
      kind: "payment",
      reference: "BRAK-" + run,
      amount: 500,
      date: "2026-10-02",
    },
  ];
  const request = {
    rows,
    provider: "hotpay",
    account: config!.accountId,
    opening: 100,
  };
  const result = await action(maker, "settlement_preview", request);
  expect(result.rows?.map((r) => r.match)).toEqual([
    "amount",
    "matched",
    "matched",
    "missing",
  ]);
  expect(result.balance).toBe(801);
  const saved = await action(checker, "settlement_commit", request);
  captures.settlement = saved.id;
  expect(
    await action(checker, "settlement_commit", {
      ...request,
      rows: [...rows].reverse(),
    }),
  ).toMatchObject({ id: saved.id, duplicate: true });
  const monitor = await read(checker, "quarters");
  expect(monitor.error?.message ?? null).toBeNull();
  expect(
    monitor.data.find(
      (q: { year: number; quarter: number }) =>
        q.year === 2026 && q.quarter === 3,
    ).register,
  ).toBeGreaterThanOrEqual(1000);
  expect(
    monitor.data.find(
      (q: { year: number; quarter: number }) =>
        q.year === 2026 && q.quarter === 4,
    ).ceiling,
  ).toBe(1081350);
  expect(
    (
      await fetch(config!.base.origin + "/api/platnosci/hotpay/zwrot", {
        method: "POST",
      })
    ).status,
  ).toBe(404);
});

test("rzeczywiste zrzuty centrum finansowego i panelu klienta", async ({
  page,
  browser,
}) => {
  test.skip(
    process.env.KURSAVIO_CAPTURE_FINANCE !== "true",
    "Galeria jest włączana jawnie.",
  );
  test.setTimeout(120000);
  const directory = "docs/screenshots/stage-8c";
  await mkdir(directory, { recursive: true });
  await browserSession(page, checker);
  async function shot(view: Page, n: string, path: string, anchor?: string) {
    await view.goto(path);
    const heading = view.getByRole("heading", { level: 1 }).first();
    await expect(heading).toBeVisible();
    expect(await heading.textContent()).not.toMatch(
      /nie znaleziono|logowanie/i,
    );
    await view.evaluate(() => document.fonts.ready.then(() => undefined));
    if (anchor)
      await view
        .getByRole("heading", { name: anchor, exact: true })
        .scrollIntoViewIfNeeded();
    await view.screenshot({
      path: directory + "/" + n + ".png",
      animations: "disabled",
    });
  }
  const R = "/administracja/zwroty/",
    C = "/administracja/reklamacje/",
    F = "/administracja/finanse/",
    D = F + "dokumenty/";
  await page.setViewportSize({ width: 1440, height: 1000 });
  await shot(page, "01-pulpit", "/administracja/finanse");
  await shot(
    page,
    "02-wykres",
    F.slice(0, -1) + "?okres=week",
    "Wpłaty i zwroty w czasie",
  );
  await shot(page, "03-wplaty", F + "wplaty");
  await shot(page, "04-nadplaty", F + "wplaty?status=duplicate_payment");
  await shot(page, "05-lista-zwrotow", R.slice(0, -1));
  await shot(page, "06-pelny-zwrot", R + captures.full);
  await shot(
    page,
    "07-czesciowy-zwrot",
    R + captures.partial,
    "Historia zwrotu",
  );
  await shot(page, "08-zwrot-nadplaty", R + captures.excess);
  await shot(
    page,
    "09-uzgadnianie-zwrotu",
    R + captures.uncertain,
    "Historia zwrotu",
  );
  await shot(page, "10-reklamacje", C.slice(0, -1));
  await shot(page, "11-szczegoly-reklamacji", C + captures.claim);
  await shot(page, "12-odpowiedz", C + captures.claim, "Historia komunikacji");
  await shot(page, "13-odstapienie", C + captures.withdrawal);
  await shot(page, "14-dokumenty", D.slice(0, -1));
  await shot(page, "15-potwierdzenie", D + captures.receipt);
  await shot(page, "16-korekta", D + captures.correction);
  await shot(page, "17-ewidencja-sprzedazy", F + "ewidencja");
  await shot(page, "18-ewidencja-kosztow", F + "koszty");
  await shot(page, "19-import", F + "rozliczenia");
  await shot(page, "20-rozbieznosci", F + "rozliczenie/" + captures.settlement);
  await shot(page, "21-monitor-limitu", F + "limit");
  const permissions = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  const unverified = await operator("admin", "Operator bez MFA", false);
  await browserSession(permissions, unverified);
  await shot(permissions, "22-wymagane-mfa", R.slice(0, -1));
  await permissions.close();
  const client = await browser.newPage({
    viewport: { width: 390, height: 850 },
  });
  await browserSession(client, customer);
  await shot(client, "23-panel-klienta", "/panel/reklamacje");
  await shot(client, "24-historia-zwrotow", "/panel/zwroty");
  await shot(client, "25-moje-dokumenty", "/panel/dokumenty");
  await client.close();
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/administracja/finanse");
    await expect(
      page.getByRole("heading", { name: "Pulpit finansowy" }),
    ).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width + 2);
    if (width === 320)
      await shot(page, "26-pulpit-320", "/administracja/finanse");
  }
});
