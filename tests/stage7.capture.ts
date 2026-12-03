import { mkdir, readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";
import {
  adminTesting,
  browserSession,
  staff,
  verifyMfa,
} from "./admin-fixture";

const privateDir = process.env.KURSAVIO_STAGE7_PRIVATE_DIR;
test.skip(
  !adminTesting || !privateDir,
  "Ujęcia Etapu 7 wymagają lokalnych szkiców i prywatnego katalogu.",
);

const studio = "/administracja/studio";
const editions = [
  ["SN-016", "0.2.3", "excel-od-podstaw", "interfejs"],
  ["SN-017", "0.2.1", "excel-sredniozaawansowany", "ziarno-danych"],
  ["SN-019", "0.2.1", "formuly-i-funkcje-excel", "adresy-priorytety"],
  ["SN-020", "0.2.1", "tabele-przestawne", "pierwsza-tabela"],
] as const;

test("Chromium rejestruje prywatne szkice i demonstracyjne widoki produkcji", async ({
  page,
}) => {
  test.setTimeout(180000);
  const publisher = await staff("superadmin", "Alicja QA");
  await verifyMfa(publisher);
  await browserSession(page, publisher);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await mkdir("docs/screenshots/stage-7a.1", { recursive: true });
  const destination = privateDir + "/zrzuty";
  await mkdir(destination, { recursive: true, mode: 0o700 });
  const open = async (path: string, heading: string | RegExp) => {
    await page.goto(path, { waitUntil: "domcontentloaded", timeout: 25000 });
    await expect(
      page.getByRole("heading", { name: heading }).first(),
    ).toBeVisible();
    await expect(
      page.getByText("Nie udało się odczytać danych.", { exact: false }),
    ).toHaveCount(0);
  };
  const capture = (file: string) =>
    page.screenshot({
      path: file,
      animations: "disabled",
      caret: "hide",
      timeout: 12000,
    });
  await open(studio + "/narzedzia", "Generatory materiałów");
  await capture("docs/screenshots/stage-7a.1/01-generatory-materialow.png");
  await open(studio + "/produkcja", "Raport produkcji");
  await capture(destination + "/raport-kategorii.png");
  await open(studio + "/import", "Import kursów");
  await capture(destination + "/worker-i-kolejka.png");
  for (const [id, version, slug, lesson] of editions) {
    const path = (section: string) =>
      studio + "/" + id + "/" + section + "?wersja=" + version;
    await open(path("program"), "Struktura programu");
    await capture(destination + "/" + id + "-program.png");
    await open(path("lekcje/" + lesson), "Edytor lekcji");
    const toggle = page.getByRole("button", { name: "Podgląd", exact: true });
    const preview = page.getByRole("region", { name: "Podgląd dokumentu" });
    await expect(async () => {
      if (!(await preview.isVisible())) await toggle.click();
      await expect(preview).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 12000 });
    await capture(destination + "/" + id + "-lekcja.png");
    const illustration = preview.locator("figure.lms-figure").first();
    if (await illustration.isVisible()) {
      await illustration.scrollIntoViewIfNeeded();
      await illustration.screenshot({
        path: destination + "/" + id + "-ilustracja.png",
        animations: "disabled",
      });
    }
    const phone = page.getByRole("button", { name: "Telefon", exact: true });
    await phone.click();
    await page.setViewportSize({ width: 390, height: 850 });
    await preview.scrollIntoViewIfNeeded();
    await capture(destination + "/" + id + "-telefon.png");
    const exercise = preview.locator(".lms-exercise").first();
    if (await exercise.isVisible()) {
      await exercise.scrollIntoViewIfNeeded();
      await exercise.screenshot({
        path: destination + "/" + id + "-cwiczenie.png",
        animations: "disabled",
      });
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    await open(path("materialy"), "Materiały robocze i edukacyjne");
    await capture(destination + "/" + id + "-materialy.png");
    await open(path("egzaminy"), "Quizy i egzamin kursu");
    await capture(destination + "/" + id + "-egzamin.png");
    await open(path("podrecznik"), "Generator podręcznika");
    await capture(destination + "/" + id + "-podrecznik.png");
    await open("/kursy/" + slug, /Excel|Tabele przestawne/);
    await capture(destination + "/" + id + "-zapowiedz.png");
    const imagePath = privateDir + "/" + id + "/kontrola-pdf/strona-01.png";
    const pdfCover = await readFile(imagePath);
    const viewer = await page.context().newPage();
    await viewer.setViewportSize({ width: 900, height: 1050 });
    const url = new URL("/__kursavio-qa/strona.pdf.png", page.url()).href;
    await viewer.route(url, (route) =>
      route.fulfill({ contentType: "image/png", body: pdfCover }),
    );
    await viewer.goto(url);
    await viewer.screenshot({
      path: destination + "/" + id + "-okladka-pdf.png",
    });
    await viewer.setViewportSize({ width: 1440, height: 1050 });
    const worksheet = await readFile(
      privateDir + "/" + id + "/podglad-arkusza.html",
    );
    const worksheetUrl = new URL("/__kursavio-qa/arkusz.html", page.url()).href;
    await viewer.route(worksheetUrl, (route) =>
      route.fulfill({ contentType: "text/html; charset=utf-8", body: worksheet }),
    );
    await viewer.goto(worksheetUrl);
    await viewer.screenshot({ path: destination + "/" + id + "-arkusz.png" });
    await viewer.close();
  }
  await open(
    studio + "/SN-020/jakosc?wersja=0.2.1",
    "Kontrola poszczególnych lekcji",
  );
  await capture(destination + "/gotowosc-tabele-przestawne.png");
  await page.getByRole("button", { name: "Włącz tryb ciemny" }).click();
  await expect(page.locator("[data-admin-theme=dark]")).toBeVisible();
  await capture(destination + "/gotowosc-tryb-ciemny.png");
});
