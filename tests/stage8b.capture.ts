import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { browserSession } from "./admin-fixture";
import {
  addInBrowser,
  checkoutInBrowser,
  sheet,
  chart,
} from "./commerce-fixture";
import {
  gatewayTesting,
  labStaff,
  payThroughBrowser,
  recoverLab,
} from "./gateway-fixture";

test.skip(
  !gatewayTesting,
  "Zrzuty Etapu 8B wymagają wydzielonej bramki laboratoryjnej.",
);
const root = resolve("docs/screenshots/stage-8b");
const widths = [320, 390, 768, 1024, 1440, 1920];
async function widthsCheck(page: Page) {
  await expect(page.locator("h1").first()).toBeVisible();
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  for (const width of widths) {
    await page.setViewportSize({ width, height: 950 });
    await page.evaluate(
      () =>
        new Promise<void>((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => done())),
        ),
    );
    const excess = await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    );
    expect(
      excess,
      `Przewijanie poziome przy ${width}px na ${new URL(page.url()).pathname}`,
    ).toBe(false);
  }
  await page.setViewportSize({ width: 1440, height: 950 });
}
async function save(page: Page, name: string, fullPage = false) {
  await expect(page.locator("h1").first()).toBeVisible();
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.screenshot({
    path: resolve(root, name + ".png"),
    fullPage,
    animations: "disabled",
  });
}

test("24 zrzuty bramki laboratoryjnej, zamówień, diagnostyki i gotowości oraz kontrola responsywności", async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(120000);
  page.setDefaultTimeout(13000);
  await mkdir(root, { recursive: true });
  await page.setViewportSize({ width: 1440, height: 950 });
  const buyer = await labStaff();
  await browserSession(page, buyer);
  await addInBrowser(page);
  await page.goto("/koszyk");
  await widthsCheck(page);
  await save(page, "01-koszyk");
  await page.setViewportSize({ width: 390, height: 844 });
  await save(page, "02-koszyk-mobilny");
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.goto("/zamowienie");
  await widthsCheck(page);
  await save(page, "03-checkout", true);
  await page.setViewportSize({ width: 320, height: 820 });
  await save(page, "04-checkout-320");
  await page.setViewportSize({ width: 1440, height: 950 });
  const id = await checkoutInBrowser(page);
  await expect(
    page.getByRole("heading", { name: "Oczekuje na płatność" }),
  ).toBeVisible();
  await save(page, "05-wybor-metody");
  await page
    .getByRole("button", { name: "Przejdź do lokalnej bramki" })
    .click();
  await expect(page).toHaveURL(/platnosc-laboratoryjna/);
  await expect(
    page.getByRole("heading", { name: "Płatność laboratoryjna" }),
  ).toBeVisible();
  await widthsCheck(page);
  await save(page, "06-przekierowanie-demonstracyjne");
  await page.getByRole("link", { name: "Otwórz lokalną bramkę" }).click();
  await expect(
    page.getByRole("heading", { name: "Lokalna bramka demonstracyjna" }),
  ).toBeVisible();
  await widthsCheck(page);
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Potwierdź płatność testową" }),
  ).toBeFocused();
  await save(page, "07-bramka-local-desktop");
  await page.setViewportSize({ width: 390, height: 844 });
  await save(page, "08-bramka-local-mobilna");
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.getByRole("button", { name: "Zasymuluj odmowę" }).click();
  await expect(
    page.getByRole("heading", { name: "Płatność testowa się nie powiodła" }),
  ).toBeVisible();
  await save(page, "09-platnosc-nieudana");
  await payThroughBrowser(page, true, "Szybki przelew");
  await page
    .getByRole("link", { name: "Wróć do szczegółów zamówienia" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Oczekuje na płatność" }),
  ).toBeVisible();
  await save(page, "10-oczekiwanie-na-potwierdzenie");
  await page.getByRole("link", { name: "Wróć do otwartej próby" }).click();
  await page.getByRole("link", { name: "Otwórz lokalną bramkę" }).click();
  await page
    .getByRole("button", { name: "Potwierdź płatność testową" })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Płatność potwierdzona. Przyznajemy dostęp",
    }),
  ).toBeVisible();
  await save(page, "11-platnosc-potwierdzona");
  await recoverLab();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Możesz już rozpocząć naukę" }),
  ).toBeVisible();
  await save(page, "12-przyznany-dostep");
  await save(page, "13-szczegoly-zamowienia", true);
  await page.goto(`/nauka/${sheet.slug}/cwiczenie`);
  await save(page, "14-nauka-po-zakupie");
  await page.goto("/panel/zamowienia");
  await save(page, "15-historia-zakupow");
  await addInBrowser(page, chart.slug);
  await page.goto("/zamowienie");
  await checkoutInBrowser(page);
  await page
    .getByRole("button", { name: "Przejdź do lokalnej bramki" })
    .click();

  const operator = await labStaff("admin", "Administrator QA");
  const admin = await browser.newPage({
    baseURL,
    viewport: { width: 1440, height: 950 },
  });
  admin.setDefaultTimeout(13000);
  await browserSession(admin, operator);
  await admin.goto("/administracja/platnosci/operator");
  await widthsCheck(admin);
  await save(admin, "16-centrum-operatora", true);
  await admin
    .locator("#notyfikacje")
    .screenshot({ path: resolve(root, "17-diagnostyka-notyfikacji.png") });
  await admin
    .locator("#kolejka")
    .screenshot({ path: resolve(root, "18-uzgadnianie.png") });
  await admin.setViewportSize({ width: 390, height: 844 });
  await save(admin, "19-operator-mobilny", true);
  await admin.setViewportSize({ width: 1440, height: 950 });
  await admin.goto("/administracja/platnosci/limit");
  await widthsCheck(admin);
  await save(admin, "20-monitorowanie-limitu", true);
  await admin.goto("/administracja/platnosci/gotowosc");
  await save(admin, "21-gotowosc-produkcji", true);
  await admin.goto("/administracja/platnosci");
  await save(admin, "22-proby-i-platnosci");
  await admin.goto(`/administracja/zamowienia/${id}`);
  await save(admin, "23-szczegoly-transakcji", true);
  await admin.goto("/administracja/zamowienia?status=review");
  await save(admin, "24-sprawy-do-wyjasnienia");
  await admin.close();
});
