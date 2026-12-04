import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { browserSession, staff } from "./admin-fixture";
import {
  addInBrowser,
  checkoutInBrowser,
  commerceTesting,
  sheet,
  chart,
  tick,
} from "./commerce-fixture";

test.skip(
  !commerceTesting,
  "Zrzuty Etapu 8A wymagają lokalnego symulatora z danymi syntetycznymi.",
);
const viewports = [320, 390, 768, 1024, 1440, 1920];
const root = resolve("docs/screenshots/stage-8a");

async function verifyWidths(page: Page) {
  for (const width of viewports) {
    await page.setViewportSize({ width, height: 950 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(
      overflow,
      `Poziome przewijanie (${width} px) na ${new URL(page.url()).pathname}`,
    ).toBe(false);
  }
  await page.setViewportSize({ width: 1440, height: 950 });
}
async function save(page: Page, name: string, fullPage = false) {
  await page.locator("h1").first().waitFor();
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.screenshot({
    path: resolve(root, name + ".png"),
    fullPage,
    animations: "disabled",
  });
}

test("24 zrzuty koszyka, checkoutu, nauki i administracji oraz kontrola rozmiarów i klawiatury", async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(150000);
  page.setDefaultTimeout(12000);
  await mkdir(root, { recursive: true });
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.goto("/koszyk");
  await save(page, "04-pusty-koszyk");
  await addInBrowser(page);
  const preview = page
    .getByLabel("Podgląd koszyka. Liczba pozycji: 1")
    .filter({ visible: true });
  await preview.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("link", { name: "Otwórz koszyk" })).toBeVisible();
  await save(page, "03-szybki-podglad");
  await page.keyboard.press("Escape");
  await expect(preview).toBeFocused();
  await page.goto("/koszyk");
  await verifyWidths(page);
  await save(page, "01-koszyk-desktop");
  await page.setViewportSize({ width: 390, height: 844 });
  await save(page, "02-koszyk-mobilny", true);
  await page.setViewportSize({ width: 1440, height: 950 });
  const account = await staff("student", "Kursant testowy");
  await browserSession(page, account);
  const merge = await page.request.post("/api/koszyk", {
    headers: { origin: baseURL! },
    data: { operation: "merge" },
  });
  expect(merge.ok()).toBe(true);
  await page.goto("/zamowienie");
  await expect(
    page.getByRole("heading", { name: "Dane kupującego" }),
  ).toBeVisible();
  await verifyWidths(page);
  await save(page, "05-checkout", true);
  await page
    .getByLabel("Podsumowanie zamówienia")
    .screenshot({ path: resolve(root, "06-podsumowanie.png") });
  await page
    .getByLabel("Potwierdzony adres e-mail")
    .locator("..")
    .locator("..")
    .screenshot({ path: resolve(root, "07-dane-kupujacego.png") });
  await page.locator("#dokumenty-zakupu summary").first().click();
  await page
    .locator("#dokumenty-zakupu")
    .screenshot({ path: resolve(root, "08-dokumenty-i-oswiadczenia.png") });
  await page.setViewportSize({ width: 320, height: 800 });
  await save(page, "23-checkout-320", true);
  await page.setViewportSize({ width: 1440, height: 950 });
  const id = await checkoutInBrowser(page);
  await page.getByRole("button", { name: "Przejdź do symulatora" }).click();
  await verifyWidths(page);
  await save(page, "09-symulator");
  await page.getByRole("button", { name: "Zasymuluj odmowę" }).click();
  await expect(
    page.getByRole("heading", { name: "Płatność testowa się nie powiodła" }),
  ).toBeVisible();
  await save(page, "11-platnosc-nieudana");
  await page.getByRole("button", { name: "Ponów płatność testową" }).click();
  await page.getByText("Scenariusze techniczne").click();
  await page.getByRole("button", { name: "Opóźnij potwierdzenie" }).click();
  await expect(page.getByText(/Symulator zaplanował/)).toBeVisible();
  await save(page, "12-oczekiwanie-na-potwierdzenie");
  await expect
    .poll(
      async () => {
        await tick();
        await page.reload();
        return page
          .getByRole("heading", { name: "Możesz już rozpocząć naukę" })
          .isVisible();
      },
      { timeout: 32000 },
    )
    .toBe(true);
  await save(page, "10-platnosc-potwierdzona");
  await verifyWidths(page);
  await page
    .getByRole("heading", { name: "Produkty i dostęp" })
    .locator("../..")
    .screenshot({ path: resolve(root, "15-przyznany-dostep.png") });
  await save(page, "14-szczegoly-zamowienia", true);
  await page.goto("/panel/zamowienia");
  await save(page, "13-historia-zakupow");
  await page.goto(`/nauka/${sheet.slug}/cwiczenie`);
  await expect(
    page.getByRole("heading", {
      name: "Dane, które można sprawdzić",
      exact: true,
    }),
  ).toBeVisible();
  await save(page, "16-nauka-po-zakupie");
  await addInBrowser(page, chart.slug);
  await page.goto("/zamowienie");
  await checkoutInBrowser(page);

  const operator = await staff("admin", "Administrator QA");
  const admin = await browser.newPage({
    baseURL,
    viewport: { width: 1440, height: 950 },
  });
  await browserSession(admin, operator);
  await admin.goto("/administracja/sprzedaz");
  await expect(
    admin.getByText("Potwierdzone wpłaty", { exact: true }),
  ).toBeVisible();
  await verifyWidths(admin);
  await save(admin, "17-pulpit-sprzedazy", true);
  await admin
    .locator("#gotowosc")
    .screenshot({ path: resolve(root, "21-gotowosc-pierwszych-kursow.png") });
  await admin.setViewportSize({ width: 390, height: 844 });
  await save(admin, "20-administracja-mobilna", true);
  await admin.setViewportSize({ width: 1440, height: 950 });
  await admin.goto("/administracja/zamowienia");
  await verifyWidths(admin);
  await save(admin, "18-lista-zamowien");
  await admin.goto("/administracja/platnosci");
  await save(admin, "19-proby-platnosci");
  await admin.goto(`/administracja/zamowienia/${id}`);
  await save(admin, "22-szczegoly-platnosci-i-zdarzenia", true);
  await admin.setViewportSize({ width: 320, height: 800 });
  await save(admin, "24-zamowienie-administracja-320", true);
  await admin.close();
});
