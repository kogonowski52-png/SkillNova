import { mkdir, readFile, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";
import {
  adminSql,
  adminTesting,
  browserSession,
  staff,
  verifyMfa,
} from "./admin-fixture";

const studio = "/administracja/studio";
test.skip(
  !adminTesting || !process.env.KURSAVIO_STUDIO_CAPTURE,
  "Zrzuty wymagają lokalnych paczek QA i workera.",
);
test("28 zrzutów Studia oraz kontrola sześciu szerokości", async ({
  page,
}, testInfo) => {
  test.setTimeout(240000);
  const out = "docs/screenshots/stage-6";
  await mkdir(out, { recursive: true });
  await page.setViewportSize({ width: 1440, height: 1000 });
  const owner = await staff("superadmin", "Alicja QA");
  await verifyMfa(owner);
  await browserSession(page, owner);
  const unique = randomUUID().slice(0, 8);
  const course = await owner.client.rpc("studio_write", {
    operation: "create",
    payload: {
      title: "Warsztat demonstracyjny · tabele w praktyce",
      slug: "studio-zrzuty-" + unique,
      category: "excel",
      subject: "Arkusze i formuły",
      level: "podstawowy",
      template: "mini",
    },
  });
  expect(course.error).toBeNull();
  const id = String(course.data.id),
    version = String(course.data.version),
    lesson = "przyklad-raportu";
  const created = await owner.client.rpc("studio_write", {
    operation: "lesson",
    payload: {
      course: id,
      version,
      module: 1,
      revision: course.data.revision,
      title: "Przykład raportu",
      slug: lesson,
    },
  });
  expect(created.error).toBeNull();
  const content = {
    version: 1,
    goals: ["Zestaw wydatki przykładowego zespołu i opisz wniosek."],
    blocks: [
      {
        type: "paragraph",
        text: "Przykład demonstracyjny. Dwa zespoły prowadzą niezależne zestawienia kosztów. Przygotujemy wspólny raport za marzec.",
      },
      {
        type: "table",
        caption: "Miesięczne wydatki · przykład",
        columns: ["Zespół", "Koszt", "Limit"],
        rows: [
          ["Alfa", "145 zł", "150 zł"],
          ["Beta", "80 zł", "100 zł"],
        ],
      },
      {
        type: "diagram",
        title: "Od rejestru do raportu",
        nodes: ["Zbierz dane", "Uzgodnij sumy", "Przekaż raport"],
      },
      { type: "formula", text: "=SUMA(B2:B3)" },
      {
        type: "exercise",
        exercise: {
          mode: "single",
          question: "Która kolumna określa plan?",
          options: ["Koszt", "Limit"],
          answer: [1],
          explanation: "Limit oznacza ustaloną kwotę planu.",
        },
      },
      {
        type: "task",
        title: "Próba samodzielna",
        text: "Dodaj kwoty obu zespołów. Uzgodnij wynik z łącznym limitem.",
      },
    ],
  };
  const save = (revision: number, title: string) =>
    owner.client.rpc("studio_write", {
      operation: "save",
      payload: {
        course: id,
        version,
        lesson,
        revision,
        title,
        minutes: 12,
        format: "practice",
        required: true,
        content,
      },
    });
  const first = await save(0, "Przykład raportu");
  expect(first.error).toBeNull();
  const second = await save(
    first.data.revision,
    "Przykład raportu · dane demonstracyjne",
  );
  expect(second.error).toBeNull();
  const path = (name = "") =>
    studio + "/" + id + (name ? "/" + name : "") + "?wersja=" + version;
  const excel = (name: string) => studio + "/SN-016/" + name + "?wersja=0.2.0";
  const open = async (route: string, expected: string | RegExp) => {
    await page.goto(route, { waitUntil: "domcontentloaded", timeout: 20000 });
    await expect(
      page.getByRole("heading", { name: expected }).first(),
    ).toBeVisible();
  };
  const capture = async (name: string, fullPage = false) => {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: out + "/" + name + ".png",
      fullPage,
      animations: "disabled",
      caret: "hide",
      timeout: 12000,
    });
  };
  const editor = path("lekcje/" + lesson);
  if (!process.env.KURSAVIO_STUDIO_CAPTURE_TAIL) {
    await open(studio, "Kursavio Studio");
    await capture("01-pulpit");
    await open(studio + "?widok=tablica", "Kursavio Studio");
    await capture("02-tablica");
    await open(studio + "/nowy", /kurs/i);
    await capture("03-kreator");
    await open(path("program"), "Struktura programu");
    await capture("04-program");
    await open(editor, "Edytor lekcji");
    await capture("05-edytor-lekcji");
    const add = page.getByRole("button", { name: "Dodaj blok", exact: true });
    const menu = page.getByRole("dialog", { name: "Menu bloków" });
    await expect(async () => {
      if (!(await menu.isVisible())) await add.click();
      await expect(menu).toBeVisible({ timeout: 1500 });
    }).toPass({ timeout: 9000 });
    await expect(menu.getByText("33 typy treści")).toBeVisible();
    await capture("06-menu-blokow");
    await menu.getByRole("button", { name: "Zamknij menu bloków" }).click();
    for (const [label, name] of [
      ["Tabela", "07-tabela"],
      ["Diagram", "08-diagram"],
      ["Ćwiczenie interaktywne", "09-cwiczenie"],
      ["Formuła Excel", "10-formula"],
    ]) {
      const block = page
        .getByRole("button", { name: new RegExp(label + "$") })
        .first();
      await block.click();
      await block.scrollIntoViewIfNeeded();
      await capture(name);
    }
    await open(path("materialy"), "Materiały robocze i edukacyjne");
    await page.getByRole("button", { name: "Prześlij plik" }).click();
    await capture("11-edytor-materialow");
    await open(editor, "Edytor lekcji");
    await page.getByRole("button", { name: "Podgląd", exact: true }).click();
    await expect(
      page.getByRole("region", { name: "Podgląd dokumentu" }),
    ).toBeVisible();
    await capture("12-podglad");
    await page.getByRole("button", { name: /^Telefon$/i }).click();
    await capture("13-podglad-telefon");
    await open(editor, "Edytor lekcji");
    await page.getByRole("button", { name: "Porównaj rewizje" }).click();
    await capture("14-rewizje");
    await open(path("podrecznik"), "Generator podręcznika");
    await capture("15-generator-pdf");
    const revision = (
      await owner.client.rpc("studio_read", {
        section: "course",
        filters: { course: id, version },
      })
    ).data.version.studio_revision;
    const queued = await owner.client.rpc("studio_jobs_write", {
      operation: "handbook",
      payload: {
        course: id,
        version,
        revision,
        template: "emerald",
        solutions: true,
      },
    });
    expect(queued.error).toBeNull();
    const pdf = page.getByRole("link", { name: "Podgląd PDF" }).first();
    await expect
      .poll(
        async () => {
          await page.reload({ waitUntil: "domcontentloaded", timeout: 12000 });
          return pdf.count();
        },
        { timeout: 65000, intervals: [1000, 2000, 3000] },
      )
      .toBeGreaterThan(0);
    const reply = await page.request.get((await pdf.getAttribute("href"))!);
    expect(reply.status()).toBe(200);
    const original = testInfo.outputPath("podrecznik-demo.pdf"),
      printed = testInfo.outputPath("podrecznik-demo");
    await writeFile(original, await reply.body(), { mode: 0o600 });
    execFileSync("pdftoppm", [
      "-singlefile",
      "-r",
      "110",
      "-png",
      original,
      printed,
    ]);
    const image = await readFile(printed + ".png");
    const viewer = await page.context().newPage();
    await viewer.setViewportSize({ width: 1100, height: 1150 });
    const previewUrl = new URL("/__studio-qa/pdf-page.png", page.url()).href;
    await viewer.route(previewUrl, (route) =>
      route.fulfill({ contentType: "image/png", body: image }),
    );
    await viewer.goto(previewUrl);
    await viewer.screenshot({ path: out + "/16-podglad-pdf.png" });
    await viewer.close();
    await open(studio + "/import", /import/i);
    await capture("17-import");
    const dir = process.env.KURSAVIO_STUDIO_PRIVATE_QA_DIR!;
    await page.locator("input[type=file]").setInputFiles([
      {
        name: "ChatGPT-od-podstaw.zip",
        mimeType: "application/zip",
        buffer: await readFile(dir + "/ChatGPT-od-podstaw.zip"),
      },
      {
        name: "nieprawidlowy.zip",
        mimeType: "application/zip",
        buffer: Buffer.from("Niespójne archiwum QA"),
      },
    ]);
    await page.getByRole("button", { name: "Sprawdź paczki" }).click();
    const report = page.getByRole("link", { name: "Otwórz raport próbny" });
    await expect(report).toBeVisible();
    await expect(
      page.getByRole("alert").filter({ hasText: /Nieprawidłowy katalog ZIP/i }),
    ).toBeVisible();
    const reportPath = (await report.getAttribute("href"))!;
    await capture("20-raport-bledow");
    await open(reportPath, "Raport próbny importu");
    await capture("18-raport-probny");
    await open(studio + "/import", "Kolejka importów");
    await capture("19-kolejka");
    await open(path("jakosc"), "Kontrola poszczególnych lekcji");
    await capture("21-kontrola-jakosci");
    await open(path("recenzja"), /Recenzj/);
    await capture("22-recenzja");
    await open(excel("program"), "Struktura programu");
    await capture("23-program-excel", true);
  }
  await open(excel("lekcje/interfejs"), "Edytor lekcji");
  await capture("24-lekcja-excel");
  await open(excel("materialy"), "Materiały robocze i edukacyjne");
  await capture("25-materialy-excel");
  await open(excel("egzaminy"), "Quizy i egzamin kursu");
  await capture("26-egzamin");
  await open(studio, "Kursavio Studio");
  await page.getByRole("button", { name: "Włącz tryb ciemny" }).click();
  await expect(page.locator("[data-admin-theme=dark]")).toBeVisible();
  await capture("27-tryb-ciemny");
  await page.getByRole("button", { name: "Włącz tryb jasny" }).click();
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of [studio, editor, path("program")]) {
      await page.goto(route);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width + 2);
    }
  }
  await page.setViewportSize({ width: 390, height: 850 });
  await open(studio, "Kursavio Studio");
  await capture("28-mobilne-studio", true);
  expect(
    adminSql(
      "select count(*) from public.courses where id='" +
        id +
        "' and status<>'published';",
    ),
  ).toBe("1");
});
