import { expect, test } from "@playwright/test";
import { publicCourses } from "../src/data/catalog";
import { categories } from "../src/data/categories";
import { marketingLandings } from "../src/data/marketing-landings";
import { bundles, paths } from "../src/data/offers";

test("publiczne trasy mają unikalne metadane kursów i bezpieczne adresy kanoniczne", async ({
  request,
}) => {
  test.setTimeout(120_000);
  const routes = [
    ...publicCourses.map(({ slug }) => `/kursy/${slug}`),
    ...categories.map(({ id }) => `/kategorie/${id}`),
    ...bundles.map(({ slug }) => `/pakiety/${slug}`),
    ...paths.map(({ slug }) => `/sciezki/${slug}`),
    ...marketingLandings.map(({ slug }) => `/kampanie/${slug}`),
    "/",
    "/premium",
    "/blog",
    "/blog/kategorie/excel",
  ];
  const courseTitles = new Set<string>();
  for (let offset = 0; offset < routes.length; offset += 10) {
    await Promise.all(
      routes.slice(offset, offset + 10).map(async (path) => {
        const response = await request.get(path, {
          headers: { "User-Agent": "Googlebot" },
        });
        expect(response.status(), path).toBe(200);
        const html = (await response.text()).split("</head>", 1)[0];
        const canonical = html.match(
          /<link rel="canonical" href="([^"]+)"/,
        )?.[1];
        expect(canonical && new URL(canonical).href, path).toBe(
          new URL(path, "https://kursavio.pl").href,
        );
        expect(html.includes('property="og:title"'), path + " Open Graph").toBe(
          true,
        );
        expect(html.includes('name="description"'), path + " opis").toBe(true);
        expect(html.includes('<html lang="pl"'), path + " język").toBe(true);
        if (path.startsWith("/kursy/"))
          courseTitles.add(html.match(/<title>(.*?)<\/title>/)?.[1] ?? "");
      }),
    );
  }
  expect(courseTitles.size).toBe(publicCourses.length);
});

test("podgląd, prywatne ścieżki, filtry i szkice pozostają poza indeksem", async ({
  page,
  request,
}) => {
  await page.goto("/kursy?strona=2&utm_source=lab");
  await expect(page.locator("link[rel=canonical]")).toHaveAttribute(
    "href",
    "https://kursavio.pl/kursy?strona=2",
  );
  const noindex = !process.env.KURSAVIO_TEST_INDEXABLE;
  if (noindex)
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/,
    );
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.ok()).toBeTruthy();
  const xml = await sitemap.text();
  if (noindex) expect(xml).not.toContain("<loc>");
  else
    expect(xml).toContain(
      "https://kursavio.pl/kursy/pierwsze-polecenie-dla-ai",
    );
  expect(xml).not.toMatch(
    /\/administracja|\/panel|excel-od-podstaw|excel-start/,
  );
  await page.goto("/kursy?kategoria=excel&q=prywatna-fraza");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
  await expect(page.locator("link[rel=canonical]")).toHaveCount(0);
  expect(
    (
      await request.get("/administracja/analityka", { maxRedirects: 0 })
    ).status(),
  ).toBe(307);
  expect((await request.get("/blog/excel-start")).status()).toBe(404);
  expect((await request.get("/kursy/nieistniejacy-kurs")).status()).toBe(404);
});

test("czytelnia działa z wyłączonym JavaScriptem", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    baseURL,
  });
  try {
    const page = await context.newPage();
    await page.goto("/blog");
    await page.getByRole("link", { name: "Excel i Microsoft Office" }).click();
    await page
      .getByRole("searchbox", { name: "Szukaj w poradnikach" })
      .fill("czytelny");
    await page.getByRole("button", { name: "Szukaj", exact: true }).click();
    await page
      .getByRole("link", { name: "Jak przygotować czytelny arkusz w Excelu?" })
      .click();
    await expect(
      page.getByRole("navigation", { name: "Spis treści" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Powiązane kursy" }),
    ).toBeVisible();
  } finally {
    await context.close();
  }
});
