import { createHmac } from "node:crypto";
import { execFileSync } from "node:child_process";
import { expect, type Page } from "@playwright/test";
import { authTesting, verifiedApiUser } from "./supabase-fixture";

export const adminTesting =
  authTesting && process.env.KURSAVIO_TEST_ADMIN === "true";
export type AdminUser = Awaited<ReturnType<typeof verifiedApiUser>>;
type Role = "student" | "editor" | "support" | "admin" | "superadmin";
export function adminSql(sql: string) {
  const container = process.env.KURSAVIO_TEST_LMS_DATABASE_CONTAINER;
  if (
    !adminTesting ||
    !/^(kursavio-e2e-db|supabase_db_kursavio-local)$/.test(container ?? "")
  )
    throw new Error(
      "Operacja testowa wymaga wydzielonego lokalnego PostgreSQL.",
    );
  return execFileSync(
    "docker",
    [
      "--host=unix:///var/run/docker.sock",
      "exec",
      "-i",
      container!,
      "psql",
      "-U",
      "postgres",
      "-X",
      "-Atq",
      "-v",
      "ON_ERROR_STOP=1",
    ],
    { input: sql, encoding: "utf8" },
  ).trim();
}
export async function staff(role: Role, name = "Alicja QA") {
  const user = await verifiedApiUser(name);
  if (!/^[a-f0-9-]{36}$/.test(user.id))
    throw new Error("Nieprawidłowy identyfikator testowy.");
  adminSql(
    `update public.user_roles set role='${role}' where user_id='${user.id}';`,
  );
  return user;
}
export function totp(secret: string) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const values: number[] = [];
  let bits = 0,
    value = 0;
  for (const char of secret.replace(/=+$/, "").toUpperCase()) {
    const n = alphabet.indexOf(char);
    if (n < 0) throw new Error("Nieprawidłowy sekret testowy.");
    value = (value << 5) | n;
    bits += 5;
    if (bits >= 8) {
      values.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  const time = Buffer.alloc(8);
  time.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const digest = createHmac("sha1", Buffer.from(values)).update(time).digest();
  const offset = digest.at(-1)! & 15;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(
    6,
    "0",
  );
}
export async function verifyMfa(user: AdminUser) {
  const response = await user.client.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: "Kontrola Etapu 5",
  });
  expect(response.error).toBeNull();
  const factor = response.data!;
  const verified = await user.client.auth.mfa.challengeAndVerify({
    factorId: factor.id,
    code: totp(factor.totp.secret),
  });
  expect(verified.error).toBeNull();
  return factor;
}
export async function browserSession(page: Page, user: AdminUser) {
  const session = (await user.client.auth.getSession()).data.session;
  if (!session) throw new Error("Test wymaga rzeczywistej sesji Auth.");
  const name =
    "sb-" +
    new URL(
      process.env.KURSAVIO_SUPABASE_URL ?? "http://127.0.0.1:54321",
    ).hostname.split(".")[0] +
    "-auth-token";
  const stored =
    "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url");
  const chunks = stored.match(/.{1,3000}/g) ?? [];
  const origin = new URL(
    process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3100",
  ).origin;
  await page
    .context()
    .addCookies(
      chunks.map((value, index) => ({
        name: chunks.length > 1 ? name + "." + index : name,
        value,
        url: origin,
        httpOnly: true,
        sameSite: "Lax",
      })),
    );
}
export async function adminOpen(page: Page, path: string, title: string) {
  await page.goto("/administracja" + (path ? "/" + path : ""));
  await expect(
    page.getByRole("heading", { name: title, exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Nie udało się odczytać danych.", { exact: false }),
  ).toHaveCount(0);
}
