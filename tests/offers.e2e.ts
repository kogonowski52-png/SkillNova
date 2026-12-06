import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { adminSql, browserSession, staff, verifyMfa } from "./admin-fixture";
import { api, verifiedApiUser } from "./supabase-fixture";
import {
  addViaDatabase,
  attemptViaDatabase,
  bundle,
  chart,
  commerceTesting,
  eventFor,
  mailMatches,
  orderViaDatabase,
  placeViaDatabase,
  quote,
  runWorker,
  sendEvent,
  sheet,
  tick,
} from "./commerce-fixture";
import { attemptDoc, startAttempt } from "./assessment-fixture";
import { certificateSchema } from "../src/domain/assessment";
import { machine } from "../src/lib/commerce/machine";

const enabled =
  commerceTesting &&
  process.env.KURSAVIO_TEST_OFFERS === "true" &&
  process.env.KURSAVIO_SUPABASE_URL === "http://127.0.0.1:54321";
test.skip(!enabled, "Wymagana odseparowana baza i symulator Kursavio.");
test.describe.configure({ mode: "default", timeout: 120000 });
const premium30 = "test-commerce-premium-30";
const premium365 = "test-commerce-premium-365";
const pathProduct = "test-commerce-sciezka";
const chartFile = "/materialy/6b9f4ad8-f232-42fc-8ad5-3104712cd702";
const base = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3162";
const shots = process.env.KURSAVIO_STAGE9_SCREENSHOTS;
const directory =
  shots === "11.1" ? "docs/screenshots/stage-11.1" : "docs/screenshots/stage-9";
type Buyer = Awaited<ReturnType<typeof verifiedApiUser>>;
const id = (value: unknown) => {
  expect(value).toMatch(/^[a-f0-9-]{36}$/);
  return value as string;
};
async function capture(page: Page, name: string, fullPage = false) {
  if (!shots) return;
  await mkdir(directory, { recursive: true });
  await page.screenshot({
    path: `${directory}/${name}.png`,
    fullPage,
    animations: "disabled",
    caret: "hide",
  });
}
async function place(buyer: Buyer, product: string) {
  await addViaDatabase(buyer.client, product);
  const cart = await quote(buyer.client);
  expect(cart.ready).toBe(true);
  return id((await placeViaDatabase(buyer.client, cart.quote)).id);
}
async function pay(buyer: Buyer, order: string, expected = "fulfilled") {
  const request = await attemptViaDatabase(buyer.client, order);
  expect(request.id).toBeTruthy();
  const event = eventFor(order, request);
  expect(await sendEvent(base, event)).toEqual({
    status: 200,
    result: "applied",
  });
  await tick();
  await expect
    .poll(async () => (await orderViaDatabase(buyer.client, order)).fulfillment)
    .toBe(expected);
  return event;
}
async function buy(buyer: Buyer, product: string) {
  const order = await place(buyer, product);
  const event = await pay(buyer, order);
  return { order, event };
}
const items = (order: string) =>
  adminSql(
    `select id from app_private.order_items where order_id='${id(order)}'`,
  );
const complete = (buyer: Buyer, course: string) =>
  buyer.client.rpc("lms_progress", {
    target: course,
    edition: "1.0.0",
    section: 1,
    item: 1,
    event: "complete",
  });
function moveToPast(order: string) {
  const key = id(order);
  adminSql(`begin;
    with shifted as (update app_private.premium_periods set starts_at=now()-make_interval(hours=>days*24+1),
      ends_at=now()-interval '1 hour' where order_id='${key}' returning *)
    update public.course_entitlements g set granted_at=p.starts_at,starts_at=p.starts_at,expires_at=p.ends_at
      from shifted p where g.user_id=p.user_id and g.source_reference='commerce:premium:'||p.item_id;
    update app_private.notification_outbox set next_at=now() where order_id='${key}' and kind='premium_expired';
    commit;`);
}
async function admins() {
  const [maker, checker] = await Promise.all([
    staff("admin", "Operator QA"),
    staff("superadmin", "Recenzent QA"),
  ]);
  await Promise.all([verifyMfa(maker), verifyMfa(checker)]);
  return { maker, checker };
}

test("30 i 365 dni, kolejka odnowień, duplikat, Storage i kurs kupiony osobno", async ({
  page,
}) => {
  const buyer = await verifiedApiUser("Uczestnik QA");
  await buy(buyer, sheet.product);
  await browserSession(page, buyer);
  const pending = await place(buyer, premium30);
  expect((await page.request.get(chartFile)).status()).toBe(404);
  const first = await pay(buyer, pending);
  expect(await sendEvent(base, first)).toEqual({
    status: 200,
    result: "duplicate",
  });
  const original = (await orderViaDatabase(buyer.client, pending)).items[0]
    .period!;
  expect(Date.parse(original.endsAt) - Date.parse(original.startsAt)).toBe(
    30 * 86400000,
  );
  expect((await page.request.get(chartFile)).status()).toBe(200);
  expect((await complete(buyer, chart.course)).data).toBe(true);
  await page.goto("/panel/premium");
  await expect(page.getByText("Aktywny", { exact: true })).toBeVisible();
  await capture(page, "premium-aktywne");
  await addViaDatabase(buyer.client, premium365);
  const renewal = await quote(buyer.client);
  expect(renewal.items[0].available && renewal.items[0].plannedStart).toBe(
    original.endsAt,
  );
  await page.goto("/zamowienie");
  await expect(page.getByText(/Przewidywany start/)).toBeVisible();
  await capture(page, "premium-przedluzenie");
  const second = id((await placeViaDatabase(buyer.client, renewal.quote)).id);
  const third = await place(buyer, premium30);
  const queued = await Promise.all(
    [second, third].map(async (order) =>
      eventFor(order, await attemptViaDatabase(buyer.client, order)),
    ),
  );
  const applied = await Promise.all(
    queued.map((event) => sendEvent(base, event)),
  );
  expect(applied.map((row) => row.result)).toEqual(["applied", "applied"]);
  await Promise.all([tick(), tick()]);
  const earlier = await orderViaDatabase(buyer.client, second),
    later = await orderViaDatabase(buyer.client, third);
  const r1 = earlier.items[0].period!,
    r2 = later.items[0].period!;
  expect(Date.parse(r1.endsAt) - Date.parse(r1.startsAt)).toBe(365 * 86400000);
  expect([r1.startsAt, r2.startsAt]).toContain(original.endsAt);
  expect(Math.max(Date.parse(r1.startsAt), Date.parse(r2.startsAt))).toBe(
    Math.min(Date.parse(r1.endsAt), Date.parse(r2.endsAt)),
  );
  const writes = await buyer.client
    .from("course_entitlements")
    .update({ expires_at: "2099-01-01" })
    .eq("user_id", buyer.id);
  expect(writes.error?.code).toBe("42501");
  moveToPast(pending);
  expect((await page.request.get(chartFile)).status()).toBe(404);
  expect(
    (
      await page.request.get("/materialy/6b9f4ad8-f232-42fc-8ad5-3104712cd701")
    ).status(),
  ).toBe(200);
  await page.goto("/panel/premium");
  await expect(page.getByText("Dostęp wygasł", { exact: true })).toBeVisible();
  await expect(
    page.getByText("Oczekuje na rozpoczęcie", { exact: true }),
  ).toHaveCount(2);
  await capture(page, "premium-wygasle");
  await page.goto("/panel/kursy?stan=wszystkie");
  await expect(
    page.getByRole("heading", { name: /Porządek w arkuszu/ }),
  ).toBeVisible();
  await capture(page, "kurs-zachowany");
  expect(
    adminSql(
      `select count(*) from public.learning_progress where user_id='${id(buyer.id)}' and course_id='${chart.course}' and completed_at is not null`,
    ),
  ).toBe("1");
});

async function refund(
  maker: Buyer,
  checker: Buyer,
  payment: Awaited<ReturnType<typeof buy>>,
  scope: { mode: "order" | "amount"; amount?: number; revoke?: boolean },
) {
  const { data, error } = await maker.client.rpc("commerce_finance_action", {
    operation: "refund_reserve",
    payload: {
      order: payment.order,
      payment: payment.event.eventId,
      provider: "simulator",
      key: randomUUID(),
      reason: "Weryfikacja syntetycznej dyspozycji",
      ...scope,
    },
  });
  expect(error?.message ?? null).toBeNull();
  const refundId = id(data.id);
  const approval = await checker.client.rpc("commerce_finance_action", {
    operation: "refund_approve",
    payload: {
      id: refundId,
      scenario: "success",
      reason: "Zatwierdzono poprawną dyspozycję testową",
    },
  });
  expect(approval.error?.message ?? null).toBeNull();
  for (let count = 0; count < 4; count++) {
    adminSql(
      `update app_private.refund_jobs set next_at=now() where refund_id='${refundId}' and stage in ('dispatch','confirm','observe')`,
    );
    await machine("finance_tick", {});
  }
  expect(
    adminSql(
      `select status from app_private.payment_refunds where id='${refundId}'`,
    ),
  ).toBe("completed");
}
test("odnowienie po wygaśnięciu i zwrot okresu, części kwoty oraz oczekującej umowy", async ({
  page,
}) => {
  const { maker, checker } = await admins();
  const buyer = await verifiedApiUser("Kursant QA");
  const original = await buy(buyer, premium30);
  moveToPast(original.order);
  const restarted = await buy(buyer, premium365);
  const first = (await orderViaDatabase(buyer.client, restarted.order)).items[0]
    .period!;
  expect(Date.parse(first.startsAt)).toBeGreaterThan(Date.now() - 60000);
  const next = await buy(buyer, premium30);
  const future = (await orderViaDatabase(buyer.client, next.order)).items[0]
    .period!;
  expect(future.startsAt).toBe(first.endsAt);
  await refund(maker, checker, restarted, { mode: "amount", amount: 1500 });
  expect(
    (await orderViaDatabase(buyer.client, restarted.order)).items[0].period
      ?.revokedAt,
  ).toBeNull();
  await refund(maker, checker, original, { mode: "order", revoke: true });
  expect(
    (await orderViaDatabase(buyer.client, next.order)).items[0].period,
  ).toEqual(future);
  await refund(maker, checker, next, { mode: "order", revoke: true });
  expect(
    (await orderViaDatabase(buyer.client, next.order)).items[0].period
      ?.revokedAt,
  ).not.toBeNull();
  await browserSession(page, buyer);
  expect((await page.request.get(chartFile)).status()).toBe(200);
  await page.goto("/panel/premium");
  await expect(
    page.getByText("Dostęp zakończony po zwrocie", { exact: true }),
  ).toHaveCount(2);
  await capture(page, "premium-zwrot-okresu");
  await page.context().clearCookies();
  await browserSession(page, checker);
  await page.goto("/administracja/premium/dostepy");
  await expect(
    page.getByRole("heading", { name: "Okresy Premium" }),
  ).toBeVisible();
  await capture(page, "administracja-okresy");
  await page.goto("/administracja/premium/raporty");
  await expect(
    page.getByRole("heading", { name: "Sprzedaż według rodzaju produktu" }),
  ).toBeVisible();
  await expect(page.locator("meter")).toHaveCount(5);
  await capture(page, "raporty-sprzedazy");
  expect(
    (
      await page.request.post("/administracja/premium/raporty/eksport", {
        headers: { origin: base },
      })
    ).status(),
  ).toBe(200);
});

test("migawki pakietu i biblioteki, gotowość, zmiana ceny, wznowienie realizacji", async ({
  page,
}) => {
  const buyer = await verifiedApiUser("Kursant QA");
  const buyer2 = await verifiedApiUser("Drugi kursant QA");
  const order = await place(buyer, bundle.product);
  expect(
    (await orderViaDatabase(buyer.client, order)).items[0].snapshot?.edition,
  ).toBe(1);
  const packVersion = id(
    adminSql(
      "select id from app_private.offer_versions where product_id='test-commerce-pakiet' and status='approved'",
    ),
  );
  try {
    adminSql(
      `update app_private.offer_version_courses set course_id='SN-89004' where edition_id='${packVersion}' and course_id='${chart.course}'`,
    );
    expect(
      (
        await buyer2.client.rpc("commerce_catalog", {
          course_slug: bundle.slug,
        })
      ).data,
    ).toBeNull();
    adminSql(
      `update public.course_versions set lms_enabled=false where course_id='${chart.course}' and version='1.0.0'`,
    );
    await pay(buyer, order, "needs_review");
    expect(
      adminSql(
        `select count(*) from public.course_entitlements where source_reference='commerce:test:${id(order)}'`,
      ),
    ).toBe("0");
    adminSql(
      `update public.course_versions set lms_enabled=true where course_id='${chart.course}' and version='1.0.0'; update app_private.orders set fulfillment='pending' where id='${id(order)}' and review_reason='fulfillment_error'`,
    );
    await tick();
    const restored = await orderViaDatabase(buyer.client, order);
    expect(restored.fulfillment).toBe("fulfilled");
    expect(restored.items[0].courses.map((c) => c.id)).toEqual([
      sheet.course,
      chart.course,
    ]);
  } finally {
    adminSql(`update public.course_versions set lms_enabled=true where course_id='${chart.course}' and version='1.0.0';
      update app_private.offer_version_courses set course_id='${chart.course}' where edition_id='${packVersion}' and course_id='SN-89004'`);
  }
  const plan = await place(buyer2, premium30);
  const edition = id(
    adminSql(
      "select id from app_private.offer_versions where product_id='test-commerce-premium-30' and status='approved'",
    ),
  );
  try {
    adminSql(
      `update app_private.offer_version_courses set course_id='${sheet.course}' where edition_id='${edition}' and course_id='${chart.course}'`,
    );
    await pay(buyer2, plan);
    expect(
      (await orderViaDatabase(buyer2.client, plan)).items[0].courses.map(
        (c) => c.id,
      ),
    ).toEqual([chart.course]);
    await addViaDatabase(buyer2.client, sheet.product);
    const stale = await quote(buyer2.client);
    try {
      adminSql(
        "update public.prices set amount_grosze=3101 where product_id='test-commerce-arkusz' and ends_at is null",
      );
      expect(await placeViaDatabase(buyer2.client, stale.quote)).toEqual({
        error: "changed",
      });
    } finally {
      adminSql(
        "update public.prices set amount_grosze=2999 where product_id='test-commerce-arkusz' and ends_at is null",
      );
    }
  } finally {
    adminSql(
      `update app_private.offer_version_courses set course_id='${chart.course}' where edition_id='${edition}' and course_id='${sheet.course}'`,
    );
  }
  await browserSession(page, buyer);
  await page.goto("/panel/pakiety");
  await expect(
    page.getByRole("heading", { name: /Dane i wykresy/ }),
  ).toBeVisible();
  await capture(page, "panel-moje-pakiety");
});

test("certyfikat ścieżki z wymaganym egzaminem, prywatny PDF, QR i korekta po wygaśnięciu Premium", async ({
  page,
}) => {
  const buyer = await verifiedApiUser("Uczestnik QA");
  const other = await verifiedApiUser("Drugi uczestnik QA");
  const { checker } = await admins();
  const order = await place(buyer, pathProduct);
  const target = id(items(order));
  expect((await buyer.client.rpc("path_finish", { target })).error?.code).toBe(
    "42501",
  );
  await pay(buyer, order);
  const plan = await buy(buyer, premium30);
  expect((await other.client.rpc("path_finish", { target })).error?.code).toBe(
    "42501",
  );
  expect((await buyer.client.rpc("path_finish", { target })).data).toEqual({
    error: "requirements",
  });
  await browserSession(page, buyer);
  await page.goto(`/panel/sciezki/${target}`);
  await expect(page.getByLabel(/Kursy ukończone/)).toHaveAttribute(
    "value",
    "0",
  );
  await capture(page, "sciezka-postep");
  for (const course of [sheet.course, chart.course])
    expect((await complete(buyer, course)).data).toBe(true);
  expect((await buyer.client.rpc("path_finish", { target })).data).toEqual({
    error: "requirements",
  });
  const attempt = await startAttempt(buyer, chart.slug, "podsumowanie");
  const first = (await attemptDoc(buyer, attempt)).questions![0];
  expect(
    (
      await buyer.client.rpc("assessment_save", {
        attempt,
        question: first.position,
        response: "a",
        marked: false,
        expected: first.revision,
      })
    ).error,
  ).toBeNull();
  expect((await buyer.client.rpc("assessment_finish", { attempt })).data).toBe(
    "passed",
  );
  await page.reload();
  await expect(page.getByText(/Egzamin zaliczony/)).toBeVisible();
  await page
    .getByRole("button", { name: "Sprawdź ukończenie ścieżki" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Wygeneruj certyfikat ścieżki" }),
  ).toBeVisible();
  await page.getByLabel("Imię", { exact: true }).fill("Alicja");
  await page.getByLabel("Nazwisko", { exact: true }).fill("Testowa");
  await page.getByLabel(/Potwierdzam zapis/).check();
  await page.getByRole("button", { name: "Wygeneruj PDF" }).click();
  await expect(page).toHaveURL(/\/panel\/certyfikaty\/[a-f0-9-]+$/);
  const certificate = id(new URL(page.url()).pathname.split("/").at(-1));
  const owned = certificateSchema.parse(
    (await buyer.client.rpc("certificate_detail", { document: certificate }))
      .data,
  );
  expect(owned.template).toBe("path-v1");
  const pdf = await page.request.get(`/certyfikaty/pliki/${certificate}`);
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
  if (shots === "11.1")
    await expect(page.locator(".lms-pdf-pages canvas")).toBeVisible();
  await capture(page, "certyfikat-sciezki");
  if (shots)
    await writeFile("/tmp/kursavio9-path-certificate.pdf", await pdf.body());
  moveToPast(plan.order);
  const checked = await api().rpc("certificate_verify", { token: owned.token });
  expect(checked.data).toMatchObject({ status: "valid", example: true });
  expect(checked.data).not.toHaveProperty("last");
  expect(
    (await other.client.rpc("certificate_detail", { document: certificate }))
      .data,
  ).toBeNull();
  expect(
    (
      await buyer.client.rpc("certificate_request_change", {
        document: certificate,
        given: "Alicja",
        family: "Korekta",
        reason: "Syntetyczna korekta do odbioru dokumentu",
      })
    ).data,
  ).toBe(true);
  const requestId = id(
    adminSql(
      `select id from app_private.certificate_changes where certificate_id='${certificate}'`,
    ),
  );
  expect(
    (
      await checker.client.rpc("certificate_admin_change", {
        request_id: requestId,
        decision: "accept",
        reason: "Weryfikacja korekty danych przykładowych",
      })
    ).data,
  ).toBe(true);
  expect(
    (await api().rpc("certificate_verify", { token: owned.token })).data,
  ).toMatchObject({ status: "revoked" });
  expect(
    (
      await buyer.client.rpc("path_finish", {
        target,
        given: "Alicja",
        family: "Korekta",
        confirmed: true,
      })
    ).data.certificate,
  ).not.toBe(certificate);
  await page.goto("/panel/kompetencje");
  await expect(
    page.getByText("Sprawdzanie danych w arkuszu", { exact: true }),
  ).toBeVisible();
  await capture(page, "panel-kompetencje");
});

test("edycja ofert, MFA, odrębna recenzja i historia", async ({ page }) => {
  const buyer = await verifiedApiUser("Kursant QA");
  const { maker, checker } = await admins();
  const target = pathProduct;
  expect(
    (await buyer.client.rpc("offer_admin_product", { target })).data,
  ).toBeNull();
  await browserSession(page, maker);
  await page.goto("/administracja/sciezki/test-commerce-sciezka");
  await expect(
    page.getByRole("heading", { name: "Edytor programu" }),
  ).toBeVisible();
  await capture(page, "administracja-edytor-sciezki");
  await page
    .getByRole("textbox", { name: "Nazwa lub identyfikator" })
    .fill("SN-89002");
  await page.getByRole("button", { name: "Szukaj", exact: true }).click();
  await expect(page.getByLabel("Wymagaj egzaminu")).toBeChecked();
  const payload = {
    title: "Analiza danych · recenzja testowa",
    description: "Wersja programu zatwierdzana po odrębnej kontroli.",
    audience: "Uczestnicy testu",
    goals: ["Kontrola danych"],
    requirements: "Dostęp do aplikacji",
    access: "Jednorazowy zakup testowy",
    completion: "Wymagane lekcje i quizy programu",
    members: [{ id: sheet.course }],
    note: "Prywatna wersja testowa do niezależnego odbioru",
  };
  const draft = await maker.client.rpc("offer_admin_write", {
    operation: "draft",
    target,
    payload,
  });
  expect(draft.error?.message ?? null).toBeNull();
  const edition = id(draft.data);
  const approval = {
    edition,
    note: "Niezależna recenzja programu syntetycznego",
  };
  expect(
    (
      await maker.client.rpc("offer_admin_write", {
        operation: "approve",
        target,
        payload: approval,
      })
    ).error?.message,
  ).toBe("offer_gate");
  expect(
    (
      await checker.client.rpc("offer_admin_write", {
        operation: "approve",
        target,
        payload: approval,
      })
    ).data,
  ).toBe(edition);
  try {
    expect(
      (
        await buyer.client.rpc("commerce_catalog", {
          course_slug: "test-sprzedazy-analiza",
        })
      ).data.snapshot.edition,
    ).toBeGreaterThan(1);
  } finally {
    adminSql(`update app_private.offer_versions set status='archived' where id='${edition}';
      update app_private.offer_versions set status='approved' where product_id='${target}' and edition=1`);
  }
  await page.goto("/administracja/pakiety/test-commerce-pakiet");
  await expect(
    page.getByRole("heading", { name: "Edytor programu" }),
  ).toBeVisible();
  await capture(page, "administracja-edytor-pakietu");
  await page.goto("/administracja/premium/biblioteka");
  await expect(
    page.getByRole("heading", { name: "Biblioteka Premium" }),
  ).toBeVisible();
  await capture(page, "administracja-biblioteka");
  await page
    .getByRole("button", { name: /Tryb ciemny|Przełącz motyw/i })
    .first()
    .click();
  await capture(page, "administracja-tryb-ciemny");
});

test("oferty na ekranach od 320 do 1920 pikseli, checkout i Mailpit", async ({
  page,
}) => {
  const buyer = await verifiedApiUser("Uczestnik QA");
  await browserSession(page, buyer);
  for (const [route, shot] of [
    ["/pakiety", "pakiety-katalog"],
    ["/pakiety/ai-i-chatgpt", "pakiet-ai"],
    ["/pakiety/test-sprzedazy-pakiet", "pakiet-testowy"],
    ["/sciezki", "sciezki-katalog"],
    ["/sciezki/specjalista-ai", "sciezka-ai"],
    ["/sciezki/specjalista-microsoft-excel", "sciezka-excel"],
    ["/sciezki/grafik-komputerowy", "sciezka-grafik"],
    ["/premium", "premium-plany"],
    ["/kursy", "katalog-kursow"],
    ["/panel", "panel-uczestnika"],
    ["/panel/premium", "premium-bez-zakupu"],
  ]) {
    const res = await page.goto(route);
    expect(res?.status(), route).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await capture(
      page,
      shot,
      ["premium-plany", "pakiet-ai", "sciezka-ai"].includes(shot),
    );
  }
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 920 });
    for (const [route, shot] of [
      ["/premium", "premium"],
      ["/pakiety", "pakiety"],
      ["/sciezki/specjalista-ai", "sciezka"],
    ]) {
      await page.goto(route);
      expect(
        await page.locator("body").evaluate((body) => body.scrollWidth),
        `${route} przy ${width}`,
      ).toBeLessThanOrEqual(width + 2);
      if (width === 390) await capture(page, `${shot}-mobilnie`, true);
    }
  }
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.goto("/premium#biblioteka");
  await capture(page, "premium-biblioteka");
  await page.goto("/pakiety");
  await page.locator("select[name=kategoria]").selectOption("ai");
  await page.locator("select[name=kategoria]").focus();
  await page.keyboard.press("Tab");
  await expect(page.locator("select[name=poziom]")).toBeFocused();
  await page.getByRole("button", { name: "Pokaż oferty" }).click();
  await expect(page.getByText(/1 z \d+ ofert/)).toBeVisible();
  await capture(page, "pakiety-filtry");
  await addViaDatabase(buyer.client, bundle.product);
  await page.goto("/zamowienie");
  await expect(
    page.getByRole("heading", { name: "Dokończ zamówienie" }),
  ).toBeVisible();
  await capture(page, "checkout-pakiet");
  await buyer.client.rpc("commerce_cart", {
    operation: "remove",
    payload: { productId: bundle.product },
  });
  await addViaDatabase(buyer.client, premium30);
  await page.goto("/zamowienie");
  await expect(
    page.getByRole("heading", { name: "Dokończ zamówienie" }),
  ).toBeVisible();
  await capture(page, "checkout-premium");
  const order = id(
    (await placeViaDatabase(buyer.client, (await quote(buyer.client)).quote))
      .id,
  );
  await pay(buyer, order);
  await page.goto(`/panel/zamowienia/${order}`);
  await expect(page.getByText(/Dostęp od/)).toBeVisible();
  await capture(page, "premium-potwierdzenie");
  // The isolated database may contain a backlog from other test runs.
  // Bring this message to the front without modifying any other account.
  adminSql(`update app_private.notification_outbox set next_at=now()-interval '2 hours'
    where order_id='${id(order)}' and kind='premium_access' and sent_at is null`);
  for (
    let tries = 0;
    tries < 10 &&
    !(await mailMatches(buyer.email, "Potwierdziliśmy dostęp Premium")).length;
    tries++
  )
    runWorker();
  expect(
    await mailMatches(buyer.email, "Potwierdziliśmy dostęp Premium"),
  ).toHaveLength(1);
});
