import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const routes = [
  ["glowna", "/"],
  ["katalog", "/kursy"],
  ["excel", "/kategorie/excel"],
  ["ai", "/kategorie/ai"],
  ["grafika", "/kategorie/grafika"],
  ["blog", "/blog"],
  ["blog-excel", "/blog/kategorie/excel"],
  ["artykul", "/blog/czytelny-arkusz-excel"],
  ["kampania", "/kampanie/excel-od-podstaw"],
  ["pakiet", "/pakiety/excel-i-praca-biurowa"],
  ["premium", "/premium"],
  ["lekcja", "/kursy/pierwsze-polecenie-dla-ai/lekcja"],
];

async function main() {
  const baseURL = process.argv[2] ?? "http://127.0.0.1:3000";
  if (new URL(baseURL).hostname !== "127.0.0.1")
    throw new Error("Zrzuty wymagają lokalnej instancji.");
  const output = "docs/screenshots/stage-11";
  await mkdir(output, { recursive: true });
  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM,
  });
  try {
    for (const [width, height] of [
      [1920, 1050],
      [390, 844],
      [320, 844],
    ]) {
      const page = await browser.newPage({
        baseURL,
        viewport: { width, height },
        reducedMotion: "reduce",
      });
      async function open(path: string) {
        const response = await page.goto(path, { waitUntil: "load" });
        if (response?.status() !== 200)
          throw new Error(`Trasa ${path}: ${response?.status()}`);
        await page.locator("main h1").waitFor();
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        const layoutWidth = await page.evaluate(
          () => document.documentElement.scrollWidth,
        );
        if (layoutWidth > width)
          throw new Error(`Trasa ${path} przepełnia widok ${width}px`);
      }
      const capture = (name: string) =>
        page.screenshot({
          path: join(output, `${width}-${name}.png`),
          animations: "disabled",
        });
      for (const [name, path] of width === 320 ? routes.slice(0, 3) : routes) {
        await open(path);
        await capture(name);
      }
      if (width !== 320) {
        await open("/blog/czytelny-arkusz-excel");
        await page
          .getByRole("navigation", { name: "Spis treści" })
          .scrollIntoViewIfNeeded();
        await capture("spis-tresci");
        await page
          .getByRole("heading", { name: "Powiązane kursy" })
          .scrollIntoViewIfNeeded();
        await capture("powiazane-kursy");
        await open("/");
        const notice = page.getByRole("region", { name: "Twoja prywatność" });
        await notice.scrollIntoViewIfNeeded();
        await capture("komunikat-cookies");
        await notice
          .getByRole("button", { name: "Dostosuj ustawienia" })
          .click();
        await page.getByRole("dialog").waitFor();
        await capture("preferencje");
        await page
          .getByRole("dialog")
          .getByRole("button", { name: "Odrzuć opcjonalne" })
          .click();
        await page.getByRole("dialog").waitFor({ state: "hidden" });
        await page
          .getByRole("button", { name: "Preferencje prywatności" })
          .click();
        await page.getByText("Historia decyzji na tym urządzeniu").click();
        await capture("odrzucone-zgody");
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
