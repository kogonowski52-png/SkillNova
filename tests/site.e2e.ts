import { expect, test } from "@playwright/test";

test("nawigacja, mega menu, kategoria i darmowa lekcja", async ({ page }) => {
  await page.goto("/");
  const mega = page.locator("summary.mega-trigger");
  await mega.click();
  const subject = page.getByRole("link", { name: "Arkusze i formuły" });
  await expect(subject).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(subject).toBeHidden();
  await mega.click();
  await subject.click();
  await expect(page).toHaveURL(/kategoria=excel/);
  await expect(
    page.getByRole("heading", { name: "Kursy online" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Excel od podstaw", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Darmowa nauka", exact: true })
    .first()
    .click();
  await page
    .getByRole("link", { name: "Pierwsze polecenie dla AI", exact: true })
    .click();
  await page.getByRole("link", { name: "Otwórz lekcję" }).click();
  await expect(page.getByRole("heading", { name: "Ćwiczenie" })).toBeVisible();
});

test("wyszukiwarka podpowiada polskie nazwy i pokazuje pusty stan", async ({
  page,
}) => {
  await page.goto("/");
  const search = page.getByRole("searchbox", { name: "Szukaj kursów" });
  await search.fill("sprzedaz allegro");
  const suggestion = page
    .getByRole("list", { name: "Sugestie kursów" })
    .getByRole("link", { name: "Sprzedaż na Allegro" });
  await expect(suggestion).toBeVisible();
  await suggestion.click();
  await expect(
    page.getByRole("heading", { name: "Sprzedaż na Allegro", level: 1 }),
  ).toBeVisible();
  await search.fill("bardzonieznanytermin");
  await search.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Brak kursów dla tych filtrów" }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Wyczyść filtry", exact: true })
    .last()
    .click();
  await expect(page.getByRole("heading", { name: "Wyniki 101" })).toBeVisible();
});

test("katalog łączy filtry, sortowanie, parametry URL i paginację", async ({
  page,
}) => {
  await page.goto("/kursy");
  await page
    .getByRole("combobox", { name: "Kategoria", exact: true })
    .selectOption("excel");
  await page
    .getByRole("combobox", { name: "Format materiałów" })
    .selectOption("pdf");
  await page
    .getByRole("combobox", { name: "Cena", exact: true })
    .selectOption("od30");
  await page.getByLabel("Certyfikat w programie").check();
  await page
    .getByRole("combobox", { name: "Sortowanie" })
    .selectOption("cena_malejaco");
  await page.getByRole("button", { name: "Pokaż wyniki" }).click();
  await expect(page).toHaveURL(/sort=cena_malejaco/);
  await expect(
    page.getByRole("link", { name: "Usuń filtr: Excel i Microsoft Office" }),
  ).toBeVisible();
  const amounts = await page
    .locator(".catalog-grid .course-card-bottom strong")
    .allTextContents();
  expect(amounts.length).toBeGreaterThan(1);
  const values = amounts.map((price) =>
    Number.parseFloat(price.replace(",", ".")),
  );
  expect(values).toEqual(values.slice().sort((a, b) => b - a));
  await page.getByRole("link", { name: "Wyczyść filtry", exact: true }).click();
  await page.getByRole("link", { name: "Następna strona" }).click();
  await expect(page).toHaveURL(/strona=2/);
  await expect(
    page.getByRole("link", { name: "Strona 2", exact: true }),
  ).toHaveAttribute("aria-current", "page");
});

test("zapowiedź ma program, cenę i blokadę zakupu, a nieistniejąca lekcja zwraca 404", async ({
  page,
  request,
}) => {
  const response = await page.goto("/kursy/excel-zaawansowany");
  expect(response?.headers()["content-security-policy"]).toContain(
    "frame-ancestors 'none'",
  );
  await expect(
    page.getByRole("heading", { name: "Excel zaawansowany", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Zakup niedostępny" }),
  ).toBeDisabled();
  await expect(page.locator("meta[name=robots]")).toHaveAttribute(
    "content",
    /noindex/,
  );
  await page.locator(".detail-main summary").first().click();
  await expect(
    page.getByText("Kryteria oceny wyniku", { exact: true }),
  ).toBeVisible();
  expect((await request.get("/kursy/excel-zaawansowany/lekcja")).status()).toBe(
    404,
  );
  expect((await request.get("/kursy/nieistniejacy-kurs")).status()).toBe(404);
});

test("ulubione działają lokalnie po odświeżeniu i można je usunąć", async ({
  page,
}) => {
  await page.goto("/kursy");
  const favorite = page.getByRole("button", {
    name: "Ulubione: ChatGPT od podstaw",
  });
  await expect(async () => {
    if ((await favorite.getAttribute("aria-pressed")) === "false")
      await favorite.click();
    await expect(favorite).toHaveAttribute("aria-pressed", "true", {
      timeout: 500,
    });
  }).toPass();
  await page.getByRole("link", { name: "Ulubione kursy" }).click();
  await expect(page).toHaveURL(/\/ulubione$/);
  await expect(
    page.getByRole("link", { name: "ChatGPT od podstaw", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(favorite).toHaveAttribute("aria-pressed", "true");
  await favorite.click();
  await expect(
    page.getByRole("heading", { name: "Brak zapisanych kursów" }),
  ).toBeVisible();
});

test("panel demo obsługuje podgląd postępu, notatek, quizu i trybu skupienia", async ({
  page,
}) => {
  await page.goto("/panel-demo");
  await expect(page.getByText("Demonstracja", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Oznacz jako ukończoną" }).click();
  await expect(page.getByRole("progressbar")).toHaveAttribute("value", "2");
  await page.getByRole("button", { name: "Notatki", exact: true }).click();
  await page.getByLabel("Notatka w podglądzie").fill("Testowa notatka");
  await page.getByRole("button", { name: "Quiz", exact: true }).click();
  await page.getByRole("button", { name: "Pokaż odpowiedź" }).click();
  await expect(page.getByText(/Określ oczekiwany format/)).toBeVisible();
  await page.getByRole("button", { name: "Następna" }).click();
  await page.getByRole("button", { name: "Tryb skupienia" }).click();
  await expect(
    page.getByRole("navigation", { name: "Przykładowe menu kursanta" }),
  ).toBeHidden();
});

test("mobile menu, mobilne filtry i układ od 320 px działają bez błędów JS", async ({
  page,
}) => {
  const errorMessages: string[] = [];
  page.on("pageerror", (error) => errorMessages.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errorMessages.push(message.text());
  });
  for (const width of [320, 390, 768, 1366, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("summary[aria-label='Menu mobilne']").click();
  await page
    .getByRole("navigation", { name: "Nawigacja mobilna" })
    .getByRole("link", { name: "Wszystkie kursy" })
    .click();
  await page.getByRole("button", { name: "Filtry i sortowanie" }).click();
  await page
    .getByRole("combobox", { name: "Dostępność" })
    .selectOption("published");
  await page.getByLabel("Bezpłatne", { exact: true }).check();
  await page.getByRole("button", { name: "Pokaż wyniki" }).click();
  await expect(
    page.getByRole("heading", { name: "Wyniki 1", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  expect(errorMessages).toEqual([]);
});

test("artykuły, pakiety i ścieżki mają działające trasy", async ({
  request,
}) => {
  for (const path of [
    "/blog",
    "/blog/czytelny-arkusz-excel",
    "/pakiety",
    "/pakiety/ai-i-chatgpt",
    "/sciezki",
    "/sciezki/specjalista-ai",
    "/kategorie/grafika",
    "/akademia",
    "/sitemap.xml",
    "/robots.txt",
  ]) {
    expect((await request.get(path)).status(), path).toBe(200);
  }
});

test("Kursavio ma kanoniczną domenę, nowy znak oraz czytelną zapowiedź oferty Excel", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Kursavio – Akademia Kompetencji Online");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Wiedza, która otwiera możliwości.",
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://kursavio.pl",
  );
  for (const asset of [
    "/icon.svg",
    "/brand/logo-light.svg",
    "/brand/logo-dark.svg",
    "/images/social-kursavio.webp",
  ]) {
    expect((await request.get(asset)).ok(), asset).toBe(true);
  }
  await page.goto("/kursy/excel-od-podstaw");
  const price = page.getByRole("complementary", {
    name: "Cena i dostęp do kursu",
  });
  await expect(price).toContainText("Planowana cena kursu");
  await expect(price).toContainText(/29,99\s+zł/);
  await expect(
    price.getByRole("button", { name: "Zakup niedostępny" }),
  ).toBeDisabled();
  await expect(price.getByText("Ćwiczenia", { exact: true })).toBeVisible();
  await page
    .getByRole("navigation", { name: "Na stronie kursu" })
    .getByRole("link", { name: "Materiały i zaliczenie" })
    .click();
  await expect(page).toHaveURL(/#materialy$/);
  await expect(
    page.getByRole("heading", { name: "Planowane materiały i zaliczenie" }),
  ).toBeVisible();
});

test("dawniej zapisane ulubione są dostępne po rebrandingu", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "skillnova:favorites",
      JSON.stringify(["excel-od-podstaw"]),
    );
  });
  await page.goto("/ulubione");
  await expect(
    page.getByRole("link", { name: "Excel od podstaw", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Ulubione: Excel od podstaw" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Brak zapisanych kursów" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Brak zapisanych kursów" }),
  ).toBeVisible();
});

test("na małych ekranach cena jest przed opisem kursu i pakietu", async ({
  page,
}) => {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    for (const [path, name] of [
      ["/kursy/excel-od-podstaw", "Cena i dostęp do kursu"],
      ["/pakiety/excel-i-praca-biurowa", "Cena i dostęp do programu"],
      ["/sciezki/specjalista-ai", "Cena i dostęp do programu"],
    ] as const) {
      await page.goto(path);
      const price = page.getByRole("complementary", { name });
      await expect(price).toBeVisible();
      await expect(
        price.getByRole("button", { name: "Zakup niedostępny" }),
      ).toBeDisabled();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      expect((await price.boundingBox())?.y).toBeLessThan(580);
    }
  }
});

test("bez sesji panel i administracja kierują do logowania", async ({
  page,
}) => {
  for (const path of ["/panel", "/panel/ustawienia", "/administracja"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/logowanie\?dalej=/);
    await expect(
      page.getByRole("heading", { name: "Zaloguj się", exact: true }),
    ).toBeVisible();
  }
});
