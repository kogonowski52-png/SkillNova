import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { adminSql, browserSession, staff, verifyMfa } from "./admin-fixture";
import {
  api,
  confirmInBrowser,
  credentials,
  signUpInBrowser,
  verifiedApiUser,
} from "./supabase-fixture";
import {
  addInBrowser,
  addViaDatabase,
  attemptViaDatabase,
  bundle,
  chart,
  checkoutInBrowser,
  commerceTesting,
  eventFor,
  fixturePrice,
  mailMatches,
  orderViaDatabase,
  placeViaDatabase,
  privateFile,
  quote,
  runWorker,
  sendEvent,
  sheet,
  tick,
} from "./commerce-fixture";

test.skip(
  !commerceTesting,
  "Wymaga wydzielonego lokalnego PostgreSQL, Supabase, Mailpit i symulatora.",
);
test.describe.configure({ mode: "serial" });

test("rejestracja i potwierdzenie, koszyk gościa, zakup, Mailpit, kurs, prywatny plik i powtórzenie zdarzenia", async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(80000);
  let visit: string | undefined;
  if (process.env.KURSAVIO_ANALYTICS_MODE === "local") {
    await page.goto("/kursy");
    await page.getByRole("button", { name: "Dostosuj ustawienia" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("checkbox", { name: /Analityka/ }).check();
    await dialog.getByRole("button", { name: "Zapisz ustawienia" }).click();
    await expect
      .poll(async () => {
        visit = (await page.context().cookies()).find(
          (cookie) => cookie.name === "kursavio-analytics-visit",
        )?.value;
        return visit;
      })
      .toMatch(/^[a-f0-9-]{36}$/);
  }
  const locallyRecorded = (event: "sign_up" | "add_payment_info") =>
    adminSql(
      `select count(*) from app_private.analytics_local_events where visit_id='${visit}' and event='${event}'`,
    );
  await page.goto("/koszyk");
  await expect(
    page.getByRole("heading", { name: "Twój koszyk jest pusty" }),
  ).toBeVisible();
  await addInBrowser(page);
  await page.getByRole("link", { name: "W koszyku" }).click();
  await page.getByRole("button", { name: /Usuń: Porządek/ }).click();
  await expect(
    page.getByRole("heading", { name: "Twój koszyk jest pusty" }),
  ).toBeVisible();
  await addInBrowser(page);
  await page.reload();
  await expect(page.getByRole("link", { name: "W koszyku" })).toBeVisible();
  await page.goto("/zamowienie");
  await expect(page).toHaveURL(/logowanie\?dalej=%2Fzamowienie/);
  const identity = credentials("zakup-e2e");
  const after = Date.now();
  await signUpInBrowser(page, identity, "Kursant testowy");
  if (visit) expect(locallyRecorded("sign_up")).toBe("0");
  await confirmInBrowser(page, identity.email, "signup", after);
  await expect(page).toHaveURL(/\/panel$/);
  if (visit) expect(locallyRecorded("sign_up")).toBe("1");
  const purchaser = api();
  expect((await purchaser.auth.signInWithPassword(identity)).error).toBeNull();
  await page.goto("/zamowienie");
  await expect(
    page.locator("#dane-zamowienia input[name=marketing]"),
  ).not.toBeChecked();
  await page
    .getByRole("button", { name: /Zamawiam z obowiązkiem zapłaty/ })
    .click();
  await expect(page).toHaveURL(/\/zamowienie$/);
  await expect(
    page.locator("#dane-zamowienia input:invalid").first(),
  ).toBeFocused();
  const orderId = await checkoutInBrowser(page);
  if (visit) expect(locallyRecorded("add_payment_info")).toBe("0");
  await page.getByRole("button", { name: "Przejdź do symulatora" }).click();
  await expect(page).toHaveURL(/\/platnosc-testowa\//);
  await expect(
    page.getByRole("heading", { name: "Symulator płatności" }),
  ).toBeVisible();
  if (visit) expect(locallyRecorded("add_payment_info")).toBe("1");
  if (process.env.KURSAVIO_STAGE11_SCREENSHOTS === "11.1")
    await page.screenshot({
      path: "docs/screenshots/stage-11.1/platnosc-testowa.png",
      animations: "disabled",
    });
  expect((await page.request.get(privateFile)).status()).toBe(404);
  await page.getByText("Scenariusze techniczne").click();
  await page.getByRole("button", { name: "Powtórz powiadomienie" }).click();
  await expect(page).toHaveURL(new RegExp(`/panel/zamowienia/${orderId}$`));
  await tick();
  runWorker();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Możesz już rozpocząć naukę" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Rozpocznij naukę" }).click();
  await expect(page).toHaveURL(/\/nauka\/test-sprzedazy-arkusz/);
  const fetched = await page.request.get(privateFile);
  expect(fetched.ok()).toBeTruthy();
  expect(await fetched.text()).toContain("tydzien,zgloszenia");
  expect(
    await mailMatches(identity.email, "Przyjęliśmy zamówienie"),
  ).toHaveLength(1);
  expect(
    await mailMatches(identity.email, "Potwierdziliśmy płatność testową"),
  ).toHaveLength(1);
  expect(
    await mailMatches(identity.email, "Możesz już rozpocząć naukę"),
  ).toHaveLength(1);
  const receipt = await page.request.get(
    `/panel/zamowienia/${orderId}/potwierdzenie`,
  );
  expect(await receipt.text()).toContain("dokument nieksięgowy");
  const order = await orderViaDatabase(purchaser, orderId);
  expect(order.attempts).toHaveLength(1);
  expect(
    order.documents.find((document) => document.kind === "marketing")?.accepted,
  ).toBe(false);
  expect(
    adminSql(
      `select count(*) from app_private.payment_events where order_id='${orderId}'`,
    ),
  ).toBe("1");
  const stranger = await staff("student");
  const other = await browser.newPage({ baseURL });
  await browserSession(other, stranger);
  const privateRoute = `/panel/zamowienia/${orderId}`;
  expect(
    (await other.request.get(`${privateRoute}/potwierdzenie`)).status(),
  ).toBe(404);
  expect((await other.request.get(privateFile)).status()).toBe(404);
  expect(
    (
      await stranger.client.rpc("commerce_customer", {
        section: "order",
        target: orderId,
      })
    ).data,
  ).toBeNull();
  await other.close();
});

test("zmiana wyświetlonej ceny i dokumentu wymaga nowej akceptacji, a koszyk konta jest wspólny dla urządzeń", async ({
  browser,
  page,
  baseURL,
}) => {
  const buyer = await staff("student");
  await browserSession(page, buyer);
  const home = await browser.newPage({ baseURL });
  await browserSession(home, buyer);
  await addInBrowser(page);
  await home.goto("/koszyk");
  await expect(
    home.getByRole("heading", { name: /Porządek w arkuszu/ }),
  ).toBeVisible();
  await page.goto("/zamowienie");
  await expect(
    page.getByRole("heading", { name: "Dane kupującego" }),
  ).toBeVisible();
  const before = (await quote(buyer.client)).quote;
  fixturePrice(sheet.product, 3179);
  try {
    for (const consent of await page
      .locator("#dane-zamowienia input[required]")
      .all())
      await consent.check();
    await page.getByRole("button", { name: /Zamawiam z obowiązkiem/ }).click();
    await expect(
      page.getByRole("alert").filter({ hasText: /warunki się zmieniły/ }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /31,79/ })).toBeVisible();
    await expect(
      page.locator("#dane-zamowienia input[required]").first(),
    ).not.toBeChecked();
    expect((await placeViaDatabase(buyer.client, before)).error).toBe(
      "changed",
    );
    const newer = (await quote(buyer.client)).quote;
    adminSql(
      "update app_private.commerce_documents set active=false where kind='terms' and version='8A-test-1'; insert into app_private.commerce_documents values('terms','8A-test-qa','Warunki próby','Warunki do testu zmiany wersji.','test',true,null) on conflict(environment,kind,version) do update set active=true;",
    );
    try {
      expect((await placeViaDatabase(buyer.client, newer)).error).toBe(
        "changed",
      );
    } finally {
      adminSql(
        "update app_private.commerce_documents set active=false where kind='terms' and version='8A-test-qa'; update app_private.commerce_documents set active=true where kind='terms' and version='8A-test-1';",
      );
    }
  } finally {
    fixturePrice(sheet.product, 2999);
    await home.close();
  }
});

test("dwa równoczesne checkouty, podwójna wpłata oraz późne niepowodzenie mają spójny wynik", async ({
  baseURL,
}) => {
  const buyer = await staff("student");
  await addViaDatabase(buyer.client, sheet.product);
  const fingerprint = (await quote(buyer.client)).quote;
  const key = randomUUID();
  const create = await Promise.all(
    Array.from({ length: 4 }, () =>
      placeViaDatabase(buyer.client, fingerprint, key),
    ),
  );
  const id = create[0].id!;
  expect(id).toBeTruthy();
  expect(new Set(create.map((entry) => entry.id)).size).toBe(1);
  expect(create.filter((entry) => entry.duplicate)).toHaveLength(3);
  expect(
    (await placeViaDatabase(buyer.client, fingerprint, key, true)).error,
  ).toBe("idempotency");
  const partialKey = randomUUID();
  const [first, repeated] = await Promise.all([
    attemptViaDatabase(buyer.client, id, partialKey),
    attemptViaDatabase(buyer.client, id, partialKey),
  ]);
  expect(first).toEqual(repeated);
  const second = await attemptViaDatabase(buyer.client, id);
  const third = await attemptViaDatabase(buyer.client, id);
  const event = eventFor(id, first);
  const callbacks = await Promise.all([
    ...Array.from({ length: 12 }, () => sendEvent(baseURL!, event)),
    sendEvent(baseURL!, eventFor(id, second)),
  ]);
  expect(callbacks.every((callback) => callback.status === 200)).toBe(true);
  expect(
    callbacks.filter((callback) => callback.result === "duplicate"),
  ).toHaveLength(11);
  expect(
    callbacks.filter((callback) => callback.result === "duplicate_payment"),
  ).toHaveLength(1);
  expect(
    await sendEvent(baseURL!, { ...event, amount: event.amount + 1 }),
  ).toEqual({ status: 409, result: "conflict" });
  expect(
    (await sendEvent(baseURL!, eventFor(id, third, { type: "failed" }))).status,
  ).toBe(200);
  await Promise.all([tick(), tick(), tick()]);
  const order = await orderViaDatabase(buyer.client, id);
  expect([order.status, order.fulfillment, order.review]).toEqual([
    "paid",
    "fulfilled",
    "duplicate_payment",
  ]);
  expect(
    adminSql(
      `select count(*) from public.course_entitlements where source_reference='commerce:test:${id}'`,
    ),
  ).toBe("1");
  expect(
    adminSql(
      `select count(*) from app_private.notification_outbox where order_id='${id}' and kind in ('paid','access')`,
    ),
  ).toBe("2");
  expect((await addViaDatabase(buyer.client, sheet.product)).error).toBe(
    "owned",
  );
});

test("API odrzuca cudzy zakup, wyłączony produkt, szkic, fałszywy podpis, kwotę, walutę i wymuszenie paid", async ({
  page,
  baseURL,
}) => {
  const [buyer, stranger] = await Promise.all([
    staff("student"),
    staff("student"),
  ]);
  expect(
    (await addViaDatabase(buyer.client, "test-commerce-szkic")).error,
  ).toBe("unavailable");
  expect(
    (await addViaDatabase(buyer.client, "test-commerce-wylaczony")).error,
  ).toBe("unavailable");
  await addViaDatabase(buyer.client, sheet.product);
  const id = (
    await placeViaDatabase(buyer.client, (await quote(buyer.client)).quote)
  ).id!;
  const attempt = await attemptViaDatabase(buyer.client, id);
  expect(
    (
      await stranger.client.rpc("commerce_payment", {
        operation: "start",
        target: id,
        request_key: randomUUID(),
        selected_method: "blik",
      })
    ).data,
  ).toBeNull();
  expect(
    (
      await stranger.client
        .schema("app_private")
        .from("orders")
        .update({ status: "paid" })
        .eq("id", id)
    ).error,
  ).toBeTruthy();
  expect(
    (
      await stranger.client.rpc("commerce_machine", {
        operation: "event",
        raw: "{}",
        issued: 0,
        signature: "0".repeat(64),
      })
    ).error,
  ).toBeTruthy();
  expect(
    (
      await api().rpc("commerce_machine", {
        operation: "event",
        raw: "{}",
        issued: Math.floor(Date.now() / 1000),
        signature: "0".repeat(64),
      })
    ).error,
  ).toBeTruthy();
  expect(
    (
      await page.request.post("/api/koszyk", {
        headers: { origin: "https://example.test" },
        data: { operation: "add", productId: sheet.product },
      })
    ).status(),
  ).toBe(403);
  expect(
    (await sendEvent(baseURL!, eventFor(id, attempt), { key: "6".repeat(64) }))
      .status,
  ).toBe(401);
  expect(
    (
      await sendEvent(baseURL!, eventFor(id, attempt), {
        now: Math.floor(Date.now() / 1000) - 500,
      })
    ).status,
  ).toBe(401);
  expect(
    await sendEvent(baseURL!, eventFor(id, attempt, { amount: 1 })),
  ).toEqual({ status: 422, result: "mismatch" });
  expect(
    await sendEvent(baseURL!, eventFor(id, attempt, { currency: "EUR" })),
  ).toEqual({ status: 422, result: "mismatch" });
  expect(
    await sendEvent(
      baseURL!,
      eventFor(id, attempt, { sessionId: randomUUID() }),
    ),
  ).toEqual({ status: 422, result: "invalid" });
  expect((await orderViaDatabase(buyer.client, id)).status).toBe("pending");
  expect(
    (
      await buyer.client
        .from("course_entitlements")
        .select("course_id")
        .eq("course_id", sheet.course)
    ).data,
  ).toEqual([]);
});

test("pakiet zachowuje skład, pokazuje wcześniejsze uprawnienia oraz ignoruje zmianę oferty po utworzeniu", async ({
  baseURL,
}) => {
  const buyer = await verifiedApiUser("Zakup pakietu");
  adminSql(
    `select app_private.grant_course_access('${buyer.id}','${sheet.course}','admin','qa-time',now()+interval '3 days');`,
  );
  await addViaDatabase(buyer.client, sheet.product);
  await addViaDatabase(buyer.client, bundle.product);
  let cart = await quote(buyer.client);
  expect(cart.overlap).toBe(true);
  expect((await placeViaDatabase(buyer.client, cart.quote)).error).toBe(
    "unavailable",
  );
  await buyer.client.rpc("commerce_cart", {
    operation: "remove",
    payload: { productId: sheet.product },
  });
  cart = await quote(buyer.client);
  const packageLine = cart.items[0];
  expect(
    packageLine.available && packageLine.courses[0].access?.[0].source,
  ).toBe("admin");
  const id = (await placeViaDatabase(buyer.client, cart.quote)).id!;
  const attempt = await attemptViaDatabase(buyer.client, id);
  adminSql(
    `delete from public.offer_courses where offer_slug='${bundle.slug}' and course_id='${chart.course}'; update public.courses set archived_at=now() where id='${chart.course}';`,
  );
  try {
    expect((await sendEvent(baseURL!, eventFor(id, attempt))).result).toBe(
      "applied",
    );
    await tick();
    const order = await orderViaDatabase(buyer.client, id);
    expect(order.fulfillment).toBe("fulfilled");
    expect(order.items[0].courses.map((course) => course.id)).toEqual([
      sheet.course,
      chart.course,
    ]);
    const access = (
      await buyer.client
        .from("course_entitlements")
        .select("course_id,source,expires_at")
    ).data;
    expect(
      access?.filter(
        (grant) => grant.source === "purchase" && !!grant.expires_at,
      ),
    ).toHaveLength(2);
    expect(access?.filter((grant) => grant.source === "admin")).toHaveLength(1);
  } finally {
    adminSql(
      `update public.courses set archived_at=null where id='${chart.course}'; insert into public.offer_courses values('pakiety','${bundle.slug}','${chart.course}',1);`,
    );
  }
});

test("spóźniona wpłata po wygaśnięciu pozostaje w historii bez automatycznego dostępu", async ({
  baseURL,
}) => {
  const buyer = await staff("student");
  await addViaDatabase(buyer.client, chart.product);
  const id = (
    await placeViaDatabase(buyer.client, (await quote(buyer.client)).quote)
  ).id!;
  const attempt = await attemptViaDatabase(buyer.client, id);
  adminSql(
    `update app_private.orders set created_at=now()-interval '31 minutes',expires_at=now()-interval '1 minute' where id='${id}'`,
  );
  await tick();
  expect((await orderViaDatabase(buyer.client, id)).status).toBe("expired");
  expect((await sendEvent(baseURL!, eventFor(id, attempt))).result).toBe(
    "late_payment",
  );
  await tick();
  const o = await orderViaDatabase(buyer.client, id);
  expect([o.status, o.fulfillment, o.review]).toEqual([
    "paid",
    "needs_review",
    "late_payment",
  ]);
  expect(
    adminSql(
      `select count(*) from public.course_entitlements where source_reference='commerce:test:${id}'`,
    ),
  ).toBe("0");
});

test("awaria realizacji, opóźnienie, zmiana wersji i odzyskanie przez worker z sesją MFA", async ({
  baseURL,
  page,
}) => {
  test.setTimeout(80000);
  const [buyer, operator] = await Promise.all([
    staff("student"),
    staff("admin"),
  ]);
  await addViaDatabase(buyer.client, chart.product);
  const old = await quote(buyer.client);
  adminSql(`insert into public.course_versions(course_id,version,title,level,catalog_fields,lms_enabled)
    select course_id,'1.1.0',title,level,catalog_fields,true from public.course_versions where course_id='${chart.course}' and version='1.0.0' on conflict do nothing;
    update public.courses set current_version='1.1.0' where id='${chart.course}';`);
  try {
    expect((await placeViaDatabase(buyer.client, old.quote)).error).toBe(
      "changed",
    );
  } finally {
    adminSql(
      `update public.courses set current_version='1.0.0' where id='${chart.course}'`,
    );
  }
  const id = (
    await placeViaDatabase(buyer.client, (await quote(buyer.client)).quote)
  ).id!;
  await browserSession(page, buyer);
  await page.goto(`/panel/zamowienia/${id}`);
  await page.getByRole("button", { name: "Przejdź do symulatora" }).click();
  await page.getByText("Scenariusze techniczne").click();
  await page.getByRole("button", { name: "Opóźnij potwierdzenie" }).click();
  await expect(page.getByText(/Symulator zaplanował/)).toBeVisible();
  adminSql(
    `update app_private.payment_attempts set simulated_at=now()-interval '1 second' where order_id='${id}'; update public.courses set status='draft' where id='${chart.course}';`,
  );
  try {
    runWorker();
    const o = await orderViaDatabase(buyer.client, id);
    expect([o.status, o.fulfillment, o.review]).toEqual([
      "paid",
      "needs_review",
      "fulfillment_error",
    ]);
    expect(
      adminSql(
        `select count(*) from public.course_entitlements where source_reference='commerce:test:${id}'`,
      ),
    ).toBe("0");
  } finally {
    adminSql(
      `update public.courses set status='published' where id='${chart.course}'`,
    );
  }
  expect(
    (
      await operator.client.rpc("commerce_admin", {
        section: "retry",
        target: id,
      })
    ).error,
  ).toBeTruthy();
  await verifyMfa(operator);
  expect(
    (
      await operator.client.rpc("commerce_admin", {
        section: "retry",
        target: id,
      })
    ).data,
  ).toEqual({ id });
  runWorker();
  expect((await orderViaDatabase(buyer.client, id)).fulfillment).toBe(
    "fulfilled",
  );
  expect(
    adminSql(
      `select count(*) from public.admin_audit where action='commerce_fulfillment_retry' and detail->>'object'='${id}'`,
    ),
  ).toBe("1");
  expect(baseURL).toBeTruthy();
});

test("odmowa, anulowanie, ponowienie oraz awaria i ponowne dostarczenie poczty", async ({
  page,
}) => {
  test.setTimeout(80000);
  for (let batch = 0; batch < 6; batch++) runWorker();
  const buyer = await staff("student");
  await browserSession(page, buyer);
  await addInBrowser(page, chart.slug);
  await page.goto("/zamowienie");
  const id = await checkoutInBrowser(page);
  await page.getByRole("button", { name: "Przejdź do symulatora" }).click();
  await page.getByRole("button", { name: "Zasymuluj odmowę" }).click();
  await expect(
    page.getByRole("heading", { name: "Płatność testowa się nie powiodła" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Ponów płatność testową" }).click();
  await page.getByRole("button", { name: "Anuluj próbę" }).click();
  await expect(
    page.getByRole("heading", { name: "Próba płatności została anulowana" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Ponów płatność testową" }).click();
  await page
    .getByRole("button", { name: "Potwierdź płatność testową" })
    .click();
  await expect(page).toHaveURL(new RegExp(`/panel/zamowienia/${id}$`));
  runWorker("http://127.0.0.1:39761");
  const pending = adminSql(
    `select count(*) from app_private.notification_outbox where order_id='${id}' and sent_at is null and attempts>0`,
  );
  expect(Number(pending)).toBeGreaterThan(0);
  adminSql(
    `update app_private.notification_outbox set next_at=now() where order_id='${id}' and sent_at is null`,
  );
  runWorker();
  // Replay the case where Mailpit accepted a message before the worker lost its acknowledgment.
  adminSql(
    `update app_private.notification_outbox set sent_at=null,next_at=now() where order_id='${id}' and kind='access'`,
  );
  runWorker();
  expect(
    await mailMatches(buyer.email, "Możesz już rozpocząć naukę"),
  ).toHaveLength(1);
  expect(
    await mailMatches(buyer.email, "Próba płatności testowej nie powiodła się"),
  ).toHaveLength(1);
  expect(
    (await orderViaDatabase(buyer.client, id)).attempts.map((a) => a.status),
  ).toEqual(["paid", "cancelled", "failed"]);
});

test("role i eksport CSV, brak danych kupującego u obsługi oraz wyłączona sprzedaż produkcyjna", async ({
  page,
  baseURL,
}) => {
  const [editor, support, operator] = await Promise.all([
    staff("editor"),
    staff("support"),
    staff("admin"),
  ]);
  expect(
    (await editor.client.rpc("commerce_admin", { section: "orders" })).error,
  ).toBeTruthy();
  expect(
    (await support.client.rpc("commerce_admin", { section: "report" })).error,
  ).toBeTruthy();
  const supportList = await support.client.rpc("commerce_admin", {
    section: "orders",
  });
  expect(supportList.error?.message ?? null).toBeNull();
  const first = supportList.data.rows[0];
  expect(first).toBeTruthy();
  const detail = await support.client.rpc("commerce_admin", {
    section: "detail",
    target: first.id,
  });
  expect(detail.data.email).toBeUndefined();
  expect(detail.data.events).toBeNull();
  expect(
    (await support.client.rpc("commerce_admin", { section: "export" })).error,
  ).toBeTruthy();
  await browserSession(page, operator);
  await page.goto("/administracja/sprzedaz");
  await expect(page.getByRole("heading", { name: "Sprzedaż" })).toBeVisible();
  await expect(
    page.getByText("Potwierdzone wpłaty", { exact: true }),
  ).toBeVisible();
  await page.goto("/administracja/zamowienia");
  expect(
    (
      await page.request.post("/administracja/zamowienia/eksport", {
        headers: { origin: baseURL! },
      })
    ).status(),
  ).toBe(403);
  await verifyMfa(operator);
  await page.context().clearCookies();
  await browserSession(page, operator);
  const csv = await page.request.post("/administracja/zamowienia/eksport", {
    headers: { origin: baseURL! },
  });
  expect(csv.ok()).toBe(true);
  expect(await csv.text()).toContain("Kwota w groszach");
  const disabled = process.env.KURSAVIO_TEST_DISABLED_URL;
  if (!disabled)
    throw new Error(
      "Uruchom testowy runtime z produkcyjnym trybem wyłączonej sprzedaży.",
    );
  expect(
    (
      await fetch(new URL("/api/platnosci/testowe", disabled), {
        method: "POST",
        body: "{}",
      })
    ).status,
  ).toBe(404);
  expect(
    (await fetch(new URL("/platnosc-testowa/" + randomUUID(), disabled)))
      .status,
  ).toBe(404);
  expect(
    await (await fetch(new URL("/zamowienie", disabled))).text(),
  ).toContain("Zamówienia są teraz niedostępne");
});
