import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { api, fillLogin, verifiedApiUser } from "./supabase-fixture";
import {
  adminOpen,
  adminTesting,
  browserSession,
  staff,
  totp,
  verifyMfa,
} from "./admin-fixture";

import {
  ai,
  answerAll,
  assessmentTesting,
  attemptDoc,
  issueDoc,
  satisfyExam,
  startAttempt,
} from "./assessment-fixture";

test.skip(
  !adminTesting,
  "Wymagana lokalna baza administracji z Auth, PostgREST i Storage.",
);
const catalog = (section: string, filters: Record<string, unknown> = {}) => ({
  section,
  filters,
});
const mutation = (operation: string, payload: Record<string, unknown>) => ({
  operation,
  payload,
});
const quote = (prefix: string) => prefix + "-" + randomUUID().slice(0, 8);

test("pięć ról, rzeczywiste uwierzytelnianie AAL2 i blokada eskalacji", async ({
  page,
}) => {
  test.setTimeout(80000);
  const [student, editor, support, admin, owner] = await Promise.all([
    staff("student", "Student QA"),
    staff("editor", "Redaktor QA"),
    staff("support", "Obsługa QA"),
    staff("admin", "Administrator QA"),
    staff("superadmin", "Alicja QA"),
  ]);
  const matrix = [
    [student, false, false, false, false, false],
    [editor, true, true, false, false, false],
    [support, true, false, true, false, false],
    [admin, true, true, true, true, false],
    [owner, true, true, true, true, true],
  ] as const;
  for (const [member, desk, academy, customers, pricing, settings] of matrix) {
    const checks = await Promise.all([
      member.client.rpc("admin_desk", catalog("dashboard")),
      member.client.rpc("admin_catalog", catalog("courses")),
      member.client.rpc("admin_desk", catalog("customers")),
      member.client.rpc("admin_catalog", catalog("pricing")),
      member.client.rpc("admin_desk", catalog("settings")),
    ]);
    expect(checks.map((result) => result.error === null)).toEqual([
      desk,
      academy,
      customers,
      pricing,
      settings,
    ]);
  }
  expect(
    (await support.client.rpc("admin_assessments", catalog("banks"))).error
      ?.code,
  ).toBe("42501");
  expect(
    (
      await editor.client.rpc("set_account_role", {
        target: student.id,
        new_role: "superadmin",
      })
    ).error?.code,
  ).toBe("42501");
  expect(
    (
      await owner.client.rpc("set_account_role", {
        target: student.id,
        new_role: "editor",
      })
    ).error?.message,
  ).toBe("admin_mfa_required");
  await fillLogin(page, student);
  await expect(page).toHaveURL(/\/panel$/);
  expect((await page.goto("/administracja"))?.status()).toBe(404);
  const factor = await owner.client.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: "QA autoryzacji",
  });
  expect(factor.error).toBeNull();
  // Verify enrollment once with Auth, then exercise the separate browser challenge.
  const enrolled = factor.data!;
  expect(
    (
      await owner.client.auth.mfa.challengeAndVerify({
        factorId: enrolled.id,
        code: totp(enrolled.totp.secret),
      })
    ).error,
  ).toBeNull();
  await page.context().clearCookies();
  await fillLogin(page, owner);
  await expect(page).toHaveURL(/\/panel$/);
  await adminOpen(page, "mfa", "Zabezpieczenie konta");
  await page.getByRole("button", { name: "Rozpocznij potwierdzanie" }).click();
  await page
    .getByRole("textbox", { name: "Kod z aplikacji" })
    .fill(totp(enrolled.totp.secret));
  await page.getByRole("button", { name: "Potwierdź kod" }).click();
  await expect(page).toHaveURL(/\/administracja$/);
  await expect(
    page.getByRole("heading", { name: "Pulpit administratora" }),
  ).toBeVisible();
  expect(
    (
      await owner.client.rpc("set_account_role", {
        target: student.id,
        new_role: "editor",
      })
    ).error,
  ).toBeNull();
  expect(
    (
      await owner.client.rpc("set_account_role", {
        target: owner.id,
        new_role: "student",
      })
    ).error?.code,
  ).toBe("42501");
});

test("katalog z rewizją, ceny historyczne, blokada publikacji i bezpieczny CSV", async ({
  page,
}) => {
  test.setTimeout(65000);
  const [owner, editor] = await Promise.all([
    staff("superadmin"),
    staff("editor", "Redaktor QA"),
  ]);
  await verifyMfa(owner);
  const slug = quote("qa-kurs"),
    name = "=HYPERLINK Kurs QA " + slug;
  const created = await editor.client.rpc(
    "admin_catalog_update",
    mutation("create", {
      title: name,
      slug,
      category: "ai",
      subject: "Modele językowe",
    }),
  );
  expect(created.error).toBeNull();
  const id = created.data.id as string;
  const detail = await editor.client.rpc(
    "admin_catalog",
    catalog("course", { id }),
  );
  const revision = detail.data.editorial.revision as number;
  const edit = {
    id,
    version: "0.1.0",
    revision,
    title: name,
    summary: "Opis testowego kursu",
    description: "Dłuższa treść kursu do sprawdzenia",
    category: "ai",
    subject: "Modele językowe",
    level: "podstawowy",
    access: "paid",
    goals: ["Rozpoznaje składniki formularza"],
    audience: ["Nowi użytkownicy"],
    prerequisites: ["Podstawy obsługi komputera"],
    formats: ["tekst"],
    tags: [],
    minutes: 30,
    expert: true,
    cover: "excel-od-podstaw",
    seo_title: "Kurs testowy",
    seo_description: "Opis kursu testowego.",
  };
  const competing = await Promise.all([
    editor.client.rpc("admin_catalog_update", mutation("edit", edit)),
    editor.client.rpc(
      "admin_catalog_update",
      mutation("edit", { ...edit, description: "Równoległa treść" }),
    ),
  ]);
  expect(competing.filter((result) => result.error === null)).toHaveLength(1);
  expect(competing.find((result) => result.error)?.error?.message).toBe(
    "admin_conflict",
  );
  const reason = "Zatwierdzona operacja w lokalnej próbie";
  expect(
    (
      await owner.client.rpc(
        "admin_catalog_update",
        mutation("price", {
          id: "course:" + id,
          price_id: 0,
          amount: 2999,
          reason,
        }),
      )
    ).error,
  ).toBeNull();
  const result = await owner.client.rpc(
    "admin_catalog",
    catalog("price_history", { id: "course:" + id }),
  );
  expect(
    (
      await owner.client.rpc(
        "admin_catalog_update",
        mutation("price", {
          id: "course:" + id,
          price_id: result.data[0].id,
          amount: 3999,
          reason,
        }),
      )
    ).error,
  ).toBeNull();
  const history = await owner.client.rpc(
    "admin_catalog",
    catalog("price_history", { id: "course:" + id }),
  );
  expect(
    history.data.map((row: { amount_grosze: number }) => row.amount_grosze),
  ).toEqual([3999, 2999]);
  const review = await editor.client.rpc(
    "admin_catalog_update",
    mutation("review", {
      id,
      version: "0.1.0",
      revision: revision + 1,
      state: "review",
    }),
  );
  expect(review.error).toBeNull();
  const checks = Object.fromEntries(
    [
      "design",
      "illustrations",
      "practice",
      "solutions",
      "technical",
      "substantive",
      "rights",
      "expert",
    ].map((key) => [key, true]),
  );
  expect(
    (
      await owner.client.rpc(
        "admin_catalog_update",
        mutation("review_approve", {
          id,
          version: "0.1.0",
          revision: revision + 2,
          checks,
          reason,
        }),
      )
    ).error?.message,
  ).toBe("admin_review_required");
  expect(
    (
      await owner.client.rpc(
        "admin_catalog_update",
        mutation("publish", {
          id,
          version: "0.1.0",
          revision: revision + 2,
          reason,
          confirmed: true,
        }),
      )
    ).error?.message,
  ).toBe("admin_publication_incomplete");
  expect(
    (await api().rpc("get_public_catalog")).data.courses.some(
      (course: { id: string }) => course.id === id,
    ),
  ).toBe(false);
  await browserSession(page, owner);
  await adminOpen(page, "kursy?q=" + id, "Kursy");
  await expect(page.getByRole("link", { name, exact: true })).toBeVisible();
  const csv = await page.request.get("/administracja/kursy/eksport?q=" + id);
  expect(csv.ok()).toBeTruthy();
  expect(csv.headers()["cache-control"]).toContain("no-store");
  expect(await csv.text()).toContain("\"'=HYPERLINK");
  const cid = quote("qa-kategoria"),
    category = {
      id: cid,
      revision: 0,
      title: "Nowa kategoria QA",
      short: "Kategoria QA",
      description: "Opis lokalny",
      color: "#5144d1",
      tint: "#eeebff",
      icon: "compass",
      position: 35,
      visible: false,
      subjects: ["Podkategoria"],
    };
  expect(
    (
      await editor.client.rpc(
        "admin_catalog_update",
        mutation("category", category),
      )
    ).error,
  ).toBeNull();
  expect(
    (
      await editor.client.rpc(
        "admin_catalog_update",
        mutation("category", {
          ...category,
          title: "Kategoria po zmianie",
          revision: 1,
        }),
      )
    ).error,
  ).toBeNull();
});

test("Storage przyjmuje zweryfikowany plik i odrzuca złą sygnaturę", async ({
  page,
}) => {
  test.setTimeout(65000);
  const [operator, student] = await Promise.all([
    staff("admin"),
    verifiedApiUser("Prywatny materiał QA"),
  ]);
  await browserSession(page, operator);
  await adminOpen(page, "materialy", "Biblioteka materiałów");
  const objectName = quote("qa-material") + ".txt";
  const upload = {
    request: randomUUID(),
    course: "SN-901",
    version: "1.0.0",
    module: "1",
    lesson: "1",
    file_version: "1.0.0",
    description: "Prywatny materiał testowy",
  };
  const response = await page.request.post("/administracja/materialy/plik", {
    headers: { origin: new URL(page.url()).origin },
    multipart: {
      ...upload,
      file: {
        name: objectName,
        mimeType: "application/octet-stream",
        buffer: Buffer.from("Prywatne polskie ćwiczenie.\n"),
      },
    },
  });
  expect(response.status(), await response.text()).toBe(201);
  const result = await operator.client.rpc(
    "admin_media",
    catalog("list", { q: objectName }),
  );
  const material = result.data.rows[0];
  expect(material.display_name).toBe(objectName);
  expect(material.published).toBe(false);
  const path = "/administracja/materialy/pobierz/" + material.id;
  const file = await page.request.get(path);
  expect(file.ok()).toBeTruthy();
  expect(await file.text()).toContain("polskie ćwiczenie");
  const raw = await operator.client.rpc(
    "admin_media",
    catalog("file", { id: material.id }),
  );
  expect(
    (
      await student.client.storage
        .from("kursavio-private-materials")
        .download(raw.data.key)
    ).error,
  ).not.toBeNull();
  const bad = await page.request.post("/administracja/materialy/plik", {
    headers: { origin: new URL(page.url()).origin },
    multipart: {
      ...upload,
      request: randomUUID(),
      file: {
        name: "dane.png",
        mimeType: "image/png",
        buffer: Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>"),
      },
    },
  });
  expect(bad.status()).toBe(415);
  const denied = await page.request.post("/administracja/materialy/plik", {
    headers: { origin: "https://example.test" },
    multipart: { ...upload },
  });
  expect(denied.status()).toBe(403);
  const direct = await operator.client.rpc(
    "admin_media_update",
    mutation("reserve", {
      ...upload,
      request: randomUUID(),
      name: "obejscie.png",
      extension: "png",
      bytes: 5,
    }),
  );
  expect(direct.error).toBeNull();
  expect(
    (
      await operator.client.rpc(
        "admin_media_update",
        mutation("finish", { id: direct.data.id, proof: "00" }),
      )
    ).error?.message,
  ).toBe("admin_upload_unverified");
});

test("bank wersjonuje pytania, egzamin waliduje pulę, a klucz wymaga MFA", async ({
  page,
}) => {
  test.setTimeout(65000);
  const [editor, owner, student] = await Promise.all([
    staff("editor", "Redaktor QA"),
    staff("superadmin"),
    verifiedApiUser("Izolacja banku QA"),
  ]);
  await Promise.all([verifyMfa(editor), verifyMfa(owner)]);
  const name = quote("Bank kontrolny");
  const bank = await editor.client.rpc(
    "admin_assessments_update",
    mutation("bank", { course: "SN-901", version: "1.0.0", title: name }),
  );
  expect(bank.error).toBeNull();
  const b = bank.data.id as string;
  const authored = {
    code: "kontrola-qa",
    edition: 1,
    module: 1,
    topic: "Sprawdzenie odwołań",
    objective: "Rozpoznaje adres komórki",
    difficulty: 1,
    points: 1,
    kind: "single",
    prompt: "Która odpowiedź jest prawidłowym odwołaniem do komórki?",
    data: { context: { kind: "plain" } },
    choices: [
      { id: "a", text: "A1" },
      { id: "b", text: "1A" },
    ],
    correct: "a",
    explanation: "Kolumna przed numerem wiersza.",
    quality: "draft",
    published: false,
  };
  const fresh = await editor.client.rpc(
    "admin_assessments_update",
    mutation("question", { bank: b, question: authored }),
  );
  expect(fresh.error).toBeNull();
  const question = fresh.data.id as string;
  const projected = await editor.client.rpc(
    "admin_assessments",
    catalog("question", { id: question }),
  );
  expect(projected.data.question.correct).toBeUndefined();
  expect(
    (
      await student.client.rpc(
        "admin_assessments",
        catalog("answer_key", { id: question }),
      )
    ).error?.code,
  ).toBe("42501");
  const why = "Oryginalny lokalny przykład, ręczna weryfikacja";
  expect(
    (
      await owner.client.rpc(
        "admin_assessments_update",
        mutation("approve", {
          id: question,
          edition: 1,
          revision: 1,
          state: "reviewed",
          reason: why,
        }),
      )
    ).error,
  ).toBeNull();
  const config = {
    bank_id: b,
    slug: quote("egzamin-qa"),
    kind: "knowledge",
    title: "Konfiguracja kontrolna",
    summary: "Próba walidacji puli",
    question_count: 2,
    pass_percent: 80,
    difficulties: [1],
    module_minimums: { "1": 1 },
  };
  const draft = await editor.client.rpc(
    "admin_assessments_update",
    mutation("exam", { config }),
  );
  expect(draft.error).toBeNull();
  const exam = draft.data.id as string;
  expect(
    (
      await owner.client.rpc(
        "admin_assessments_update",
        mutation("activate", {
          id: exam,
          revision: 1,
          confirmed: true,
          reason: why,
        }),
      )
    ).error?.message,
  ).toBe("admin_pool_too_small");
  expect(
    (
      await editor.client.rpc(
        "admin_assessments_update",
        mutation("exam", {
          id: exam,
          revision: 1,
          config: { ...config, question_count: 1 },
        }),
      )
    ).error,
  ).toBeNull();
  expect(
    (
      await owner.client.rpc(
        "admin_assessments_update",
        mutation("activate", {
          id: exam,
          revision: 2,
          confirmed: true,
          reason: why,
        }),
      )
    ).error,
  ).toBeNull();
  const revised = await editor.client.rpc(
    "admin_assessments_update",
    mutation("question", {
      id: question,
      bank: b,
      edition: 1,
      revision: 2,
      new_edition: true,
      question: {
        ...authored,
        prompt: "Rozpoznaj odwołanie do komórki arkusza.",
      },
    }),
  );
  expect(revised.error).toBeNull();
  expect(revised.data.edition).toBe(2);
  await browserSession(page, editor);
  await adminOpen(page, "pytania/" + question, "Edycja pytania");
  expect(await page.content()).not.toContain(authored.explanation);
  await page.getByRole("button", { name: "Otwórz klucz odpowiedzi" }).click();
  await expect(
    page.getByRole("textbox", { name: "Prawidłowa odpowiedź" }),
  ).toHaveValue("a");
});

test("odrębne źródła dostępu i prywatne odpowiedzi obsługi", async () => {
  const [operator, support, student, other] = await Promise.all([
    staff("admin"),
    staff("support"),
    verifiedApiUser("Kursant QA"),
    verifiedApiUser("Inny kursant QA"),
  ]);
  const reason = "Lokalny dostęp do testowego kursu";
  const reference = randomUUID();
  expect(
    (
      await student.client.rpc("lms_enroll_free", {
        course_slug: "pilot-budzet-excel",
      })
    ).data,
  ).toBe(true);
  expect(
    (
      await operator.client.rpc(
        "admin_desk_update",
        mutation("grant", {
          id: student.id,
          course: "SN-901",
          reference,
          reason,
        }),
      )
    ).error,
  ).toBeNull();
  expect(
    (
      await operator.client.rpc(
        "admin_desk_update",
        mutation("revoke", {
          id: student.id,
          course: "SN-901",
          reference,
          reason,
          confirmed: true,
        }),
      )
    ).error,
  ).toBeNull();
  const data = await student.client
    .from("course_entitlements")
    .select("source,revoked_at")
    .eq("course_id", "SN-901");
  expect(data.data).toEqual(
    expect.arrayContaining([
      { source: "free_enrollment", revoked_at: null },
      { source: "admin", revoked_at: expect.any(String) },
    ]),
  );
  const opened = await student.client.rpc("support_self_send", {
    case_id: null,
    category: "technical",
    title: "Próba kolejki QA",
    body: "Zgłoszenie z lokalnego konta.",
  });
  expect(opened.error).toBeNull();
  const id = opened.data;
  const caseBase = {
    id,
    state: "working",
    priority: "normal",
    assignee: support.id,
  };
  expect(
    (
      await support.client.rpc(
        "admin_desk_update",
        mutation("case", {
          ...caseBase,
          revision: 1,
          kind: "note",
          message: "Wyłącznie wewnętrzna notatka",
        }),
      )
    ).error,
  ).toBeNull();
  expect(
    (
      await support.client.rpc(
        "admin_desk_update",
        mutation("case", {
          ...caseBase,
          revision: 2,
          kind: "reply",
          message: "Odpowiedź dla kursanta",
        }),
      )
    ).error,
  ).toBeNull();
  const view = await student.client.rpc("support_self", { case_id: id });
  expect(JSON.stringify(view.data)).toContain("Odpowiedź dla kursanta");
  expect(JSON.stringify(view.data)).not.toContain("wewnętrzna");
  expect(
    (await other.client.rpc("support_self", { case_id: id })).data,
  ).toEqual([]);
  expect(
    JSON.stringify((await student.client.rpc("export_account")).data),
  ).toContain("Odpowiedź dla kursanta");
});

test("publikacja CMS, przywrócenie wersji, dokumenty i audyt", async ({
  page,
}) => {
  test.setTimeout(65000);
  const [owner, editor] = await Promise.all([
    staff("superadmin"),
    staff("editor"),
  ]);
  await verifyMfa(owner);
  const slug = quote("artykul-kontrolny");
  const value = {
    title: "Wersja artykułu QA",
    description: "Opis artykułu do kontroli",
    category: "Testy",
    minutes: 5,
    tags: ["test"],
    sections: [["Sprawdzenie", "Treść testowa wersji pierwszej."]],
  };
  const input = { kind: "blog", slug, revision: 0, value };
  expect(
    (await editor.client.rpc("admin_content_update", mutation("save", input)))
      .error,
  ).toBeNull();
  expect(
    (await api().rpc("website_public", { content_kind: "blog", target: slug }))
      .data,
  ).toEqual([]);
  const reason = "Kontrola publikacji w bazie lokalnej";
  expect(
    (
      await owner.client.rpc(
        "admin_content_update",
        mutation("publish", {
          kind: "blog",
          slug,
          revision: 1,
          confirmed: true,
          reason,
        }),
      )
    ).error,
  ).toBeNull();
  await page.goto("/blog/" + slug);
  await expect(page.getByRole("heading", { name: value.title })).toBeVisible();
  expect(
    (
      await editor.client.rpc(
        "admin_content_update",
        mutation("save", {
          ...input,
          revision: 2,
          value: { ...value, title: "Druga wersja QA" },
        }),
      )
    ).error,
  ).toBeNull();
  expect(
    (
      await owner.client.rpc(
        "admin_content_update",
        mutation("publish", {
          kind: "blog",
          slug,
          revision: 3,
          confirmed: true,
          reason,
        }),
      )
    ).error,
  ).toBeNull();
  expect(
    (
      await owner.client.rpc(
        "admin_content_update",
        mutation("restore", {
          kind: "blog",
          slug,
          revision: 4,
          edition: 2,
          confirmed: true,
          reason,
        }),
      )
    ).error,
  ).toBeNull();
  expect(
    (await api().rpc("website_public", { content_kind: "blog", target: slug }))
      .data[0].data.title,
  ).toBe(value.title);
  const legal = quote("qa-dok"),
    document = {
      kind: "terms",
      version: legal,
      title: "Szkic regulaminu QA",
      body: "Robocza zawartość testowego regulaminu.",
    };
  expect(
    (
      await owner.client.rpc(
        "admin_content_update",
        mutation("legal_save", document),
      )
    ).error,
  ).toBeNull();
  expect(
    (await api().rpc("get_legal_documents")).data.some(
      (row: { version: string }) => row.version === legal,
    ),
  ).toBe(false);
  const audit = await owner.client.rpc(
    "admin_desk",
    catalog("audit", { q: slug }),
  );
  expect(
    audit.data.rows.map((row: { action: string }) => row.action),
  ).toContain("website_restore");
  expect(
    (await editor.client.rpc("admin_desk", catalog("audit"))).error?.code,
  ).toBe("42501");
  expect(
    (
      await owner.client.rpc(
        "admin_content_update",
        mutation("archive", {
          kind: "blog",
          slug,
          revision: 5,
          confirmed: true,
          reason,
        }),
      )
    ).error,
  ).toBeNull();
});

test("operator pobiera wystawiony certyfikat w administracji, redaktor otrzymuje odmowę", async ({
  page,
}) => {
  test.skip(
    !assessmentTesting,
    "Wymagany rzeczywisty lokalny kurs i wydawanie certyfikatów.",
  );
  test.setTimeout(60_000);
  const [operator, editor, student] = await Promise.all([
    staff("admin"),
    staff("editor"),
    verifiedApiUser("Certyfikat administracji QA"),
  ]);
  await satisfyExam(student, ai);
  const id = await startAttempt(student, ai.slug);
  await answerAll(student, await attemptDoc(student, id));
  expect(
    (await student.client.rpc("assessment_finish", { attempt: id })).data,
  ).toBe("passed");
  const document = await issueDoc(student, id, "Alicja", "Przykładowa");
  await browserSession(page, operator);
  await adminOpen(page, "certyfikaty/" + document.id, document.serial);
  const path = "/administracja/certyfikaty/" + document.id + "/plik";
  const download = await page.request.get(path);
  expect(download.ok(), String(download.status())).toBe(true);
  expect(download.headers()["cache-control"]).toContain("no-store");
  expect((await download.body()).subarray(0, 5).toString()).toBe("%PDF-");
  await page.context().clearCookies();
  await browserSession(page, editor);
  expect((await page.request.get(path)).status()).toBe(404);
});
