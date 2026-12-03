import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { authTesting, fillLogin, verifiedApiUser } from "./supabase-fixture";

test.skip(
  !authTesting || process.env.KURSAVIO_TEST_LMS !== "true",
  "Zrzuty LMS wymagają rzeczywistej lokalnej bazy z kursami pilotażowymi.",
);
test("osiemnaście widoków LMS w Chromium", async ({ page }) => {
  test.setTimeout(150_000);
  const folder =
    process.env.KURSAVIO_STAGE3_SCREENSHOTS ?? "docs/screenshots/stage-3";
  await mkdir(folder, { recursive: true });
  async function shot(name: string, selector?: string) {
    await expect(page.locator("main h1")).toBeVisible();
    if (selector)
      await page
        .locator(selector)
        .evaluate((element) => element.scrollIntoView({ block: "center" }));
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        [...document.images]
          .filter(
            (img) =>
              img.getBoundingClientRect().top < innerHeight &&
              img.getBoundingClientRect().bottom >= 0,
          )
          .map((img) => img.decode().catch(() => undefined)),
      );
    });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(page.viewportSize()!.width);
    await page.screenshot({
      path: `${folder}/${name}.png`,
      animations: "disabled",
    });
  }
  const account = await verifiedApiUser("Anna");
  const excel = "/nauka/pilot-budzet-excel";
  const first = `${excel}/zacznij-od-tabeli`;
  const sum = `${excel}/policz-sume`;
  const workshop = "/nauka/pilot-warsztat-promptow/warsztat-cztery-czesci";
  const enroll = await account.client.rpc("lms_enroll_free", {
    course_slug: "pilot-budzet-excel",
  });
  expect(enroll.data).toBe(true);
  expect(
    (
      await account.client.rpc("lms_enroll_free", {
        course_slug: "pilot-warsztat-promptow",
      })
    ).data,
  ).toBe(true);
  await page.setViewportSize({ width: 1440, height: 950 });
  await fillLogin(page, account);
  await expect(page).toHaveURL(/\/panel$/);
  await page.goto(first);
  await shot("04-srodowisko-lms");
  await shot("06-lekcja-z-ilustracja", ".lms-figure");
  await page
    .getByRole("button", { name: "Ukończ lekcję", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Lekcja ukończona" }),
  ).toBeVisible();
  await shot("13-ukonczenie-materialu", ".lms-completion");
  await page
    .getByLabel("Prywatna notatka")
    .fill("Po sprawdzeniu kwot porównam odchylenia z następnym miesiącem.");
  await expect(
    page.getByText("Zapisano na koncie", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Zakładka", exact: true }).click();
  await page
    .getByRole("button", { name: "Dodaj zakładkę", exact: true })
    .click();
  await expect(page.getByText("Dodano do zakładek.")).toBeVisible();
  await page.getByRole("button", { name: "Materiały", exact: true }).click();
  await page.getByRole("button", { name: "Otwórz PDF" }).click();
  await expect(
    page.getByRole("dialog", { name: /Podręcznik/ }).locator("canvas"),
  ).toBeVisible({ timeout: 25_000 });
  await shot("10-czytnik-pdf");
  await page.getByRole("button", { name: "Wróć do lekcji" }).click();
  await page.goto(`${excel}/sprawdz-wyniki`);
  await shot("05-lekcja-tekstowa");
  await page.goto(sum);
  await page.getByRole("button", { name: "Oblicz" }).click();
  await expect(page.locator(".lms-formula-result")).toContainText(
    /1440|1\s440/,
  );
  await shot("07-interaktywny-arkusz", ".lms-workshop");
  await page.getByRole("radio", { name: /SUMA\(C2:C5\)/ }).check();
  await page.getByRole("button", { name: "Sprawdź odpowiedź" }).click();
  await expect(
    page.getByText("Poprawna odpowiedź", { exact: true }),
  ).toBeVisible();
  await shot("09-cwiczenie-interaktywne", ".lms-exercise");
  await page.goto(workshop);
  await page.getByLabel("Format odpowiedzi").selectOption("1");
  await shot("08-warsztat-promptow", ".lms-workshop");
  await page.getByRole("button", { name: "Tryb ciemny" }).click();
  await expect(page.locator(".lms-workspace")).toHaveClass(/lms-dark/);
  await shot("14-tryb-ciemny");
  await page.getByRole("button", { name: "Tryb ciemny" }).click();
  await page.getByRole("button", { name: "Tryb skupienia" }).click();
  await expect(page.locator(".lms-workspace")).toHaveClass(/lms-focus/);
  await shot("15-tryb-skupienia");
  await page.goto("/panel");
  await shot("01-pulpit-kursanta");
  await page.goto("/panel/kursy");
  await shot("02-moje-kursy");
  await page.goto("/panel/kursy?stan=w-trakcie");
  await shot("03-kontynuowanie-nauki");
  await page.goto("/panel/notatki");
  await expect(page.getByText(/porównam odchylenia/)).toBeVisible();
  await shot("11-notatki");
  await page.goto("/panel/zakladki");
  await expect(
    page.getByRole("heading", { name: "Zacznij od czytelnej tabeli" }),
  ).toBeVisible();
  await shot("12-zakladki");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(first);
  await shot("16-mobilny-panel");
  await page.getByRole("button", { name: "Otwórz program kursu" }).click();
  await expect(
    page.getByRole("dialog", { name: "Program kursu" }),
  ).toBeVisible();
  await page.screenshot({
    path: `${folder}/17-mobilne-menu.png`,
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Zamknij program kursu" }).click();
  await page.getByRole("link", { name: "Przejdź do narzędzi lekcji" }).click();
  await page.getByRole("button", { name: "Materiały", exact: true }).click();
  await page.getByRole("button", { name: "Otwórz PDF" }).click();
  await expect(
    page.getByRole("dialog", { name: /Podręcznik/ }).locator("canvas"),
  ).toBeVisible({ timeout: 25_000 });
  await page.screenshot({
    path: `${folder}/18-mobilny-czytnik-pdf.png`,
    animations: "disabled",
  });
});
