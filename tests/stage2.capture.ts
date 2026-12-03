import { mkdir } from "node:fs/promises";
import { test, expect } from "@playwright/test";
import {
  authTesting,
  confirmInBrowser,
  credentials,
  fillLogin,
  verifiedApiUser,
} from "./supabase-fixture";

test.skip(
  !authTesting,
  "Zrzuty konta wymagają rzeczywistego lokalnego Supabase.",
);
test("jedenaście widoków Etapu 2", async ({ page }) => {
  test.setTimeout(100_000);
  const folder =
    process.env.KURSAVIO_STAGE2_SCREENSHOTS ?? "docs/screenshots/stage-2";
  await mkdir(folder, { recursive: true });
  const image = async (name: string, fullPage = false) => {
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(page.viewportSize()!.width);
    await page.evaluate(async (full) => {
      if (full) for (const img of document.images) img.loading = "eager";
      await document.fonts.ready;
      await Promise.all(
        [...document.images]
          .filter(
            (img) =>
              full ||
              img.loading !== "lazy" ||
              img.getBoundingClientRect().top < innerHeight,
          )
          .map((img) => img.decode()),
      );
    }, fullPage);
    await page.screenshot({
      path: `${folder}/${name}.png`,
      fullPage,
      animations: "disabled",
    });
  };
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/logowanie");
  await image("logowanie");
  await page.goto("/rejestracja");
  await expect(
    page.getByRole("button", { name: "Załóż konto", exact: true }),
  ).toBeEnabled();
  await image("rejestracja", true);
  await page.goto("/kursy");
  await expect(page.getByRole("heading", { name: "Wyniki 101" })).toBeVisible();
  await image("katalog-po-migracji");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/logowanie");
  await image("logowanie-mobile");
  await page.setViewportSize({ width: 1440, height: 900 });

  const account = await verifiedApiUser("Anna");
  await fillLogin(page, account);
  await expect(page).toHaveURL(/\/panel$/);
  await image("pulpit");
  await page.getByLabel("Otwórz menu konta").click();
  await expect(
    page.getByRole("navigation", { name: "Nawigacja profilu" }),
  ).toBeVisible();
  await image("nawigacja");
  await page.goto("/panel/ustawienia");
  await image("ustawienia", true);
  await page.goto("/panel/kursy");
  await expect(
    page.getByRole("heading", { name: "Nie masz jeszcze kursów" }),
  ).toBeVisible();
  await image("moje-kursy");
  await page.goto("/kursy");
  await page
    .getByRole("button", { name: "Ulubione: Excel od podstaw" })
    .click();
  await expect(
    page.getByRole("button", { name: "Ulubione: Excel od podstaw" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.goto("/ulubione");
  await expect(
    page.getByRole("link", { name: "Excel od podstaw", exact: true }),
  ).toBeVisible();
  await image("ulubione");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/panel");
  await image("pulpit-mobile");
  await page.setViewportSize({ width: 320, height: 800 });
  for (const route of [
    "/panel",
    "/panel/ustawienia",
    "/logowanie",
    "/rejestracja",
  ]) {
    await page.goto(route);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
  }
  await page.setViewportSize({ width: 1440, height: 900 });

  const reset = credentials("unused");
  // Only the test account created above receives the recovery message.
  await page.goto("/zapomniane-haslo");
  await page.getByLabel("Adres e-mail").fill(account.email);
  await page.getByRole("button", { name: "Wyślij wiadomość" }).click();
  await expect(page.getByText(/otrzymasz wiadomość/)).toBeVisible();
  await confirmInBrowser(page, account.email, "recovery");
  await expect(page).toHaveURL(/\/reset-hasla$/);
  await expect(page.getByLabel("Nowe hasło", { exact: true })).toBeEnabled();
  await image("reset-hasla");
  await page.getByLabel("Nowe hasło", { exact: true }).fill(reset.password);
  await page.getByLabel("Powtórz hasło", { exact: true }).fill(reset.password);
  await page.getByRole("button", { name: "Ustaw nowe hasło" }).click();
  await expect(page).toHaveURL(/\/logowanie\?haslo=zmienione$/);
});
