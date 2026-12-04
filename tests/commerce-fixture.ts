import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { expect, type Page } from "@playwright/test";
import { adminSql, adminTesting } from "./admin-fixture";
import { machine } from "../src/lib/commerce/machine";
import { signedBody } from "../src/lib/commerce/simulator";
import {
  cartSchema,
  normalizedSimulatorEvent,
  orderDetailSchema,
} from "../src/lib/commerce/model";
import { api } from "./supabase-fixture";

export const commerceTesting =
  adminTesting && process.env.KURSAVIO_TEST_COMMERCE === "true";
export const sheet = {
  product: "test-commerce-arkusz",
  course: "SN-89001",
  slug: "test-sprzedazy-arkusz",
};
export const chart = {
  product: "test-commerce-wykres",
  course: "SN-89002",
  slug: "test-sprzedazy-wykres",
};
export const bundle = {
  product: "test-commerce-pakiet",
  slug: "test-sprzedazy-pakiet",
};
export const privateFile = "/materialy/6b9f4ad8-f232-42fc-8ad5-3104712cd701";
export type Buyer = ReturnType<typeof api>;
const forOrder = {
  terms: true,
  delivery: true,
  commencement: true,
  withdrawal: true,
  marketing: false,
};
export async function addViaDatabase(client: Buyer, productId: string) {
  const result = await client.rpc("commerce_cart", {
    operation: "add",
    payload: { productId },
  });
  expect(result.error).toBeNull();
  return result.data;
}
export async function quote(client: Buyer) {
  const result = await client.rpc("commerce_cart", { operation: "read" });
  expect(result.error).toBeNull();
  return cartSchema.parse(result.data);
}
export async function placeViaDatabase(
  client: Buyer,
  fingerprint: string,
  key = randomUUID(),
  marketing = false,
) {
  const result = await client.rpc("commerce_cart", {
    operation: "checkout",
    payload: { ...forOrder, key, quote: fingerprint, marketing },
  });
  expect(result.error?.message ?? null).toBeNull();
  return result.data as { id?: string; error?: string; duplicate?: boolean };
}
export async function orderViaDatabase(client: Buyer, id: string) {
  const { data } = await client.rpc("commerce_customer", {
    section: "order",
    target: id,
  });
  return orderDetailSchema.parse(data);
}
export async function attemptViaDatabase(
  client: Buyer,
  orderId: string,
  key = randomUUID(),
) {
  const response = await client.rpc("commerce_payment", {
    operation: "start",
    target: orderId,
    request_key: key,
    selected_method: "blik",
  });
  expect(response.error).toBeNull();
  return response.data as {
    id: string;
    providerSession: string;
    amount: number;
  };
}
export function eventFor(
  orderId: string,
  attempt: Awaited<ReturnType<typeof attemptViaDatabase>>,
  overrides: Record<string, unknown> = {},
) {
  return {
    provider: "simulator",
    environment: "test",
    orderId,
    attemptId: attempt.id,
    sessionId: attempt.providerSession,
    amount: attempt.amount,
    currency: "PLN",
    type: "paid",
    eventId: randomUUID(),
    ...overrides,
  };
}
export async function sendEvent(
  origin: string,
  event: ReturnType<typeof eventFor>,
  options: { key?: string; now?: number } = {},
) {
  const body = Buffer.from(JSON.stringify(event));
  const key = options.key ?? process.env.KURSAVIO_COMMERCE_WEBHOOK_KEY;
  if (!key) throw new Error("Brak lokalnego klucza symulatora.");
  const response = await fetch(new URL("/api/platnosci/testowe", origin), {
    method: "POST",
    body,
    headers: {
      "content-type": "application/json",
      "x-kursavio-simulator": signedBody(key, body, options.now),
    },
  });
  return {
    status: response.status,
    result:
      response.ok || response.status === 422 || response.status === 409
        ? ((await response.json()).result as string)
        : null,
  };
}
export async function tick() {
  await machine("tick", {});
}
export function runWorker(mailpit = process.env.KURSAVIO_COMMERCE_MAILPIT_URL) {
  const result = spawnSync(
    process.execPath,
    ["node_modules/tsx/dist/cli.mjs", "scripts/commerce/worker.ts", "--once"],
    {
      env: { ...process.env, KURSAVIO_COMMERCE_MAILPIT_URL: mailpit },
      timeout: 35000,
      stdio: "ignore",
    },
  );
  expect(result.status).toBe(0);
}
export async function checkoutInBrowser(page: Page) {
  await expect(
    page.getByRole("heading", { name: "Dokończ zamówienie" }),
  ).toBeVisible();
  for (const consent of await page
    .locator("#dane-zamowienia input[required]")
    .all())
    await consent.check();
  await page
    .getByRole("button", { name: /Zamawiam z obowiązkiem zapłaty/ })
    .click();
  await expect(page).toHaveURL(/\/panel\/zamowienia\/[a-f0-9-]{36}$/);
  return new URL(page.url()).pathname.split("/").at(-1)!;
}
export async function addInBrowser(
  page: Page,
  slug = sheet.slug,
  group = "kursy",
) {
  await page.goto(`/${group}/${slug}`);
  await page.getByRole("button", { name: "Dodaj do koszyka" }).click();
  await expect(page.getByRole("link", { name: "W koszyku" })).toBeVisible();
}
export async function mailMatches(email: string, title: string) {
  const address = process.env.KURSAVIO_COMMERCE_MAILPIT_URL;
  if (!address) throw new Error("Brak lokalnego Mailpit.");
  const route = new URL("/api/v1/search", address);
  route.searchParams.set("query", `to:${email}`);
  const response = await fetch(route);
  const { messages } = (await response.json()) as {
    messages: { Subject: string; ID: string; Attachments: number }[];
  };
  return messages.filter((message) => message.Subject.includes(title));
}
export function fixturePrice(product: string, amount: number) {
  if (
    !/^test-commerce-[a-z]+$/.test(product) ||
    !Number.isSafeInteger(amount) ||
    amount <= 0
  )
    throw new Error("Cena testowa jest nieprawidłowa.");
  adminSql(`begin; update public.prices set ends_at=greatest(now(),starts_at + interval '1 millisecond')
    where product_id='${product}' and ends_at is null;
    insert into public.prices(product_id,amount_grosze) values('${product}',${amount}); commit;`);
}
export const isSimulatorEvent = (input: unknown) =>
  normalizedSimulatorEvent.safeParse(input).success;
