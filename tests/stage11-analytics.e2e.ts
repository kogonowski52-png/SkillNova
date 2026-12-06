import { expect, test } from "@playwright/test";
import {
  adminSql,
  adminTesting,
  browserSession,
  staff,
  verifyMfa,
} from "./admin-fixture";

const enabled = adminTesting && process.env.KURSAVIO_ANALYTICS_MODE === "local";
test.skip(
  !enabled,
  "Wymagany działający lokalny Supabase i odbiornik testowy.",
);

test("lokalny odbiornik respektuje zgodę, a raport wymaga MFA", async ({
  page,
}) => {
  const count = () =>
    Number(
      adminSql(
        "select count(*) from app_private.analytics_local_events where path='/kursy' and event='view_item_list'",
      ),
    );
  const initial = count();
  const external: string[] = [];
  page.on("request", (request) => {
    const { hostname } = new URL(request.url());
    if (hostname !== "127.0.0.1") external.push(hostname);
  });
  await page.goto("/kursy");
  await expect(
    page.getByRole("heading", { name: "Kursy online" }),
  ).toBeVisible();
  expect(count()).toBe(initial);

  await page.getByRole("button", { name: "Dostosuj ustawienia" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("checkbox", { name: /Analityka/ }).check();
  await dialog.getByRole("button", { name: "Zapisz ustawienia" }).click();
  await expect.poll(count).toBe(initial + 1);
  const links = await page.context().cookies();
  const visit = links.find((item) => item.name === "kursavio-analytics-visit");
  if (!visit || !/^[0-9a-f-]{36}$/.test(visit.value))
    throw new Error("Brak losowego identyfikatora wizyty.");
  expect(visit.httpOnly).toBe(true);
  await page.locator('a[data-analytics-selection="item"]').first().click();
  await expect(page).toHaveURL(/\/kursy\/[a-z0-9-]+$/);
  await expect
    .poll(() =>
      adminSql(
        `select count(*) from app_private.analytics_local_events where visit_id='${visit.value}' and event='select_item'`,
      ),
    )
    .toBe("1");

  await page.getByRole("button", { name: "Preferencje prywatności" }).click();
  await dialog.getByRole("button", { name: "Odrzuć opcjonalne" }).click();
  await expect(dialog).not.toBeVisible();
  await page.goto("/kursy");
  await expect(
    page.getByRole("heading", { name: "Kursy online" }),
  ).toBeVisible();
  expect(count()).toBe(initial + 1);
  expect(external).toEqual([]);

  const operator = await staff("admin");
  await browserSession(page, operator);
  await page.goto("/administracja/analityka");
  await expect(
    page.getByRole("heading", { name: "Dostęp do raportu" }),
  ).toBeVisible();
  await verifyMfa(operator);
  await page.context().clearCookies({ name: /^sb-.*-auth-token(?:\.\d+)?$/ });
  await browserSession(page, operator);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Etapy ścieżki do zakupu" }),
  ).toBeVisible();
  await expect(
    page.getByRole("cell", { name: "Otwarcia katalogu" }),
  ).toBeVisible();
});

test("galeria administracji korzysta z uprawnień i rzeczywistych danych", async ({
  page,
}) => {
  test.skip(
    !["1", "11.1"].includes(process.env.KURSAVIO_STAGE11_SCREENSHOTS ?? ""),
    "Opcjonalna galeria odbiorcza.",
  );
  const root =
    process.env.KURSAVIO_STAGE11_SCREENSHOTS === "11.1"
      ? "docs/screenshots/stage-11.1"
      : "docs/screenshots/stage-11";
  const operator = await staff("admin");
  await verifyMfa(operator);
  await browserSession(page, operator);
  await page.setViewportSize({ width: 1440, height: 980 });
  await page.goto("/administracja/seo");
  await expect(
    page.getByRole("heading", { name: "Centrum SEO" }),
  ).toBeVisible();
  await page.screenshot({ path: `${root}/1440-centrum-seo.png` });
  await page.getByRole("button", { name: "Dodaj wpis SEO" }).click();
  await page.screenshot({ path: `${root}/1440-edycja-metadanych.png` });
  await page.goto("/administracja/blog");
  await expect(
    page.getByText("Jak zacząć naukę Excela od podstaw?"),
  ).toBeVisible();
  await page.screenshot({ path: `${root}/1440-cms-szkice.png` });
  await page.goto("/administracja/analityka");
  await expect(
    page.getByRole("heading", { name: "Analityka", exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: `${root}/1440-analityka.png` });
  await page
    .getByRole("heading", { name: "Etapy ścieżki do zakupu" })
    .scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${root}/1440-lejek-analityka.png` });
  await page.getByRole("button", { name: "Włącz tryb ciemny" }).click();
  await expect(page.locator('[data-admin-theme="dark"]')).toBeVisible();
  await page.screenshot({ path: `${root}/1440-analityka-ciemna.png` });
});
