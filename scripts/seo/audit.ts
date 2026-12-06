import { chromium } from "@playwright/test";
import { publicCourses } from "../../src/data/catalog";
import { categories } from "../../src/data/categories";
import { articles } from "../../src/data/editorial";
import { marketingLandings } from "../../src/data/marketing-landings";
import { bundles, paths } from "../../src/data/offers";

async function main() {
  const origin = new URL(process.argv[2] ?? "http://127.0.0.1:3000");
  if (origin.hostname !== "127.0.0.1")
    throw new Error("Audyt wymaga lokalnej instancji.");
  const routes = [
    "/",
    "/kursy",
    "/kursy?strona=2",
    "/kursy?kategoria=excel",
    "/kursy/pierwsze-polecenie-dla-ai/lekcja",
    "/pakiety",
    "/sciezki",
    "/premium",
    "/blog",
    "/akademia",
    "/regulamin",
    "/polityka-prywatnosci",
    "/logowanie",
    "/rejestracja",
    "/zapomniane-haslo",
    "/reset-hasla",
    "/ulubione",
    "/panel-demo",
    "/koszyk",
    "/newsletter",
    "/weryfikacja",
    ...publicCourses.map(({ slug }) => `/kursy/${slug}`),
    ...categories.map(({ id }) => `/kategorie/${id}`),
    ...bundles.map(({ slug }) => `/pakiety/${slug}`),
    ...paths.map(({ slug }) => `/sciezki/${slug}`),
    ...marketingLandings.map(({ slug }) => `/kampanie/${slug}`),
    ...articles.map(({ slug }) => `/blog/${slug}`),
    "/blog/kategorie/excel",
    "/blog/kategorie/ai",
    "/blog/kategorie/rozwoj",
    "/kursy/nieistniejacy-kurs",
    "/administracja",
    "/panel",
  ];
  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM,
  });
  try {
    const page = await browser.newPage();
    const inspected = [];
    for (let offset = 0; offset < routes.length; offset += 8) {
      const responses = await Promise.all(
        routes.slice(offset, offset + 8).map(async (path) => {
          const start = performance.now();
          const response = await fetch(new URL(path, origin), {
            redirect: "manual",
            headers: { "user-agent": "Googlebot" },
          });
          const html = await response.text();
          return {
            path,
            status: response.status,
            location: response.headers.get("location"),
            robotsHeader: response.headers.get("x-robots-tag"),
            html,
            ms: Math.round(performance.now() - start),
          };
        }),
      );
      inspected.push(
        ...(await page.evaluate(
          (responses) =>
            responses.map(({ html, ...response }) => {
              const doc = new DOMParser().parseFromString(html, "text/html");
              return {
                ...response,
                title: doc.title,
                lang: doc.documentElement.lang,
                description:
                  doc
                    .querySelector('meta[name="description"]')
                    ?.getAttribute("content") ?? null,
                robots:
                  doc
                    .querySelector('meta[name="robots"]')
                    ?.getAttribute("content") ?? null,
                canonical:
                  doc
                    .querySelector('link[rel="canonical"]')
                    ?.getAttribute("href") ?? null,
                openGraph:
                  doc
                    .querySelector('meta[property="og:title"]')
                    ?.getAttribute("content") ?? null,
                headings: Array.from(
                  doc.querySelectorAll("h1, h2, h3"),
                  (node) => [node.tagName, node.textContent],
                ),
                images: Array.from(doc.querySelectorAll("img"), (node) => ({
                  source: node.getAttribute("src"),
                  alt: node.getAttribute("alt"),
                })),
                structured: Array.from(
                  doc.querySelectorAll('script[type="application/ld+json"]'),
                  (node) => {
                    try {
                      return JSON.parse(node.textContent ?? "")["@type"];
                    } catch {
                      return "invalid";
                    }
                  },
                ),
                links: [
                  ...new Set(
                    Array.from(doc.querySelectorAll("a[href]"), (node) =>
                      node.getAttribute("href"),
                    ),
                  ),
                ],
              };
            }),
          responses,
        )),
      );
    }

    const links = [
      ...new Set(
        inspected
          .flatMap((page) => page.links)
          .filter(
            (link): link is string =>
              !!link && link.startsWith("/") && !link.startsWith("//"),
          ),
      ),
    ];
    const checkedLinks: Record<string, number> = {};
    for (let offset = 0; offset < links.length; offset += 12) {
      await Promise.all(
        links.slice(offset, offset + 12).map(async (link) => {
          const target = new URL(link, origin);
          if (target.origin !== origin.origin) return;
          const response = await fetch(target, { redirect: "manual" });
          checkedLinks[link] = response.status;
          await response.body?.cancel();
        }),
      );
    }
    const imagePaths = [
      ...new Set(
        inspected.flatMap((page) => page.images.map(({ source }) => source)),
      ),
    ];
    const assetPaths = new Set<string>();
    for (const source of imagePaths) {
      if (!source?.startsWith("/") || source.startsWith("//")) continue;
      const image = new URL(source, origin);
      const path =
        image.pathname === "/_next/image"
          ? image.searchParams.get("url")
          : image.pathname;
      if (path?.startsWith("/images/")) assetPaths.add(path);
    }
    const assets: Record<string, number> = {};
    const candidates = [...assetPaths];
    for (let offset = 0; offset < candidates.length; offset += 12) {
      await Promise.all(
        candidates.slice(offset, offset + 12).map(async (path) => {
          const response = await fetch(new URL(path, origin), {
            method: "HEAD",
            redirect: "manual",
          });
          assets[path] = response.status;
        }),
      );
    }
    const special = await Promise.all(
      ["/sitemap.xml", "/robots.txt"].map(async (path) => {
        const response = await fetch(new URL(path, origin));
        return { path, status: response.status, body: await response.text() };
      }),
    );
    process.stdout.write(
      JSON.stringify(
        { pages: inspected, checkedLinks, assets, special },
        null,
        2,
      ) + "\n",
    );
  } finally {
    await browser.close();
  }
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
