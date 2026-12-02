import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const folder = process.env.SKILLNOVA_SCREENSHOTS ?? "docs/screenshots";
const shots = [
  ["home-1920", "/", 1920, 1080],
  ["home-1440", "/", 1440, 900],
  ["home-1366", "/", 1366, 768],
  ["home-full", "/", 1440, 900, true],
  ["catalog", "/kursy", 1440, 900],
  ["course", "/kursy/chatgpt-od-podstaw", 1440, 900],
  ["mega-menu", "/", 1440, 900],
  ["student-panel", "/panel", 1440, 900],
  ["tablet-768", "/", 768, 1024],
  ["mobile-390", "/", 390, 844],
  ["mobile-full", "/", 390, 844, true],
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
      path: `${folder}/${name}.png`,
      fullPage,
      animations: "disabled",
    });
  });
}
