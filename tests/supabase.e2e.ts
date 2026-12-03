import { test, expect } from "@playwright/test";
import {
  api,
  authTesting,
  confirmInBrowser,
  credentials,
  fillLogin,
  makePassword,
  signUpInBrowser,
  verifiedApiUser,
} from "./supabase-fixture";

test.skip(!authTesting, "Wymagany rzeczywisty lokalny Supabase i Mailpit.");

test("rejestracja, potwierdzenie, logowanie, fuzja ulubionych, ustawienia i wylogowanie", async ({
  page,
}) => {
  test.setTimeout(70_000);
  const user = credentials("konto");
  await signUpInBrowser(page, user, "Anna");
  await fillLogin(page, user);
  await expect(
    page.getByText("Najpierw potwierdź adres e-mail."),
  ).toBeVisible();
  await page.evaluate(() =>
    localStorage.setItem(
      "kursavio:favorites",
      JSON.stringify(["excel-od-podstaw", "excel-od-podstaw"]),
    ),
  );
  await confirmInBrowser(page, user.email, "signup");
  await expect(page).toHaveURL(/\/panel$/);
  await expect(
    page.getByRole("heading", { name: "Witaj, Anna" }),
  ).toBeVisible();
  expect(
    (await page.request.get("/panel")).headers()["cache-control"],
  ).toContain("no-store");
  await page.getByRole("link", { name: "Otwórz ulubione" }).click();
  await expect(
    page.getByRole("link", { name: "Excel od podstaw", exact: true }),
  ).toBeVisible();
  const db = api();
  expect((await db.auth.signInWithPassword(user)).error).toBeNull();
  expect((await db.rpc("get_favorite_slugs")).data).toEqual([
    "excel-od-podstaw",
  ]);
  await page.goto("/panel/ustawienia");
  await page.getByLabel("Imię", { exact: true }).fill("Anna Maria");
  await page.getByLabel("Nazwisko (opcjonalne)").fill("Nowak");
  await page.getByRole("button", { name: "Zapisz profil" }).click();
  await expect(page.getByText("Dane profilu zapisane.")).toBeVisible();
  await page
    .getByRole("checkbox", { name: /Zgadzam się na informacje/ })
    .check();
  await page.getByRole("button", { name: "Zapisz zgodę" }).click();
  await expect(
    page.getByText("Preferencja marketingowa zapisana."),
  ).toBeVisible();
  const exported = await page.request.get("/konto/eksport");
  expect(exported.ok()).toBe(true);
  expect(await exported.json()).toMatchObject({
    email: user.email,
    profile: { first_name: "Anna Maria", last_name: "Nowak" },
    favorites: ["excel-od-podstaw"],
  });
  await page.getByRole("checkbox", { name: /Chcę złożyć wniosek/ }).check();
  await page.getByRole("button", { name: "Złóż wniosek" }).click();
  await expect(
    page.getByText("Wniosek oczekuje na rozpatrzenie."),
  ).toBeVisible();
  await page
    .locator(".account-sidebar")
    .getByRole("button", { name: "Wyloguj się" })
    .click();
  await expect(page).toHaveURL(/\/$/);
  const denied = await page.request.get("/konto/eksport");
  expect(denied.status()).toBe(401);
  await page.goto("/panel/ustawienia");
  await expect(page).toHaveURL(/\/logowanie\?dalej=/);
});

test("reset wymaga linku z poczty i pozwala użyć nowego hasła", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const user = await verifiedApiUser("Reset QA");
  await fillLogin(page, user);
  await expect(page).toHaveURL(/\/panel$/);
  await page.goto("/reset-hasla");
  await expect(
    page.getByRole("button", { name: "Ustaw nowe hasło" }),
  ).toBeDisabled();
  await page.goto("/zapomniane-haslo");
  await page.getByLabel("Adres e-mail").fill(user.email);
  await page.getByRole("button", { name: "Wyślij wiadomość" }).click();
  await expect(page.getByText(/otrzymasz wiadomość/)).toBeVisible();
  await confirmInBrowser(page, user.email, "recovery");
  await expect(page).toHaveURL(/\/reset-hasla$/);
  const password = makePassword();
  await page.getByLabel("Nowe hasło", { exact: true }).fill(password);
  await page.getByLabel("Powtórz hasło", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Ustaw nowe hasło" }).click();
  await expect(
    page.getByText("Hasło zostało zmienione. Zaloguj się ponownie."),
  ).toBeVisible();
  await fillLogin(page, { email: user.email, password });
  await expect(page).toHaveURL(/\/panel$/);
});

test("zmiana hasła wymaga bieżącego hasła, a zmiana e-maila obu skrzynek", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const user = await verifiedApiUser("Zmiana danych QA");
  await fillLogin(page, user);
  await expect(page).toHaveURL(/\/panel$/);
  await page.goto("/panel/ustawienia");
  const replacement = credentials("zmiana");
  const passwordForm = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Hasło", exact: true }),
  });
  const savePassword = async (current: string) => {
    await passwordForm
      .getByLabel("Bieżące hasło", { exact: true })
      .fill(current);
    await passwordForm
      .getByLabel("Nowe hasło", { exact: true })
      .fill(replacement.password);
    await passwordForm
      .getByLabel("Powtórz nowe hasło", { exact: true })
      .fill(replacement.password);
    await passwordForm
      .getByRole("button", { name: "Zmień hasło", exact: true })
      .click();
  };
  await savePassword(makePassword());
  await expect(
    passwordForm.getByText(/Nie udało się potwierdzić bieżącego hasła/),
  ).toBeVisible();
  await savePassword(user.password);
  await expect(
    passwordForm.getByText("Hasło zostało zmienione.", { exact: true }),
  ).toBeVisible();
  expect((await api().auth.signInWithPassword(user)).error).not.toBeNull();
  await page.getByLabel("Nowy adres e-mail").fill(replacement.email);
  await page
    .getByLabel("Bieżące hasło do zmiany adresu", { exact: true })
    .fill(replacement.password);
  await page.getByRole("button", { name: "Wyślij potwierdzenie" }).click();
  await expect(page.getByText(/Sprawdź obie skrzynki/)).toBeVisible();
  await confirmInBrowser(page, user.email, "email_change");
  await expect(page.getByText(/sprawdź również drugą skrzynkę/)).toBeVisible();
  expect(
    (await api().auth.signInWithPassword(replacement)).error,
  ).not.toBeNull();
  await confirmInBrowser(page, replacement.email, "email_change");
  await expect(page).toHaveURL(/\/panel$/);
  expect((await api().auth.signInWithPassword(replacement)).error).toBeNull();
});

test("API wymusza RLS, izolację ulubionych, rolę student i prywatną publikację", async ({
  page,
}) => {
  const a = await verifiedApiUser("Uprawnienia A");
  const b = await verifiedApiUser("Uprawnienia B");
  const own = await a.client
    .from("user_roles")
    .select("role")
    .eq("user_id", a.id)
    .single();
  expect(own.data?.role).toBe("student");
  expect(
    (
      await api().auth.signUp({
        ...credentials("nieaktualne-dokumenty"),
        options: {
          data: {
            first_name: "Brak zgód",
            terms_version: "stale",
            privacy_version: "stale",
          },
        },
      })
    ).error,
  ).not.toBeNull();
  const other = await a.client
    .from("profiles")
    .select("first_name")
    .eq("user_id", b.id);
  expect(other.data).toEqual([]);
  const changed = await a.client
    .from("profiles")
    .update({ first_name: "AA" })
    .eq("user_id", b.id)
    .select("first_name");
  expect(changed.data).toEqual([]);
  expect(
    (
      await a.client
        .from("user_roles")
        .update({ role: "admin" })
        .eq("user_id", a.id)
    ).error,
  ).not.toBeNull();
  expect(
    (
      await a.client.rpc("set_account_role", {
        target: b.id,
        new_role: "admin",
      })
    ).error,
  ).not.toBeNull();
  expect(
    (
      await a.client.rpc("admin_grant_access", {
        target_user: a.id,
        target_course: "SN-101",
      })
    ).error,
  ).not.toBeNull();
  expect(
    (
      await a.client.from("course_entitlements").insert({
        user_id: a.id,
        course_id: "SN-101",
        source: "admin",
        source_reference: "qa",
      })
    ).error,
  ).not.toBeNull();
  expect(
    (
      await a.client.rpc("merge_favorite_courses", {
        slugs: ["chatgpt-od-podstaw", "chatgpt-od-podstaw"],
      })
    ).data,
  ).toEqual(["chatgpt-od-podstaw"]);
  expect((await b.client.rpc("get_favorite_slugs")).data).toEqual([]);
  expect(
    (await b.client.from("favorites").select("course_id").eq("user_id", a.id))
      .data,
  ).toEqual([]);
  const published = await api().rpc("get_public_catalog");
  expect(published.error).toBeNull();
  expect(
    published.data.courses.filter(
      (c: { status: string }) => c.status === "coming_soon",
    ),
  ).toHaveLength(100);
  expect(
    published.data.courses.some(
      (c: { status: string }) => c.status === "draft",
    ),
  ).toBe(false);
  expect(
    (await api().from("lesson_bodies").select("markdown")).error,
  ).not.toBeNull();
  expect(
    (
      await a.client.rpc("get_entitled_lesson", {
        course_slug: "kurs-qa-prywatny",
      })
    ).data,
  ).toBeNull();
  await fillLogin(page, a);
  await expect(page).toHaveURL(/\/panel$/);
  const admin = await page.goto("/administracja");
  expect(admin?.status()).toBe(404);
  await expect(
    page.getByRole("link", { name: "Administracja", exact: true }),
  ).toBeHidden();
});

test("prywatny materiał ma podpisany link wyłącznie dla uprawnionego konta", async ({
  page,
}) => {
  test.skip(
    process.env.KURSAVIO_TEST_STORAGE !== "true",
    "Wymagana lokalna próbka prywatnego materiału.",
  );
  const a = await verifiedApiUser("Materiał QA");
  const b = await verifiedApiUser("Bez dostępu QA");
  const material = "/materialy/04037ffe-4642-4c7b-8c23-2d39d486167a";
  const object = "qa/paid-sample.txt";
  expect(
    (await api().storage.from("kursavio-private-materials").download(object))
      .error,
  ).not.toBeNull();
  expect(
    (
      await b.client.storage
        .from("kursavio-private-materials")
        .createSignedUrl(object, 60)
    ).error,
  ).not.toBeNull();
  expect((await page.request.get(material)).status()).toBe(404);

  // The explicitly seeded test owner uses the actual administrative RPC.
  const ownerEmail = process.env.KURSAVIO_TEST_OWNER_EMAIL;
  const ownerPassword = process.env.KURSAVIO_TEST_OWNER_PASSWORD;
  if (!ownerEmail || !ownerPassword)
    throw new Error("Brak zweryfikowanego właściciela lokalnych testów.");
  const owner = api();
  expect(
    (
      await owner.auth.signInWithPassword({
        email: ownerEmail,
        password: ownerPassword,
      })
    ).error,
  ).toBeNull();
  expect(
    (
      await owner.rpc("admin_grant_access", {
        target_user: a.id,
        target_course: "SN-990",
      })
    ).error,
  ).toBeNull();
  expect(
    (
      await owner.rpc("admin_grant_access", {
        target_user: a.id,
        target_course: "SN-990",
      })
    ).error,
  ).toBeNull();

  await fillLogin(page, a);
  await expect(page).toHaveURL(/\/panel$/);
  const signed = await page.request.get(material, { maxRedirects: 0 });
  expect(signed.status()).toBe(303);
  expect(signed.headers()["cache-control"]).toContain("no-store");
  const downloaded = await page.request.get(signed.headers().location);
  expect(downloaded.ok()).toBe(true);
  expect(await downloaded.text()).toContain("QA wyłącznie");
  expect(
    (
      await b.client.rpc("get_material_key", {
        material_id: material.split("/").at(-1),
      })
    ).data,
  ).toBeNull();
});
