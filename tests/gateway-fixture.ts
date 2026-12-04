import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { gatewayConfig } from "../src/lib/commerce/config";
import {
  gatewayAttempt,
  gatewayRpc,
  reconcileGateway,
  startGatewayAttempt,
} from "../src/lib/commerce/gateway-service";
import {
  labSignature,
  toDecimal,
  type LabFields,
} from "../src/lib/commerce/gateway";
import { machine } from "../src/lib/commerce/machine";
import {
  addViaDatabase,
  placeViaDatabase,
  quote,
  sheet,
} from "./commerce-fixture";
import { verifiedApiUser } from "./supabase-fixture";

export const gatewayTesting =
  process.env.KURSAVIO_TEST_GATEWAY === "true" &&
  process.env.KURSAVIO_SUPABASE_URL === "http://127.0.0.1:54335" &&
  !!gatewayConfig();
function context() {
  const settings = gatewayConfig();
  if (!gatewayTesting || !settings)
    throw new Error("Potrzebna odseparowana baza laboratoryjna.");
  return settings;
}
export function labSql(sql: string) {
  context();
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
      "kursavio_8b_laboratory",
      "-Atq",
      "-v",
      "ON_ERROR_STOP=1",
    ],
    { input: sql, encoding: "utf8" },
  ).trim();
}
export async function labStaff(
  role: "student" | "support" | "admin" | "superadmin" = "student",
  name = "Kursant testowy",
) {
  context();
  const user = await verifiedApiUser(name);
  if (!/^[a-f0-9-]{36}$/.test(user.id))
    throw new Error("Brak UUID testowego konta.");
  if (role !== "student")
    labSql(
      `update public.user_roles set role='${role}' where user_id='${user.id}'`,
    );
  return user;
}
export type LabBuyer = Awaited<ReturnType<typeof labStaff>>;
export async function labOrder(buyer: LabBuyer, productId = sheet.product) {
  await addViaDatabase(buyer.client, productId);
  const datum = await quote(buyer.client);
  expect(datum.ready).toBe(true);
  const placed = await placeViaDatabase(buyer.client, datum.quote);
  return placed.id!;
}
export async function labBegin(
  buyer: LabBuyer,
  id: string,
  method = "blik",
  key = randomUUID(),
) {
  const response = await buyer.client.rpc("commerce_gateway_customer", {
    operation: "begin",
    target: id,
    account_id: context().accountId,
    request_key: key,
    selected_method: method,
  });
  expect(response.error).toBeNull();
  return { data: gatewayAttempt.parse(response.data), key };
}
export const labStart = (decision: Awaited<ReturnType<typeof labBegin>>) =>
  startGatewayAttempt(decision.data, decision.key);
export async function labLookup(buyer: LabBuyer, id: string) {
  const response = await buyer.client.rpc("commerce_gateway_customer", {
    operation: "lookup",
    target: id,
    account_id: context().accountId,
  });
  return gatewayAttempt.parse(response.data);
}
export async function labCallback(
  attempt: Awaited<ReturnType<typeof labLookup>>,
  status: string,
  changes: Partial<LabFields> = {},
  options: { badKey?: boolean; duplicate?: boolean } = {},
) {
  const config = context();
  const fields: LabFields = {
    account: config.accountId,
    payment: attempt.paymentId!,
    reference: attempt.reference,
    total: toDecimal(attempt.amount),
    currency: "PLN",
    status,
    sentAt: String(Math.floor(Date.now() / 1000)),
    ...changes,
  };
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  form.append(
    "signature",
    labSignature(options.badKey ? "17".repeat(32) : config.callbackKey, fields),
  );
  if (options.duplicate) form.append("total", fields.total);
  const reply = await fetch(
    new URL("/api/platnosci/laboratorium/notyfikacje", config.base.origin),
    { method: "POST", body: form },
  );
  const result = reply.headers.get("content-type")?.includes("json")
    ? ((await reply.json()).result as string)
    : null;
  return { status: reply.status, result };
}
export async function fixtureFault(fault: string) {
  const config = context();
  const response = await fetch(new URL("/fixture/fault", config.origin), {
    method: "POST",
    headers: {
      "x-kursavio-gateway-read": config.readKey,
      "content-type": "application/json",
    },
    body: JSON.stringify({ fault }),
  });
  expect(response.ok).toBe(true);
}
export async function fixtureStatus(
  reference: string,
  status: string,
  notification = true,
) {
  const config = context();
  const response = await fetch(new URL("/fixture/status", config.origin), {
    method: "POST",
    headers: {
      "x-kursavio-gateway-read": config.readKey,
      "content-type": "application/json",
    },
    body: JSON.stringify({ reference, status, notification }),
  });
  expect(response.ok).toBe(true);
}
export async function fixtureMetrics() {
  const config = context();
  const response = await fetch(new URL("/fixture/metrics", config.origin), {
    headers: { "x-kursavio-gateway-read": config.readKey },
  });
  expect(response.ok).toBe(true);
  return Object.fromEntries(
    ((await response.json()) as { kind: string; total: number }[]).map(
      (row) => [row.kind, row.total],
    ),
  ) as Record<string, number>;
}
export async function recoverLab() {
  await reconcileGateway();
  await machine("tick", {});
}
export async function claimLab() {
  return (await gatewayRpc("claim", {})) as {
    id: string;
    lease: string;
  } | null;
}
export async function payThroughBrowser(
  page: Page,
  retry = false,
  method = "BLIK",
) {
  await page.getByRole("radio", { name: method }).check();
  await page
    .getByRole("button", {
      name: retry ? "Ponów płatność testową" : "Przejdź do lokalnej bramki",
    })
    .click();
  await expect(page).toHaveURL(/\/platnosc-laboratoryjna\//);
  const attempt = new URL(page.url()).pathname.split("/").at(-1)!;
  await page.getByRole("link", { name: "Otwórz lokalną bramkę" }).click();
  await expect(
    page.getByRole("heading", { name: "Lokalna bramka demonstracyjna" }),
  ).toBeVisible();
  return attempt;
}
