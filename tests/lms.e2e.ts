import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import {
  api,
  authTesting,
  fillLogin,
  verifiedApiUser,
} from "./supabase-fixture";
import { files } from "../scripts/lms/pilots";

test.skip(
  !authTesting || process.env.KURSAVIO_TEST_LMS !== "true",
  "Wymagany rzeczywisty lokalny Supabase z pilotażami.",
);
const excel = "/nauka/pilot-budzet-excel";
const prompt = "/nauka/pilot-warsztat-promptow";
const first = { target: "SN-901", edition: "1.0.0", section: 1, item: 1 };
const sum = { ...first, item: 2 };
const pdfPath = `/materialy/${files.excelPdf}`;
const pdfObject = "pilots/SN-901/1.0.0/podrecznik-budzet.pdf";

test("gość wraca po logowaniu na lekcję, zapis działa, postęp i notatki przechodzą między urządzeniami", async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  const a = await verifiedApiUser("Kursant LMS");
  await page.goto(`${excel}/zacznij-od-tabeli`);
  await expect(page).toHaveURL(/\/logowanie\?dalej=/);
  await page.getByLabel("Adres e-mail", { exact: true }).fill(a.email);
  await page.getByLabel("Hasło", { exact: true }).fill(a.password);
  await page.getByRole("button", { name: "Zaloguj się", exact: true }).click();
  await expect(page).toHaveURL(/pilot-budzet-excel$/);
  await page.getByRole("button", { name: "Zapisz się bezpłatnie" }).click();
  await expect(page).toHaveURL(/zacznij-od-tabeli$/);
  await expect(
    page.getByRole("heading", { name: "Zacznij od czytelnej tabeli" }),
  ).toBeVisible();
  expect(
    (await page.request.get(page.url())).headers()["cache-control"],
  ).toContain("no-store");
  await expect
    .poll(
      async () =>
        (
          await a.client
            .from("learning_progress")
            .select("opened_at,completed_at")
            .eq("course_id", "SN-901")
            .single()
        ).data?.opened_at,
    )
    .toBeTruthy();
  expect(
    (
      await a.client
        .from("learning_progress")
        .select("completed_at")
        .eq("course_id", "SN-901")
        .single()
    ).data?.completed_at,
  ).toBeNull();
  await page
    .getByRole("button", { name: "Ukończ lekcję", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Lekcja ukończona" }),
  ).toBeVisible();
  await expect(page.locator(".lms-header-meter")).toContainText("16%");
  for (const result of await Promise.all([
    a.client.rpc("lms_progress", { ...first, event: "complete" }),
    a.client.rpc("lms_progress", { ...first, event: "complete" }),
  ]))
    expect(result.data).toBe(true);
  expect(
    (
      await a.client
        .from("learning_progress")
        .select("completed_at")
        .eq("course_id", "SN-901")
    ).data,
  ).toHaveLength(1);
  await page
    .getByRole("link", { name: /Następna lekcja Policz sumę wydatków/ })
    .click();
  await expect(page).toHaveURL(/policz-sume$/);
  await expect
    .poll(
      async () =>
        (
          await a.client.rpc("lms_outline", {
            course_slug: "pilot-budzet-excel",
          })
        ).data?.last,
    )
    .toBe("policz-sume");
  const input = page.getByLabel("Prywatna notatka");
  await input.fill("Sprawdzić, czy lista kończy się w wierszu piątym.");
  await expect(
    page.getByText("Zapisano na koncie", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Zakładka", exact: true }).click();
  await page
    .getByRole("button", { name: "Dodaj zakładkę", exact: true })
    .click();
  await expect(page.getByText("Dodano do zakładek.")).toBeVisible();
  expect(
    (
      await a.client.rpc("lms_save_note", {
        ...sum,
        note_body: "Wersja z drugiego urządzenia",
        expected: 1,
      })
    ).data,
  ).toMatchObject({ status: "saved", revision: 2 });
  await page.getByRole("button", { name: "Notatki", exact: true }).click();
  await input.fill("Moja późniejsza wersja");
  await expect(page.getByText(/zmieniona na innym urządzeniu/)).toBeVisible();
  await page.getByRole("button", { name: "Wczytaj zapisaną" }).click();
  await expect(input).toHaveValue("Wersja z drugiego urządzenia");
  await input.fill("Ostateczna notatka");
  await expect(
    page.getByText("Zapisano na koncie", { exact: true }),
  ).toBeVisible();
  const second = await browser.newContext({
    baseURL: new URL(page.url()).origin,
  });
  try {
    const phone = await second.newPage();
    await fillLogin(phone, a);
    await expect(
      phone.getByRole("link", { name: "Wróć do ostatniej lekcji" }),
    ).toHaveAttribute("href", `${excel}/policz-sume`);
    await phone.goto("/panel/notatki");
    await expect(phone.getByText("Ostateczna notatka")).toBeVisible();
    await phone.goto("/panel/zakladki");
    await expect(
      phone.getByRole("heading", { name: "Policz sumę wydatków" }),
    ).toBeVisible();
    const exported = await phone.request.get("/konto/eksport");
    expect((await exported.json()).learningPersonal).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "note", body: "Ostateczna notatka" }),
      ]),
    );
    await phone.goto(`${excel}/zacznij-od-tabeli`);
    await phone.getByRole("button", { name: "Cofnij ukończenie" }).click();
    await expect(phone.locator(".lms-header-meter")).toContainText("0%");
    expect(
      (await a.client.rpc("lms_outline", { course_slug: "pilot-budzet-excel" }))
        .data?.completed,
    ).toBe(0);
    await phone.goto("/panel/notatki");
    await phone.getByRole("button", { name: "Usuń notatkę" }).click();
    await expect(
      phone.getByRole("heading", { name: "Brak zapisanych notatek" }),
    ).toBeVisible();
  } finally {
    await second.close();
  }
});

test("prywatny PDF otwiera się w czytniku, pobiera i wygasa w Storage", async ({
  page,
}) => {
  test.setTimeout(75_000);
  const a = await verifiedApiUser("Czytelnik LMS");
  const b = await verifiedApiUser("Brak dostępu LMS");
  const anon = await page.request.get(`${pdfPath}?podglad=1`);
  expect(anon.status()).toBe(404);
  expect(
    (
      await b.client.storage
        .from("kursavio-private-materials")
        .createSignedUrl(pdfObject, 60)
    ).error,
  ).not.toBeNull();
  expect(
    (
      await a.client.rpc("lms_enroll_free", {
        course_slug: "pilot-budzet-excel",
      })
    ).data,
  ).toBe(true);
  await fillLogin(page, a);
  await expect(page).toHaveURL(/\/panel$/);
  await page.goto(`${excel}/zacznij-od-tabeli`);
  const inline = await page.request.get(`${pdfPath}?podglad=1`, {
    headers: { range: "bytes=0-63" },
  });
  expect(inline.status()).toBe(206);
  expect(inline.headers()["cache-control"]).toContain("no-store");
  expect(inline.headers()["content-type"]).toBe("application/pdf");
  expect((await inline.body()).subarray(0, 5).toString()).toBe("%PDF-");
  await page.getByRole("button", { name: "Materiały", exact: true }).click();
  await page.getByRole("button", { name: "Otwórz PDF" }).click();
  const reader = page.getByRole("dialog", { name: /Podręcznik/ });
  await expect(reader.locator("canvas")).toBeVisible({ timeout: 25_000 });
  await expect(reader.getByText("Strona 1 / 5", { exact: true })).toBeVisible();
  await reader.getByRole("button", { name: "Następna strona" }).click();
  await expect(reader.getByText("Strona 2 / 5", { exact: true })).toBeVisible();
  await reader.getByRole("button", { name: "Powiększ" }).click();
  await expect(reader.getByText("125%", { exact: true })).toBeVisible();
  await reader
    .getByRole("button", { name: "Pełny ekran", exact: true })
    .click();
  await expect(
    reader.getByRole("button", { name: "Zamknij pełny ekran" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    reader.getByRole("button", { name: "Pełny ekran", exact: true }),
  ).toBeVisible();
  const signed = await page.request.get(pdfPath, { maxRedirects: 0 });
  expect(signed.status()).toBe(303);
  expect((await page.request.get(signed.headers().location)).ok()).toBe(true);
  const expiring = await a.client.storage
    .from("kursavio-private-materials")
    .createSignedUrl(pdfObject, 2);
  expect(expiring.error).toBeNull();
  const href = expiring.data!.signedUrl;
  expect((await page.request.get(href)).ok()).toBe(true);
  await expect
    .poll(async () => (await page.request.get(href)).ok(), { timeout: 8000 })
    .toBe(false);
});

test("odmowy API dla kursu płatnego, szkicu, obcej lekcji i cudzych danych", async () => {
  const a = await verifiedApiUser("Pierwsze konto LMS");
  const b = await verifiedApiUser("Drugie konto LMS");
  expect((await api().rpc("lms_lesson", first)).error).not.toBeNull();
  for (const course_slug of ["qa-lms-prywatny", "qa-lms-szkic"])
    expect(
      (await a.client.rpc("lms_enroll_free", { course_slug })).error,
    ).not.toBeNull();
  expect(
    (await a.client.rpc("lms_lesson", { ...first, target: "SN-903" })).data,
  ).toBeNull();
  expect(
    (await a.client.rpc("lms_lesson", { ...first, target: "SN-904" })).data,
  ).toBeNull();
  expect(
    (await a.client.rpc("lms_outline", { course_slug: "qa-lms-szkic" })).data,
  ).toBeNull();
  expect(
    (await a.client.from("lesson_bodies").select("lms_content")).error,
  ).not.toBeNull();
  expect((await a.client.rpc("lms_lesson", first)).data).toBeNull();
  expect(
    (
      await a.client.rpc("lms_enroll_free", {
        course_slug: "pilot-budzet-excel",
      })
    ).data,
  ).toBe(true);
  expect(
    (
      await a.client.rpc("lms_enroll_free", {
        course_slug: "pilot-budzet-excel",
      })
    ).data,
  ).toBe(true);
  expect(
    (await a.client.rpc("lms_lesson", { ...first, target: "SN-902" })).data,
  ).toBeNull();
  expect(
    (await a.client.rpc("lms_lesson", { ...first, section: 999 })).data,
  ).toBeNull();
  expect(
    (
      await a.client.rpc("lms_progress", {
        ...first,
        target: "SN-902",
        event: "complete",
      })
    ).error,
  ).not.toBeNull();
  await a.client.rpc("lms_progress", { ...first, event: "complete" });
  await a.client.rpc("lms_bookmark", { ...first, wanted: true });
  await a.client.rpc("lms_save_note", {
    ...first,
    note_body: "Treść prywatna",
    expected: 0,
  });
  await a.client.rpc("lms_report", {
    ...first,
    report_body: "Testowe zgłoszenie dotyczące materiału.",
  });
  for (const table of [
    "learning_progress",
    "lms_notes",
    "lms_bookmarks",
    "lms_feedback",
  ]) {
    expect(
      (await b.client.from(table).select("*").eq("user_id", a.id)).data,
    ).toEqual([]);
    expect(
      (await b.client.from(table).update({ user_id: b.id }).eq("user_id", a.id))
        .error,
    ).not.toBeNull();
  }
  expect((await b.client.rpc("lms_personal")).data).toEqual([]);
});

test("zmiana wersji zachowuje stare dane, cofnięcie i wygaśnięcie blokują w API", async () => {
  test.setTimeout(45_000);
  const db = process.env.KURSAVIO_TEST_LMS_DATABASE_CONTAINER;
  test.skip(
    !db || !/^(?:kursavio-e2e-db|supabase_db_kursavio-local)$/.test(db),
    "Wymagany lokalny kontener PostgreSQL do kontroli wygasania.",
  );
  const a = await verifiedApiUser("Uprawnienia LMS");
  const key = { ...first, target: "SN-903" };
  const sql = (query: string) =>
    execFileSync(
      "docker",
      [
        "--host=unix:///var/run/docker.sock",
        "exec",
        "-i",
        db!,
        "psql",
        "-U",
        "postgres",
        "-v",
        "ON_ERROR_STOP=1",
        "-Atq",
      ],
      { input: query, encoding: "utf8" },
    ).trim();
  expect(a.id).toMatch(/^[a-f0-9-]{36}$/);
  try {
    sql(
      `select app_private.grant_course_access('${a.id}','SN-903','admin','qa',now()+interval '10 minutes');`,
    );
    expect((await a.client.rpc("lms_lesson", key)).data?.markdown).toContain(
      "pierwsza wersja",
    );
    expect(
      (await a.client.rpc("lms_lesson", { ...key, item: 2 })).data,
    ).toBeNull();
    expect(
      (await a.client.rpc("lms_progress", { ...key, event: "complete" })).data,
    ).toBe(true);
    sql("update public.courses set current_version='2.0.0' where id='SN-903';");
    expect((await a.client.rpc("lms_lesson", key)).data).toBeNull();
    expect(
      (await a.client.rpc("lms_lesson", { ...key, edition: "2.0.0" })).data
        ?.markdown,
    ).toContain("zmienionej wersji");
    expect(
      (await a.client.rpc("lms_outline", { course_slug: "qa-lms-prywatny" }))
        .data?.completed,
    ).toBe(0);
    expect(
      (
        await a.client
          .from("learning_progress")
          .select("version,completed_at")
          .eq("course_id", "SN-903")
          .single()
      ).data,
    ).toMatchObject({ version: "1.0.0", completed_at: expect.any(String) });
    sql(
      `update public.course_entitlements set revoked_at=now() where user_id='${a.id}' and course_id='SN-903';`,
    );
    expect(
      (await a.client.rpc("lms_lesson", { ...key, edition: "2.0.0" })).data,
    ).toBeNull();
    expect(
      (
        await a.client.rpc("lms_progress", {
          ...key,
          edition: "2.0.0",
          event: "complete",
        })
      ).error,
    ).not.toBeNull();
    sql(
      `update public.course_entitlements set revoked_at=null, granted_at=now()-interval '2 hours', expires_at=now()-interval '1 hour' where user_id='${a.id}' and course_id='SN-903';`,
    );
    expect(
      (await a.client.rpc("lms_lesson", { ...key, edition: "2.0.0" })).data,
    ).toBeNull();
    expect(
      (await a.client.rpc("lms_outline", { course_slug: "qa-lms-prywatny" }))
        .data?.allowed,
    ).toBe(false);
  } finally {
    sql("update public.courses set current_version='1.0.0' where id='SN-903';");
  }
});

test("symulatory i mobilny LMS od 320 px działają klawiaturą", async ({
  page,
}) => {
  test.setTimeout(80_000);
  const a = await verifiedApiUser("Warsztat LMS");
  await a.client.rpc("lms_enroll_free", { course_slug: "pilot-budzet-excel" });
  await a.client.rpc("lms_enroll_free", {
    course_slug: "pilot-warsztat-promptow",
  });
  await fillLogin(page, a);
  await expect(page).toHaveURL(/\/panel$/);
  await page.goto(`${excel}/policz-sume`);
  await page.getByLabel("Formuła", { exact: true }).fill("=C2-B2");
  await page.getByRole("button", { name: "Oblicz" }).click();
  await expect(page.locator(".lms-formula-result")).toContainText(/80,00/);
  await page.getByRole("radio", { name: /SUMA\(C2:C5\)/ }).check();
  await page.getByRole("button", { name: "Sprawdź odpowiedź" }).click();
  await expect(
    page.getByText("Poprawna odpowiedź", { exact: true }),
  ).toBeVisible();
  await page.goto(`${prompt}/warsztat-cztery-czesci`);
  await page.getByLabel("Format odpowiedzi").selectOption("1");
  await expect(page.locator(".lms-workshop pre")).toContainText(
    "Lista pięciu kroków",
  );
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const menu = page.getByRole("button", { name: "Otwórz program kursu" });
  await menu.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("dialog", { name: "Program kursu" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await page.getByRole("button", { name: "Tryb ciemny" }).click();
  await expect(page.locator(".lms-workspace")).toHaveClass(/lms-dark/);
  await page.getByRole("button", { name: "Tryb skupienia" }).click();
  await expect(page.locator(".lms-workspace")).toHaveClass(/lms-focus/);
});
