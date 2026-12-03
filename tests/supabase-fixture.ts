import { randomBytes } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

export const authTesting = process.env.KURSAVIO_TEST_AUTH === "true";
const local = (value: string | undefined) => {
  const url = new URL(value ?? "http://127.0.0.1:54321");
  if (
    url.protocol !== "http:" ||
    !["127.0.0.1", "localhost"].includes(url.hostname)
  )
    throw new Error("Testy kont wymagają osobnego środowiska lokalnego.");
  return url.origin;
};

export function credentials(prefix = "test") {
  return {
    email: `${prefix}-${randomBytes(6).toString("hex")}@example.test`,
    password: makePassword(),
  };
}

export function makePassword() {
  return `K!${randomBytes(18).toString("base64url")}7`;
}

export function api(privileged = false) {
  const key =
    process.env[
      privileged
        ? "KURSAVIO_TEST_SERVICE_KEY"
        : "KURSAVIO_SUPABASE_PUBLISHABLE_KEY"
    ];
  if (!key) throw new Error("Brak lokalnego klucza testowego Supabase.");
  return createClient(local(process.env.KURSAVIO_SUPABASE_URL), key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}

export async function mailLink(email: string, type: string, after = 0) {
  const mailpit = local(
    process.env.KURSAVIO_TEST_MAILPIT_URL || "http://127.0.0.1:54324",
  );
  let link: string | null = null;
  await expect
    .poll(
      async () => {
        const list = (await (
          await fetch(`${mailpit}/api/v1/messages`)
        ).json()) as {
          messages: {
            ID: string;
            Created: string;
            To: { Address: string }[];
          }[];
        };
        for (const header of list.messages.filter(
          (msg) =>
            msg.To.some((recipient) => recipient.Address === email) &&
            new Date(msg.Created).valueOf() >= after,
        )) {
          const body = (await (
            await fetch(
              `${mailpit}/api/v1/message/${encodeURIComponent(header.ID)}`,
            )
          ).json()) as { HTML?: string };
          for (const match of (body.HTML ?? "").matchAll(
            /href="([^"]+#token_hash=[^"]+)"/g,
          )) {
            const candidate = new URL(match[1].replaceAll("&amp;", "&"));
            if (
              candidate.origin !==
              local(process.env.KURSAVIO_AUTH_ORIGIN ?? "http://127.0.0.1:3100")
            )
              continue;
            if (
              candidate.pathname !== "/auth/potwierdzenie" ||
              new URLSearchParams(candidate.hash.slice(1)).get("type") !== type
            )
              continue;
            link = candidate.href;
            return true;
          }
        }
        return false;
      },
      {
        timeout: 20_000,
        message: `Mailpit powinien odebrać wiadomość o typie ${type}`,
      },
    )
    .toBe(true);
  if (!link) throw new Error("Brak odnośnika w lokalnej wiadomości.");
  return link;
}

export async function fillLogin(
  page: Page,
  account: ReturnType<typeof credentials>,
) {
  await page.goto("/logowanie");
  await page.getByLabel("Adres e-mail", { exact: true }).fill(account.email);
  await page.getByLabel("Hasło", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Zaloguj się", exact: true }).click();
}

export async function signUpInBrowser(
  page: Page,
  account: ReturnType<typeof credentials>,
  name: string,
) {
  await page.goto("/rejestracja");
  await page.getByLabel("Imię", { exact: true }).fill(name);
  await page.getByLabel("Adres e-mail", { exact: true }).fill(account.email);
  await page.getByLabel("Hasło", { exact: true }).fill(account.password);
  await page
    .getByLabel("Powtórz hasło", { exact: true })
    .fill(account.password);
  await page.getByRole("checkbox", { name: /Akceptuję/ }).check();
  await page.getByRole("button", { name: "Załóż konto", exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: /otrzymasz wiadomość/ }),
  ).toBeVisible();
}

export async function confirmInBrowser(
  page: Page,
  address: string,
  kind: "signup" | "recovery" | "email_change",
  after = 0,
) {
  await page.goto(await mailLink(address, kind, after));
  const label =
    kind === "recovery" ? "Przejdź do zmiany hasła" : "Potwierdź adres";
  await page.getByRole("button", { name: label }).click();
}

export async function verifiedApiUser(firstName: string) {
  const account = credentials();
  const owner = api(true);
  const documents = await api().rpc("get_legal_documents");
  const terms = documents.data?.find(
    (doc: { kind: string }) => doc.kind === "terms",
  );
  const privacy = documents.data?.find(
    (doc: { kind: string }) => doc.kind === "privacy",
  );
  expect(terms?.version).toBeTruthy();
  expect(privacy?.version).toBeTruthy();
  const adminResult = await owner.auth.admin.createUser({
    ...account,
    email_confirm: true,
    user_metadata: {
      first_name: firstName,
      terms_version: terms.version,
      privacy_version: privacy.version,
      role: "superadmin",
    },
  });
  if (adminResult.error)
    throw new Error(
      `Tworzenie testowego konta nie powiodło się: ${adminResult.error.code ?? adminResult.error.status}`,
    );
  const client = api();
  const result = await client.auth.signInWithPassword(account);
  if (result.error)
    throw new Error(`Logowanie testowe nie powiodło się: ${result.error.code}`);
  return { ...account, id: adminResult.data.user.id, client };
}
