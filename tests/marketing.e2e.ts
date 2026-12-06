import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { adminSql, browserSession, staff, verifyMfa } from "./admin-fixture";
import { api, credentials, verifiedApiUser } from "./supabase-fixture";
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
import { marketingMachine } from "../src/lib/marketing/transport";
import { marketingCycle } from "../src/lib/marketing/outbox";
import { consentVersion } from "../src/lib/marketing/model";
import { marketingTemplates } from "../src/data/marketing-templates";
import { machine } from "../src/lib/commerce/machine";

const enabled =
  commerceTesting &&
  process.env.KURSAVIO_TEST_MARKETING === "true" &&
  process.env.KURSAVIO_SUPABASE_URL === "http://127.0.0.1:54321";
test.skip(!enabled, "Wymagana odseparowana baza i Mailpit.");
test.describe.configure({ mode: "default", timeout: 110000 });
const root = "docs/screenshots/stage-10";
const capture = process.env.KURSAVIO_STAGE10_SCREENSHOTS === "1";
const origin = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3174";
type User = Awaited<ReturnType<typeof verifiedApiUser>>;
const wrap = (value: unknown) => value as Record<string, unknown>;
function key(value: unknown) {
  expect(value).toMatch(/^[a-f0-9-]{36}$/);
  return value as string;
}
function address(value: string) {
  if (!/^[a-z0-9-]+@example\.test$/.test(value))
    throw new Error("Nieprawidłowy adres testowy");
  return value;
}
async function shot(page: Page, name: string, fullPage = false) {
  if (!capture) return;
  await mkdir(root, { recursive: true });
  await page.screenshot({
    path: `${root}/${name}.png`,
    fullPage,
    animations: "disabled",
    caret: "hide",
  });
}
async function analyticsVisit(page: Page) {
  if (process.env.KURSAVIO_ANALYTICS_MODE !== "local") return;
  await page.goto("/kursy");
  await page.getByRole("button", { name: "Dostosuj ustawienia" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("checkbox", { name: /Analityka/ }).check();
  await dialog.getByRole("button", { name: "Zapisz ustawienia" }).click();
  const findVisit = async () =>
    (await page.context().cookies()).find(
      (cookie) => cookie.name === "kursavio-analytics-visit",
    )?.value;
  await expect.poll(findVisit).toMatch(/^[a-f0-9-]{36}$/);
  const visit = key(await findVisit());
  return (event: "generate_lead" | "view_promotion" | "select_promotion") =>
    Number(
      adminSql(
        `select count(*) from app_private.analytics_local_events where visit_id='${visit}' and event='${event}'`,
      ),
    );
}
async function actorPair() {
  const [maker, checker] = await Promise.all([
    staff("admin", "Operator QA"),
    staff("superadmin", "Recenzent QA"),
  ]);
  await Promise.all([verifyMfa(maker), verifyMfa(checker)]);
  return { maker, checker };
}
async function admin(
  user: User,
  operation: string,
  data: Record<string, unknown> = {},
) {
  return user.client.rpc("marketing_admin_write", { operation, data });
}
async function action(
  user: User,
  operation: string,
  data: Record<string, unknown> = {},
) {
  const result = await admin(user, operation, {
    reason: "Odbiór syntetyczny Kursavio",
    ...data,
  });
  expect(result.error?.message ?? null).toBeNull();
  return wrap(result.data);
}
async function mailLink(email: string, path: string) {
  const sent = await mailMatches(email, "Potwierdź zgodę");
  expect(sent).toHaveLength(1);
  const local = new URL(
    "/api/v1/message/" + sent[0].ID,
    process.env.KURSAVIO_COMMERCE_MAILPIT_URL,
  );
  const message = (await (await fetch(local)).json()) as { Text: string };
  const link = message.Text.split(/\s+/).find((s) =>
    s.startsWith(origin + path),
  );
  expect(link).toBeTruthy();
  return new URL(link!);
}
async function subscribe(email: string, purpose = "newsletter", scope = "") {
  await marketingMachine("subscribe", {
    email,
    purpose,
    scope,
    source: purpose === "interest" ? "course" : "newsletter",
    accepted: true,
    version: consentVersion,
  });
  await marketingCycle();
  return mailLink(email, "/newsletter/potwierdzenie");
}
async function payment(buyer: User, order: string) {
  const attempt = await attemptViaDatabase(buyer.client, order);
  expect(attempt.id).toBeTruthy();
  const event = eventFor(order, attempt);
  expect(await sendEvent(origin, event)).toEqual({
    status: 200,
    result: "applied",
  });
  await tick();
  return event;
}
async function buy(buyer: User, product = sheet.product) {
  await addViaDatabase(buyer.client, product);
  const order = key(
    (await placeViaDatabase(buyer.client, (await quote(buyer.client)).quote))
      .id,
  );
  const event = await payment(buyer, order);
  return { order, event };
}

test("double opt-in gościa, działanie linków POST, wycofanie przed wysyłką i izolacja zapisu kursowego", async ({
  page,
}) => {
  const { maker, checker } = await actorPair();
  const email = address(credentials("newsletter").email);
  const analytics = await analyticsVisit(page);
  await page.goto("/newsletter");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await shot(page, "newsletter-formularz", true);
  const form = page.locator("#zapis form");
  await form.getByLabel("Adres e-mail").fill(email);
  await form.getByRole("checkbox").check();
  await form.getByRole("button", { name: "Wyślij potwierdzenie" }).click();
  await expect(page.getByRole("status")).toContainText("Mailpit");
  await marketingCycle();
  const confirm = await mailLink(email, "/newsletter/potwierdzenie");
  const exit = await mailLink(email, "/newsletter/wypisz");
  await page.goto(confirm.href);
  expect(
    adminSql(
      `select status from app_private.marketing_contacts where email='${email}'`,
    ),
  ).toBe("pending");
  if (analytics) expect(analytics("generate_lead")).toBe(0);
  await shot(page, "newsletter-potwierdzenie");
  await page.getByRole("button", { name: "Potwierdzam zapis" }).click();
  await expect(page.getByRole("status")).toContainText("została potwierdzona");
  if (analytics) expect(analytics("generate_lead")).toBe(1);
  expect(
    await marketingMachine("confirm", {
      token: confirm.searchParams.get("token"),
    }),
  ).toEqual({ ok: false });
  const interest = address(credentials("excel-premiera").email);
  await page.goto("/kursy/excel-od-podstaw");
  await expect(
    page.getByRole("heading", { name: "Powiadom mnie o dostępności" }),
  ).toBeVisible();
  await shot(page, "zainteresowanie-kursem", true);
  const course = await subscribe(interest, "interest", "SN-016");
  expect(
    await marketingMachine("confirm", {
      token: course.searchParams.get("token"),
    }),
  ).toEqual({ ok: true });
  expect(
    adminSql(
      `select a.purpose||':'||a.scope from app_private.marketing_consents a join app_private.marketing_contacts c on c.id=a.contact_id where c.email='${interest}'`,
    ),
  ).toBe("interest:SN-016");
  const expired = address(credentials("wygasly").email);
  const expiredLink = await subscribe(expired);
  adminSql(
    `update app_private.marketing_consents set expires_at=now()-interval '1 minute' where contact_id=(select id from app_private.marketing_contacts where email='${expired}')`,
  );
  expect(
    await marketingMachine("confirm", {
      token: expiredLink.searchParams.get("token"),
    }),
  ).toEqual({ ok: false });
  const token = exit.searchParams.get("token");
  await page.goto(`/newsletter/preferencje?token=${token}`);
  await expect(page.getByText("Potwierdzona", { exact: true })).toBeVisible();
  await shot(page, "centrum-preferencji");
  const draft = key(
    (
      await action(maker, "draft", {
        label: "Zapowiedź newslettera QA",
        subject: "Odbiór kampanii Kursavio",
        preheader: "Próba zatwierdzenia",
        purpose: "newsletter",
        segment: "all",
        blocks: marketingTemplates[0].blocks,
        limit: 100,
      })
    ).id,
  );
  await action(maker, "preview", { id: draft });
  await marketingCycle();
  expect(
    await mailMatches(maker.email, "Odbiór kampanii Kursavio"),
  ).toHaveLength(1);
  expect(
    (
      await admin(maker, "approve", {
        id: draft,
        reason: "Próba zatwierdzenia własnej kampanii",
      })
    ).error?.message,
  ).toBe("marketing_transition");
  await action(checker, "approve", { id: draft });
  await action(checker, "settings", {
    paused: false,
    limit: 3,
    google: 70000,
    meta: 30000,
  });
  await action(checker, "schedule", { id: draft });
  await marketingMachine("tick", {});
  expect(
    adminSql(`select count(*) from app_private.marketing_jobs j join app_private.marketing_contacts c on c.id=j.contact_id
    where c.email='${email}' and j.campaign_id='${draft}' and j.kind='campaign' and j.cancelled_at is null`),
  ).toBe("1");
  await page.goto(exit.href);
  expect(
    adminSql(
      `select status from app_private.marketing_contacts where email='${email}'`,
    ),
  ).toBe("active");
  await page.getByRole("button", { name: "Wypisz mnie" }).click();
  await expect(page.getByRole("status")).toContainText("wycofanie");
  expect(
    adminSql(
      `select status from app_private.marketing_contacts where email='${email}'`,
    ),
  ).toBe("unsubscribed");
  await marketingCycle();
  expect(await mailMatches(email, "Odbiór kampanii Kursavio")).toHaveLength(0);
  expect(
    adminSql(`select count(*) from app_private.marketing_jobs j join app_private.marketing_contacts c on c.id=j.contact_id
    where c.email='${email}' and j.campaign_id='${draft}' and j.cancelled_at is not null`),
  ).toBe("1");
  const stranger = api();
  expect(
    (
      await stranger.rpc("marketing_admin_write", {
        operation: "export",
        data: { page: 1, reason: "Próba niedozwolonego eksportu" },
      })
    ).error,
  ).not.toBeNull();
  expect(
    (
      await admin(maker, "export", {
        page: 1,
        reason: "Próba niedozwolonego eksportu",
      })
    ).error?.code,
  ).toBe("42501");
  expect(
    (
      await admin(checker, "export", {
        page: 1,
        reason: "Odbiór eksportu danych syntetycznych",
      })
    ).error,
  ).toBeNull();
  expect(
    adminSql(
      `select count(*) from public.admin_audit where actor_id='${checker.id}' and action='marketing_export'`,
    ),
  ).toBe("1");
  const costId = key(
    adminSql(`insert into app_private.expense_register(category,effective_on,amount_grosze,description,evidence,actor,verified_by,verified_at)
      values('marketing',current_date,1250,'Koszt syntetyczny Kursavio','QA Etapu 10','${maker.id}','${checker.id}',now()) returning id`),
  );
  await action(checker, "cost", {
    id: costId,
    channel: "google",
    campaign: draft,
  });
  const report = await checker.client.rpc("marketing_admin_read", {
    section: "report",
  });
  expect(report.error).toBeNull();
  expect(report.data).toMatchObject({
    campaignCosts: expect.arrayContaining([
      expect.objectContaining({ id: draft, entries: 1, amount: 1250 }),
    ]),
    interestCategories: expect.arrayContaining([
      expect.objectContaining({ interested: expect.any(Number) }),
    ]),
    interestTimeline: expect.arrayContaining([
      expect.objectContaining({ confirmed: expect.any(Number) }),
    ]),
  });
  const outsider = "real-customer@example.com";
  expect(
    await marketingMachine("subscribe", {
      email: outsider,
      purpose: "newsletter",
      source: "newsletter",
      accepted: true,
      version: consentVersion,
    }),
  ).toEqual({ ok: true });
  expect(
    adminSql(
      "select count(*) from app_private.marketing_contacts where email='real-customer@example.com'",
    ),
  ).toBe("0");
});

const code = () => ("QA-" + randomUUID().slice(0, 8)).toUpperCase();
async function discount(
  maker: User,
  checker: User,
  idCode: string,
  extra: Record<string, unknown> = {},
) {
  const payload = {
    code: idCode,
    mode: "percent",
    value: 10,
    minimum: 0,
    capacity: 10,
    customerLimit: 1,
    visibility: "shared",
    start: new Date(Date.now() - 120000).toISOString(),
    end: new Date(Date.now() + 3600000).toISOString(),
    ...extra,
  };
  const id = key((await action(maker, "discount_draft", payload)).id);
  await action(checker, "discount_active", { id });
  return id;
}
const apply = (buyer: User, value: string) =>
  buyer.client.rpc("commerce_cart", {
    operation: "discount",
    payload: { code: value },
  });
async function issueRefund(
  maker: User,
  checker: User,
  bought: { order: string; event: Awaited<ReturnType<typeof payment>> },
  scope: Record<string, unknown>,
) {
  const req = await maker.client.rpc("commerce_finance_action", {
    operation: "refund_reserve",
    payload: {
      ...scope,
      order: bought.order,
      payment: bought.event.eventId,
      provider: "simulator",
      key: randomUUID(),
      reason: "Weryfikacja kwoty po rabacie",
    },
  });
  expect(req.error?.message ?? null).toBeNull();
  const id = key(req.data.id);
  const approved = await checker.client.rpc("commerce_finance_action", {
    operation: "refund_approve",
    payload: {
      id,
      scenario: "success",
      reason: "Potwierdzenie rozliczenia testowego",
    },
  });
  expect(approved.error?.message ?? null).toBeNull();
  for (let n = 0; n < 5; n++) {
    adminSql(
      `update app_private.refund_jobs set next_at=now() where refund_id='${id}' and stage in ('dispatch','confirm','observe')`,
    );
    await machine("finance_tick", {});
  }
  expect(
    adminSql(`select status from app_private.payment_refunds where id='${id}'`),
  ).toBe("completed");
  return id;
}

test("rabat procentowy i kwotowy, rozdział do grosza, odcisk i rzeczywisty zwrot netta", async ({
  page,
}) => {
  const { maker, checker } = await actorPair();
  const buyer = await verifiedApiUser("Kursant QA");
  const rule = code();
  const ruleId = await discount(maker, checker, rule);
  await addViaDatabase(buyer.client, sheet.product);
  await addViaDatabase(buyer.client, chart.product);
  await apply(buyer, rule);
  const cart = await quote(buyer.client);
  expect(cart.discount?.amount).toBe(700);
  expect([
    cart.discount?.allocations[sheet.product],
    cart.discount?.allocations[chart.product],
  ]).toEqual([300, 400]);
  expect(cart.total).toBe(6298);
  await browserSession(page, buyer);
  await page.goto("/koszyk");
  await expect(page.getByText("Razem po rabacie")).toBeVisible();
  await shot(page, "koszyk-z-rabatem", true);
  await page.goto("/zamowienie");
  await expect(page.getByText(/62,98/)).toBeVisible();
  await shot(page, "checkout-z-rabatem");
  adminSql(
    `update app_private.discount_rules set value=9 where id='${ruleId}'`,
  );
  expect(await placeViaDatabase(buyer.client, cart.quote)).toEqual({
    error: "changed",
  });
  adminSql(
    `update app_private.discount_rules set value=10 where id='${ruleId}'`,
  );
  const order = key(
    (await placeViaDatabase(buyer.client, (await quote(buyer.client)).quote))
      .id,
  );
  const event = await payment(buyer, order);
  expect(await sendEvent(origin, event)).toEqual({
    status: 200,
    result: "duplicate",
  });
  const paid = await orderViaDatabase(buyer.client, order);
  expect(paid.items.map((x) => [x.listAmount, x.amount]).sort()).toEqual([
    [2999, 2699],
    [3999, 3599],
  ]);
  const line = key(
    adminSql(
      `select id from app_private.order_items where order_id='${order}' and product_id='${sheet.product}'`,
    ),
  );
  const refund = await issueRefund(
    maker,
    checker,
    { order, event },
    { mode: "item", item: line, revoke: true },
  );
  expect(
    adminSql(
      `select amount_grosze from app_private.payment_refunds where id='${refund}'`,
    ),
  ).toBe("2699");
  expect(
    adminSql(
      `select count(*) from app_private.discount_uses where order_id='${order}'`,
    ),
  ).toBe("1");
  const first = (await apply(buyer, rule)).data;
  expect(wrap(first).discount).toBeNull();
  const scoped = code();
  await discount(maker, checker, scoped, {
    mode: "amount",
    value: 1050,
    products: [bundle.product],
    minimum: 5000,
    maximum: 800,
  });
  const other = await verifiedApiUser("Kupujący QA");
  await addViaDatabase(other.client, sheet.product);
  await apply(other, scoped);
  expect((await quote(other.client)).discount).toBeNull();
  await other.client.rpc("commerce_cart", {
    operation: "remove",
    payload: { productId: sheet.product },
  });
  await addViaDatabase(other.client, bundle.product);
  const discounted = await quote(other.client);
  expect(discounted.discount?.amount).toBe(800);
  const next = key((await placeViaDatabase(other.client, discounted.quote)).id);
  const paymentEvent = await payment(other, next);
  const whole = await issueRefund(
    maker,
    checker,
    { order: next, event: paymentEvent },
    { mode: "order", revoke: true },
  );
  expect(
    adminSql(
      `select amount_grosze from app_private.payment_refunds where id='${whole}'`,
    ),
  ).toBe("4699");
});

test("dwa równoczesne użycia ostatniego kodu, rezerwacja, wygaśnięcie i późna płatność", async () => {
  const { maker, checker } = await actorPair();
  const rule = code();
  const ruleId = await discount(maker, checker, rule, {
    capacity: 1,
    minimum: 2999,
  });
  const users = await Promise.all([
    verifiedApiUser("Pierwszy QA"),
    verifiedApiUser("Drugi QA"),
  ]);
  await Promise.all(
    users.map(async (user) => {
      await addViaDatabase(user.client, sheet.product);
      await apply(user, rule);
    }),
  );
  const views = await Promise.all(users.map((user) => quote(user.client)));
  expect(views.every((v) => v.discount?.amount === 300)).toBe(true);
  const replies = await Promise.all(
    users.map((user, index) =>
      placeViaDatabase(user.client, views[index].quote),
    ),
  );
  const win = replies.findIndex((v) => v.id);
  const first = key(replies[win].id);
  expect(replies[1 - win].error).toBe("changed");
  const reserved = await attemptViaDatabase(users[win].client, first);
  adminSql(`update app_private.orders set created_at=now()-interval '31 minutes',expires_at=now()-interval '1 minute' where id='${first}';
    update app_private.discount_uses set expires_at=now()-interval '1 minute' where order_id='${first}'`);
  const fresh = await quote(users[1 - win].client);
  expect(fresh.discount?.amount).toBe(300);
  const second = key(
    (await placeViaDatabase(users[1 - win].client, fresh.quote)).id,
  );
  expect((await sendEvent(origin, eventFor(first, reserved))).result).toBe(
    "late_payment",
  );
  await payment(users[1 - win], second);
  expect(
    adminSql(
      `select count(*) from app_private.discount_uses u join app_private.orders o on o.id=u.order_id where u.rule_id='${ruleId}' and app_private.discount_paid(o.id)`,
    ),
  ).toBe("1");
  expect(
    (await orderViaDatabase(users[win].client, first)).fulfillment,
  ).not.toBe("fulfilled");
  adminSql(
    `update app_private.discount_rules set starts_at=now()-interval '3 days',ends_at=now()-interval '1 day' where id='${ruleId}'`,
  );
  await addViaDatabase(users[win].client, chart.product);
  await apply(users[win], rule);
  expect((await quote(users[win].client)).discount).toBeNull();
});

test("polecenie kwalifikuje się po realizacji, chroni przed samopoleceniem i nie powiela nagrody", async ({
  page,
}) => {
  const { maker, checker } = await actorPair();
  const inviter = await verifiedApiUser("Polecający QA");
  const buyer = await verifiedApiUser("Polecony QA");
  const invite = wrap(
    (await inviter.client.rpc("marketing_customer", { operation: "link" }))
      .data,
  ).link;
  expect(invite).toMatch(/^POLEC-[0-9A-F]{32}$/);
  expect(
    (
      await inviter.client.rpc("marketing_customer", {
        operation: "join",
        payload: { code: invite },
      })
    ).data,
  ).toEqual({ error: "referral" });
  expect(
    (
      await buyer.client.rpc("marketing_customer", {
        operation: "join",
        payload: { code: invite },
      })
    ).data,
  ).toEqual({ ok: true });
  expect(
    (
      await buyer.client.rpc("marketing_customer", {
        operation: "join",
        payload: { code: invite },
      })
    ).data,
  ).toEqual({ ok: true, existing: true });
  const received = wrap(
    wrap(
      (await buyer.client.rpc("marketing_customer", { operation: "read" }))
        .data,
    ).received,
  );
  const c = String(received.code);
  expect(c).toMatch(/^WITAJ-[0-9A-F]{32}$/);
  await addViaDatabase(buyer.client, sheet.product);
  await apply(buyer, c);
  const order = key(
    (await placeViaDatabase(buyer.client, (await quote(buyer.client)).quote))
      .id,
  );
  await marketingMachine("tick", {});
  expect(
    adminSql(
      `select status from app_private.marketing_referrals where buyer_id='${key(buyer.id)}'`,
    ),
  ).toBe("joined");
  const event = await payment(buyer, order);
  await marketingMachine("tick", {});
  expect(
    adminSql(
      `select status from app_private.marketing_referrals where order_id='${order}'`,
    ),
  ).toBe("qualified");
  adminSql(
    `update app_private.marketing_referrals set due_at=now() where order_id='${order}'`,
  );
  await Promise.all([
    marketingMachine("tick", {}),
    marketingMachine("tick", {}),
  ]);
  expect(
    adminSql(
      `select count(*) from app_private.marketing_referrals where order_id='${order}' and status='rewarded'`,
    ),
  ).toBe("1");
  await browserSession(page, inviter);
  await page.goto("/panel/polecenia");
  await expect(page.getByText(/NAGRODA-/)).toBeVisible();
  await shot(page, "panel-polecenia", true);
  await issueRefund(
    maker,
    checker,
    { order, event },
    { mode: "order", revoke: true },
  );
  expect(
    adminSql(
      `select r.status||':'||c.state from app_private.marketing_referrals r join app_private.discount_rules c on c.id=r.reward_id where r.order_id='${order}'`,
    ),
  ).toBe("review:archived");
});

test("przypomnienia o koszyku wymagają własnej zgody i znikają po zakupie", async ({
  page,
}) => {
  const { checker } = await actorPair();
  const buyer = await verifiedApiUser("Kursant QA");
  const email = address(buyer.email);
  const link = await subscribe(email, "cart");
  expect(
    await marketingMachine("confirm", {
      token: link.searchParams.get("token"),
    }),
  ).toEqual({ ok: true });
  await action(checker, "settings", {
    paused: false,
    limit: 3,
    google: 70000,
    meta: 30000,
  });
  await action(checker, "automation", { kind: "cart", enabled: true });
  await addViaDatabase(buyer.client, chart.product);
  adminSql(
    `update app_private.carts set updated_at=now()-interval '3 hours' where user_id='${key(buyer.id)}'`,
  );
  await marketingMachine("tick", {});
  const count = (filter = "") =>
    adminSql(`select count(*) from app_private.marketing_jobs j join app_private.marketing_contacts c on c.id=j.contact_id
    where c.user_id='${key(buyer.id)}' and j.kind='cart' ${filter}`);
  expect(count()).toBe("2");
  await browserSession(page, checker);
  await page.goto("/administracja/marketing/koszyki");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Porzucone koszyki",
  );
  await shot(page, "porzucone-koszyki");
  await buy(buyer, chart.product);
  await marketingMachine("tick", {});
  expect(count("and j.cancelled_at is not null")).toBe("2");
  expect(count("and j.sent_at is not null")).toBe("0");
});

test("historia cen, uprawnienia promocji, treści prywatne i dobrowolne przypisanie źródła", async ({
  page,
}) => {
  const { maker, checker } = await actorPair();
  const poor = await verifiedApiUser("Kursant QA");
  const draft = key(
    (
      await action(maker, "discount_draft", {
        code: code(),
        mode: "percent",
        value: 10,
        minimum: 0,
        capacity: 5,
        customerLimit: 1,
        visibility: "public",
        products: [sheet.product],
        start: new Date(Date.now() - 10000).toISOString(),
        end: new Date(Date.now() + 3600000).toISOString(),
      })
    ).id,
  );
  expect(
    (
      await admin(poor, "discount_active", {
        id: draft,
        reason: "Odmowa dostępu",
      })
    ).error?.code,
  ).toBe("42501");
  const source = await admin(checker, "discount_active", {
    id: draft,
    reason: "Brak wymaganej historii ceny",
  });
  if (
    !adminSql(
      "select count(*) from app_private.offered_prices where product_id='test-commerce-arkusz' and environment='test'",
    ).match(/^[1-9]/)
  )
    expect(source.error?.message).toBe("marketing_price_history");
  await action(checker, "price_evidence", {
    product: sheet.product,
    amount: 2999,
    at: new Date(Date.now() - 5 * 86400000).toISOString(),
    until: new Date(Date.now() + 3600000).toISOString(),
  });
  if (source.error) await action(checker, "discount_active", { id: draft });
  const second = code();
  await discount(maker, checker, second, {
    visibility: "public",
    products: [sheet.product],
    value: 15,
  });
  expect(
    Number(
      adminSql(
        "select app_private.price_reference('test-commerce-arkusz',now(),'test')->>'minimum'",
      ),
    ),
  ).toBeLessThanOrEqual(2699);
  expect(
    adminSql(
      "select app_private.price_reference('test-commerce-arkusz',now(),'production')->>'minimum'",
    ),
  ).toBe("");
  const history = adminSql(`begin;
    with offers(product_id, amount, days_ago, duration, kind) as (values
      ('test-commerce-arkusz',1299,150,null,'regular'),
      ('test-commerce-arkusz',3399,125,null,'regular'),
      ('test-commerce-arkusz',2899,95,null,'regular'),
      ('test-commerce-arkusz',2499,93,1,'public_code'),
      ('test-commerce-arkusz',3299,92,null,'regular'),
      ('test-commerce-wykres',4199,95,null,'regular'),
      ('test-commerce-wykres',3599,92,1,'public_code'))
    insert into app_private.offered_prices(product_id,amount,observed_at,offered_until,kind,environment,evidence)
    select product_id,amount,current_date-days_ago,current_date-days_ago+duration,kind,'test','Syntetyczna próba historii Kursavio'
    from offers;
    select (a->>'minimum')||'|'||(a->>'days')||'|'||(b->>'minimum')||'|'||(b->>'days')
    from app_private.price_reference('test-commerce-arkusz',current_date-90,'test') a,
    app_private.price_reference('test-commerce-wykres',current_date-90,'test') b;
    rollback;`);
  expect(history).toBe("2499|30|3599|5");
  const slug = "qa-" + randomUUID().slice(0, 8);
  const creative = key(
    (
      await action(maker, "creative", {
        kind: "banner",
        slug,
        scope: "home",
        title: "Program ćwiczeń Kursavio QA",
        blocks: [
          { type: "text", text: "Poznaj syntetyczny program ćwiczeń." },
          { type: "button", text: "Katalog", href: "/kursy" },
        ],
      })
    ).id,
  );
  const open = api();
  expect(
    (await open.rpc("marketing_public", { place: "home", target: slug })).data,
  ).toEqual([]);
  await action(checker, "publish_creative", { id: creative });
  expect(
    (await open.rpc("marketing_public", { place: "home", target: slug })).data,
  ).toHaveLength(1);
  const analytics = await analyticsVisit(page);
  if (analytics) {
    await page.goto("/");
    const promotion = page
      .locator("[data-analytics-promotion]")
      .filter({ hasText: "Program ćwiczeń Kursavio QA" })
      .first();
    await promotion.scrollIntoViewIfNeeded();
    await expect.poll(() => analytics("view_promotion")).toBeGreaterThan(0);
    expect(analytics("select_promotion")).toBe(0);
    await promotion.getByRole("link", { name: "Katalog" }).click();
    await expect(page).toHaveURL(/\/kursy$/);
    await expect.poll(() => analytics("select_promotion")).toBe(1);
    if (process.env.KURSAVIO_STAGE11_SCREENSHOTS === "11.1")
      await page.screenshot({
        path: "docs/screenshots/stage-11.1/katalog-po-promocji.png",
        animations: "disabled",
      });
  }
  await addViaDatabase(poor.client, sheet.product);
  const attributionPayload = {
    sources: {
      utm_source: "google",
      utm_medium: "search",
      utm_campaign: "qa-stage-10",
      utm_content: "https://bad.example?email=x",
    },
  };
  await poor.client.rpc("commerce_cart", {
    operation: "attribution",
    payload: attributionPayload,
  });
  expect((await quote(poor.client)).attribution).toBeNull();
  const link = await subscribe(address(poor.email), "attribution");
  expect(
    await marketingMachine("confirm", {
      token: link.searchParams.get("token"),
    }),
  ).toEqual({ ok: true });
  await poor.client.rpc("commerce_cart", {
    operation: "attribution",
    payload: attributionPayload,
  });
  expect((await quote(poor.client)).attribution).toEqual({
    utm_source: "google",
    utm_medium: "search",
    utm_campaign: "qa-stage-10",
  });
  const attributed = await buy(poor, sheet.product);
  expect(
    adminSql(
      `select campaign_attribution->>'utm_source' from app_private.orders where id='${attributed.order}'`,
    ),
  ).toBe("google");
  await browserSession(page, checker);
  await page.goto("/administracja/marketing/historia-cen");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Historia cen",
  );
  await shot(page, "historia-cen");
});

test("Mailpit ponawia błąd po restarcie workera i respektuje limit tygodniowy", async () => {
  const { checker } = await actorPair();
  const email = address(credentials("limit").email);
  await action(checker, "settings", {
    paused: false,
    limit: 1,
    google: 70000,
    meta: 30000,
  });
  const link = await subscribe(email);
  expect(
    await marketingMachine("confirm", {
      token: link.searchParams.get("token"),
    }),
  ).toEqual({ ok: true });
  const contact = key(
    adminSql(
      `select id from app_private.marketing_contacts where email='${email}'`,
    ),
  );
  adminSql(
    `update app_private.marketing_jobs set due_at=now()-interval '2 hours' where contact_id='${contact}' and kind='welcome'`,
  );
  const original = process.env.KURSAVIO_COMMERCE_MAILPIT_URL;
  process.env.KURSAVIO_COMMERCE_MAILPIT_URL = "http://127.0.0.1:1";
  try {
    await marketingCycle();
  } finally {
    process.env.KURSAVIO_COMMERCE_MAILPIT_URL = original;
  }
  expect(
    adminSql(
      `select attempts>0 and sent_at is null from app_private.marketing_jobs where contact_id='${contact}' and kind='welcome'`,
    ),
  ).toBe("t");
  adminSql(
    `update app_private.marketing_jobs set due_at=now()-interval '2 hours' where contact_id='${contact}' and kind='welcome'`,
  );
  runWorker();
  expect(await mailMatches(email, "Witaj w Kursavio")).toHaveLength(1);
  adminSql(`update app_private.marketing_rules set enabled=true where kind='monthly';
    insert into app_private.marketing_jobs(contact_id,consent_id,key,kind,due_at)
    select contact_id,id,'qa-limit:${contact}','monthly',now()-interval '1 hour' from app_private.marketing_consents where contact_id='${contact}' and purpose='newsletter'`);
  await marketingCycle();
  expect(
    adminSql(
      `select attempts from app_private.marketing_jobs where key='qa-limit:${contact}'`,
    ),
  ).toBe("0");
  await action(checker, "settings", {
    paused: false,
    limit: 3,
    google: 70000,
    meta: 30000,
  });
});

test("galeria ekranów marketingowych 320–1920, klawiatura i tryb ciemny", async ({
  page,
}) => {
  const { checker } = await actorPair();
  for (const [route, title] of [
    ["/", "strona-glowna"],
    ["/newsletter", "newsletter"],
    ["/kursy/excel-od-podstaw", "powiadomienie-premierowe"],
    ["/kampanie/excel-od-podstaw", "landing-excel"],
    ["/kampanie/chatgpt-od-podstaw", "landing-chatgpt"],
    ["/kampanie/canva-od-podstaw", "landing-canva"],
    ["/kampanie/sciezka-excel", "landing-sciezka-excel"],
    ["/kampanie/akademia-ai", "landing-akademia-ai"],
    ["/kampanie/kursavio-premium", "landing-premium"],
  ]) {
    expect((await page.goto(route))?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await shot(page, title, true);
  }
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    for (const [path, name] of [
      ["/newsletter", "newsletter"],
      ["/kampanie/excel-od-podstaw", "excel"],
      ["/kampanie/kursavio-premium", "premium"],
    ]) {
      await page.goto(path);
      expect(
        await page.locator("body").evaluate((b) => b.scrollWidth),
        `${width} px`,
      ).toBeLessThanOrEqual(width + 2);
      if (width === 390) await shot(page, "mobilny-" + name, true);
    }
  }
  await page.goto("/newsletter");
  const form = page.locator("#zapis form");
  await form.getByLabel("Adres e-mail").focus();
  await page.keyboard.press("Tab");
  await expect(form.getByRole("checkbox")).toBeFocused();
  await page.setViewportSize({ width: 1440, height: 960 });
  await browserSession(page, checker);
  for (const [suffix, shotName] of [
    ["", "panel-marketingu"],
    ["/odbiorcy", "lista-odbiorcow"],
    ["/kampanie", "lista-kampanii"],
    ["/kampanie/nowa", "kreator-kampanii"],
    ["/szablony", "szablony"],
    ["/automatyzacje", "automatyzacje"],
    ["/kody", "edytor-kodu"],
    ["/promocje", "promocje"],
    ["/polecenia", "administracja-polecen"],
    ["/strony", "administracja-stron"],
    ["/banery", "edytor-banerow"],
    ["/raporty", "raporty"],
    ["/budzet", "plan-budzetu"],
    ["/ustawienia", "ustawienia-marketingu"],
  ]) {
    expect(
      (await page.goto("/administracja/marketing" + suffix))?.status(),
    ).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await shot(page, shotName);
  }
  await page.goto("/administracja/marketing/kampanie/nowa");
  await page.getByRole("button", { name: "Telefon", exact: true }).click();
  await expect(
    page
      .frameLocator("iframe[title='Podgląd wiadomości']")
      .getByRole("heading", { level: 1 }),
  ).toBeVisible();
  await shot(page, "podglad-mobilny-maila");
  await page.goto("/administracja/marketing");
  await page
    .getByRole("button", { name: /Tryb ciemny|Przełącz motyw/i })
    .first()
    .click();
  await shot(page, "administracja-ciemny");
  await page.goto("/panel/ustawienia/komunikacja");
  await expect(
    page.getByRole("heading", { name: "Preferencje komunikacji" }),
  ).toBeVisible();
  await shot(page, "panel-komunikacja");
  const mailbox = process.env.KURSAVIO_COMMERCE_MAILPIT_URL;
  if (capture && mailbox && /^http:\/\/127\.0\.0\.1:\d+$/.test(mailbox)) {
    const inboxPage = await page.context().newPage();
    await inboxPage.goto(mailbox);
    await expect(
      inboxPage.getByText(/Potwierdź zgodę w Kursavio/).first(),
    ).toBeVisible();
    await shot(inboxPage, "mailpit");
    await inboxPage.close();
  }
});
