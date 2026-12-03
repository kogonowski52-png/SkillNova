import { mkdir } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";
import {
  adminOpen,
  adminTesting,
  browserSession,
  staff,
  verifyMfa,
} from "./admin-fixture";

test.skip(
  !adminTesting,
  "Zrzuty Etapu 5 wymagają rzeczywistej lokalnej administracji.",
);
test("trzydzieści widoków administracji w Chromium", async ({ page }) => {
  test.setTimeout(240000);
  const owner = await staff("superadmin", "Alicja QA");
  const editor = await staff("editor", "Marta QA");
  await Promise.all([verifyMfa(owner), verifyMfa(editor)]);
  await browserSession(page, owner);
  const bank = await editor.client.rpc("admin_assessments_update", {
    operation: "bank",
    payload: {
      title: "Bank demonstracyjny " + randomUUID().slice(0, 6),
      course: "SN-901",
      version: "1.0.0",
    },
  });
  expect(bank.error).toBeNull();
  const question = await editor.client.rpc("admin_assessments_update", {
    operation: "question",
    payload: {
      bank: bank.data.id,
      question: {
        code: "demonstracja-edytora",
        edition: 1,
        module: 1,
        topic: "Obliczenia kontrolne",
        objective: "Odczytuje oznaczenie komórki",
        difficulty: 1,
        points: 1,
        kind: "single",
        prompt: "Który zapis jest adresem komórki arkusza?",
        data: {
          context: {
            kind: "scenario",
            title: "Przykład redakcyjny",
            text: "W przykładowym arkuszu etykiety są w kolumnie A, a wartości w kolumnie B.",
          },
        },
        choices: [
          { id: "a", text: "B2" },
          { id: "b", text: "2B" },
          { id: "c", text: "kolumna-wiersz" },
        ],
        correct: "a",
        explanation:
          "Adres zaczyna się od oznaczenia kolumny, po którym występuje numer wiersza.",
        quality: "draft",
        published: false,
      },
    },
  });
  expect(question.error).toBeNull();
  const exams = await owner.client.rpc("admin_assessments", {
    section: "exams",
    filters: { course: "SN-901" },
  });
  expect(exams.error).toBeNull();
  const exam = exams.data.rows.find(
    (row: { current: boolean; kind: string }) =>
      row.current && row.kind === "final",
  );
  expect(exam).toBeTruthy();
  const output =
    process.env.KURSAVIO_STAGE5_SCREENSHOTS ?? "docs/screenshots/stage-5";
  await mkdir(output, { recursive: true });
  await page.setViewportSize({ width: 1440, height: 1000 });
  async function shot(filename: string) {
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        [...document.images]
          .filter((image) => image.getBoundingClientRect().top < innerHeight)
          .map((image) => image.decode().catch(() => undefined)),
      );
    });
    await page.screenshot({
      path: output + "/" + filename + ".png",
      animations: "disabled",
    });
  }
  async function capture(file: string, path: string, heading: string) {
    await adminOpen(page, path, heading);
    await shot(file);
  }
  await capture("01-pulpit", "", "Pulpit administratora");
  await capture("02-lista-100-kursow", "kursy?status=coming_soon", "Kursy");
  await expect(page.getByText("1–25 z 100")).toBeVisible();
  await capture("03-szczegoly-kursu", "kursy/SN-001", "ChatGPT od podstaw");
  await capture("04-gotowosc-katalogu", "gotowosc", "Gotowość katalogu");
  await capture(
    "05-edycja-kursu",
    "kursy/SN-001?tab=edycja",
    "ChatGPT od podstaw",
  );
  await capture("06-kategorie", "kategorie", "Kategorie");
  await capture("07-materialy", "materialy", "Biblioteka materiałów");
  await page
    .getByRole("button", { name: "Prześlij plik", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Prześlij materiał edukacyjny" }),
  ).toBeVisible();
  await shot("08-przesylanie-pliku");
  await capture(
    "09-bank-pytan",
    "banki-pytan/" + bank.data.id,
    bank.data.title ??
      (
        await owner.client.rpc("admin_assessments", {
          section: "bank",
          filters: { id: bank.data.id },
        })
      ).data.bank.title,
  );
  await adminOpen(page, "pytania/" + question.data.id, "Edycja pytania");
  await page.getByRole("button", { name: "Otwórz klucz odpowiedzi" }).click();
  await expect(
    page.getByRole("textbox", { name: "Prawidłowa odpowiedź" }),
  ).toHaveValue("a");
  await shot("10-edycja-pytania");
  await capture("11-konfiguracja-egzaminu", "egzaminy/" + exam.id, exam.title);
  await capture(
    "12-raport-wynikow",
    "egzaminy/" + exam.id + "?tab=wyniki",
    exam.title,
  );
  await capture("13-certyfikaty", "certyfikaty", "Certyfikaty");
  await capture("14-uzytkownicy", "uzytkownicy?q=example.test", "Użytkownicy");
  await capture(
    "15-szczegoly-uzytkownika",
    "uzytkownicy/" + editor.id,
    "Marta QA",
  );
  await capture("16-dostepy", "dostepy", "Dostępy do kursów");
  await capture("17-cennik", "cennik", "Cennik");
  await capture("18-pakiety", "pakiety", "Pakiety");
  await capture("19-sciezki", "sciezki", "Ścieżki zawodowe");
  await capture("20-cms", "cms", "Strona główna i CMS");
  await capture("21-blog", "blog", "Blog edukacyjny");
  await capture("22-seo", "seo", "Centrum SEO");
  await capture("23-zgloszenia", "zgloszenia", "Obsługa zgłoszeń");
  await capture("24-dokumenty", "dokumenty", "Dokumenty prawne");
  await capture("25-audyt", "audyt", "Dziennik audytowy");
  await capture("26-ustawienia", "ustawienia", "Ustawienia");
  await capture("27-system", "system", "Stan systemu");
  await adminOpen(page, "", "Pulpit administratora");
  await page.getByRole("button", { name: "Włącz tryb ciemny" }).click();
  await shot("28-tryb-ciemny");
  await page.getByRole("button", { name: "Włącz tryb jasny" }).click();
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: width < 700 ? 844 : 1000 });
    for (const [path, title] of [
      ["", "Pulpit administratora"],
      ["kursy", "Kursy"],
      ["kursy/SN-001?tab=edycja", "ChatGPT od podstaw"],
      ["materialy", "Biblioteka materiałów"],
    ]) {
      await adminOpen(page, path, title);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width + 1);
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await capture("29-mobilny-pulpit", "", "Pulpit administratora");
  await page.getByRole("button", { name: "Otwórz menu" }).click();
  await expect(
    page.getByRole("dialog", { name: "Menu administracji" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("dialog", { name: "Menu administracji" }),
  ).not.toBeVisible();
  await capture("30-mobilne-kursy", "kursy", "Kursy");
});
