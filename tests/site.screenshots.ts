import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const folder = process.env.KURSAVIO_SCREENSHOTS ?? "docs/screenshots/stage-1b";
const shots = [
  ["home-desktop", "/", 1440, 900],
  ["home-full", "/", 1440, 900, true],
  ["home-mobile", "/", 390, 844],
  ["catalog", "/kursy", 1440, 900],
  ["course-excel", "/kursy/excel-od-podstaw", 1440, 900],
  ["course-chatgpt", "/kursy/chatgpt-od-podstaw", 1440, 900],
  ["mega-menu", "/", 1440, 900],
  ["career-paths", "/sciezki", 1440, 900],
  ["bundles", "/pakiety", 1440, 900],
  ["student-panel", "/panel-demo", 1440, 900],
  ["certificate", "/#wzor-certyfikatu", 1440, 900],
] as const;

for (const [name, path, width, height, fullPage = false] of shots) {
  test(name, async ({ page }) => {
    await mkdir(folder, { recursive: true });
    await page.setViewportSize({ width, height });
    const response = await page.goto(path);
    expect(response?.ok()).toBe(true);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    if (name === "mega-menu") {
      await page.locator("summary.mega-trigger").click();
      await expect(
        page.getByRole("link", { name: "Modele językowe", exact: true }),
      ).toBeVisible();
    }

    const screenshotPath = `${folder}/${name}.png`;
    if (name === "certificate") {
      const certificate = page.getByRole("figure", {
        name: "Wzór certyfikatu ukończenia",
      });
      await expect(certificate.getByText("Wzór dokumentu")).toBeVisible();
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      await certificate.screenshot({
        path: screenshotPath,
        animations: "disabled",
      });
      return;
    }

    await page.evaluate(async (full) => {
      if (full) {
        for (const img of document.images) img.loading = "eager";
      }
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
      path: screenshotPath,
      fullPage,
      animations: "disabled",
    });
  });
}
