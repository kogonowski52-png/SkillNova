import { expect, test } from "@playwright/test";
import { api, verifiedApiUser } from "./supabase-fixture";
import {
  ai,
  answerAll,
  assessmentTesting,
  assessmentsPath,
  attemptDoc,
  examSlug,
  excel,
  fixtureCorrect,
  issueDoc,
  localAssessmentSql,
  ownerApi,
  satisfyExam,
  signedIn,
  startAttempt,
} from "./assessment-fixture";

test.skip(
  !assessmentTesting,
  "Wymagana rzeczywista lokalna baza z dwoma bankami Etapu 4.",
);

test("wymagania, losowanie, izolacja, punktacja i współbieżne zakończenie", async () => {
  test.setTimeout(60_000);
  const a = await verifiedApiUser("Egzaminy QA A");
  const b = await verifiedApiUser("Egzaminy QA B");
  expect(
    (
      await api().rpc("assessment_start", {
        course_slug: excel.slug,
        assessment_slug: examSlug,
      })
    ).error,
  ).not.toBeNull();
  const req = { course_slug: excel.slug, assessment_slug: examSlug };
  expect((await a.client.rpc("assessment_start", req)).error).not.toBeNull();
  expect(
    (await a.client.rpc("lms_enroll_free", { course_slug: excel.slug })).data,
  ).toBe(true);
  expect((await a.client.rpc("assessment_start", req)).error?.message).toBe(
    "requirements_missing",
  );
  await satisfyExam(a);
  await satisfyExam(b);
  const starts = await Promise.all([startAttempt(a), startAttempt(a)]);
  expect(starts[0]).toBe(starts[1]);
  const id = starts[0];
  const attempt = await attemptDoc(a, id);
  expect(attempt.questions).toHaveLength(15);
  expect(
    new Set(attempt.questions!.map((question) => question.prompt)).size,
  ).toBe(15);
  const bAttempt = await attemptDoc(b, await startAttempt(b));
  expect(bAttempt.questions?.map((q) => q.prompt)).not.toEqual(
    attempt.questions?.map((q) => q.prompt),
  );
  const privateView = await a.client.rpc("assessment_attempt", { attempt: id });
  for (const question of privateView.data.questions) {
    expect(question).not.toHaveProperty("correct");
    expect(question).not.toHaveProperty("explanation");
  }
  expect(
    (await b.client.rpc("assessment_attempt", { attempt: id })).data,
  ).toBeNull();
  expect(
    (await b.client.rpc("assessment_finish", { attempt: id })).error,
  ).not.toBeNull();
  expect(
    (
      await a.client
        .schema("app_private")
        .from("question_editions")
        .select("correct")
    ).error,
  ).not.toBeNull();
  expect(
    (await a.client.from("exam_passes").insert({ user_id: a.id })).error,
  ).not.toBeNull();
  expect(
    (
      await a.client.rpc("certificate_claim", {
        attempt: id,
        given: "Anna",
        family: "Nowak",
        confirmed: true,
      })
    ).error,
  ).not.toBeNull();
  const invalid = await a.client.rpc("assessment_save", {
    attempt: id,
    question: 999,
    response: "odp-1",
    marked: false,
    expected: 0,
  });
  expect(invalid.error).not.toBeNull();
  const item = attempt.questions![0];
  const conflictExample = {
    attempt: id,
    question: item.position,
    response: null,
    marked: true,
    expected: 0,
  };
  expect(
    (await a.client.rpc("assessment_save", conflictExample)).data?.status,
  ).toBe("saved");
  expect(
    (
      await a.client.rpc("assessment_save", {
        ...conflictExample,
        marked: false,
      })
    ).data?.status,
  ).toBe("conflict");
  const saved = await attemptDoc(a, id);
  await answerAll(a, saved, 12);
  const finishes = await Promise.all([
    a.client.rpc("assessment_finish", { attempt: id }),
    a.client.rpc("assessment_finish", { attempt: id }),
  ]);
  expect(finishes.map((result) => result.data)).toEqual(["passed", "passed"]);
  const completed = await attemptDoc(a, id);
  expect(completed).toMatchObject({
    state: "passed",
    points: 12,
    maximum: 15,
    total: 15,
    answered: 12,
  });
  expect(completed.review).toBeUndefined();
  expect(completed.modules?.map((module) => module.maximum)).toEqual([5, 5, 5]);
  expect(
    (await a.client.rpc("assessment_save", conflictExample)).data?.status,
  ).toBe("closed");
  expect((await a.client.rpc("assessment_start", req)).error?.message).toBe(
    "cooldown",
  );
});

test("przekroczenie czasu, ponowienie i stabilność migawki po nowej wersji egzaminu", async () => {
  test.setTimeout(60_000);
  test.skip(
    !process.env.KURSAVIO_TEST_LMS_DATABASE_CONTAINER,
    "Wymagana lokalna kontrola zegara PostgreSQL.",
  );
  const a = await verifiedApiUser("Czas QA");
  await satisfyExam(a, ai);
  const first = await startAttempt(a, ai.slug);
  const snapshot = await attemptDoc(a, first);
  await answerAll(a, snapshot, 1);
  localAssessmentSql(
    `update app_private.exam_attempts set expires_at=now()-interval '2 seconds' where id='${first}';`,
  );
  expect(
    (await a.client.rpc("assessment_finish", { attempt: first })).data,
  ).toBe("expired");
  expect((await attemptDoc(a, first)).points).toBe(1);
  localAssessmentSql(
    `update app_private.exam_attempts set finished_at=now()-interval '2 minutes' where id='${first}';`,
  );
  const second = await startAttempt(a, ai.slug);
  expect(second).not.toBe(first);
  const repeated = await attemptDoc(a, second);
  expect(repeated.number).toBe(2);

  const previousEdition = localAssessmentSql(
    "select id from app_private.assessments where course_id='SN-902' and kind='final' and current;",
  );
  const secondEdition = localAssessmentSql(`
    insert into app_private.assessments(course_id,course_version,bank_id,slug,edition,kind,title,summary,
      question_count,pass_percent,time_minutes,requires_lessons)
    select e.course_id,e.course_version,e.bank_id,e.slug,
      (select max(x.edition)+1 from app_private.assessments x where x.course_id=e.course_id and x.slug=e.slug),
      e.kind,e.title,'Nowsze wydanie lokalne',10,95,e.time_minutes,e.requires_lessons
    from app_private.assessments e where e.id='${previousEdition}' returning id;`);
  try {
    localAssessmentSql(`
      begin;
      insert into app_private.assessment_question_pool(assessment_id,question_id,question_edition)
        select '${secondEdition}',question_id,question_edition from app_private.assessment_question_pool
        where assessment_id='${previousEdition}';
      update app_private.assessments set current=false where id='${previousEdition}';
      update app_private.assessments set current=true where id='${secondEdition}';
      commit;`);
    expect((await attemptDoc(a, second)).rules.passPercent).toBe(80);
    expect(
      (await attemptDoc(a, second)).questions?.map((q) => q.prompt),
    ).toEqual(repeated.questions?.map((q) => q.prompt));
    expect(
      (await a.client.rpc("assessment_finish", { attempt: second })).data,
    ).toBe("failed");
    const replacement = await attemptDoc(a, await startAttempt(a, ai.slug));
    expect(replacement.rules.passPercent).toBe(95);
    expect(replacement.questions).toHaveLength(10);
    await a.client.rpc("assessment_finish", { attempt: replacement.id });
  } finally {
    localAssessmentSql(`begin;
      update app_private.assessments set current=false where id='${secondEdition}';
      update app_private.assessments set current=true where id='${previousEdition}';
      commit;`);
  }
});

test("odpowiedź w Chromium zapisuje się po odświeżeniu i quiz odsłania wyjaśnienia po wysłaniu", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const user = await verifiedApiUser("Kursant Quiz QA");
  expect(
    (await user.client.rpc("lms_enroll_free", { course_slug: excel.slug }))
      .data,
  ).toBe(true);
  await signedIn(page, user);
  await page.goto(assessmentsPath(excel.slug, "quiz-modul-1"));
  await page.getByRole("button", { name: "Rozpocznij podejście" }).click();
  await expect(page).toHaveURL(/\/podejscia\//);
  const id = page.url().split("/").at(-1)!;
  await expect(page.locator("#current-question")).toBeVisible();
  expect((await page.content()).includes("Poprawna odpowiedź ·")).toBe(false);
  const open = await attemptDoc(user, id);
  const first = open.questions![0];
  const controls =
    first.kind === "multiple"
      ? page.getByRole("checkbox")
      : page.getByRole("radio");
  await controls.first().check();
  await expect(
    page.getByText("Odpowiedź zapisana", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Do powtórki" }).click();
  await expect(
    page.getByRole("button", { name: /Pytanie 1, do powtórki/ }),
  ).toBeVisible();
  await expect
    .poll(async () => (await attemptDoc(user, id)).questions?.[0].flagged)
    .toBe(true);
  await page.reload();
  await expect(controls.first()).toBeChecked();
  const restored = await attemptDoc(user, id);
  await answerAll(user, restored);
  await page.reload();
  await page
    .getByRole("button", { name: "Zakończ podejście", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Potwierdzenie zakończenia" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Potwierdź zakończenie" }).click();
  await expect(
    page.getByRole("heading", { name: "Podejście zaliczone" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Odpowiedzi i wyjaśnienia" }),
  ).toBeVisible();
  const completed = await attemptDoc(user, id);
  expect(completed.review?.[0].correct).toEqual(fixtureCorrect(first.prompt));
  await page.goto("/panel/egzaminy");
  await expect(
    page.getByRole("heading", { name: "Historia podejść" }),
  ).toBeVisible();
  await expect(
    page.getByRole("cell", { name: "100% Najlepszy 100%" }),
  ).toBeVisible();
});

test("certyfikat powstaje raz, pobiera się z prywatnego Storage i można go skorygować", async ({
  page,
  browser,
}, testInfo) => {
  test.setTimeout(95_000);
  const user = await verifiedApiUser("Dokument QA");
  const other = await verifiedApiUser("Dokument obcy QA");
  await satisfyExam(user);
  const id = await startAttempt(user);
  await answerAll(user, await attemptDoc(user, id));
  expect(
    (await user.client.rpc("assessment_finish", { attempt: id })).data,
  ).toBe("passed");
  const options = {
    attempt: id,
    given: "Łucja Maria",
    family: "Źródełko-Świątek",
    confirmed: true,
  };
  expect(
    (
      await user.client.rpc("certificate_claim", {
        ...options,
        confirmed: false,
      })
    ).error,
  ).not.toBeNull();
  const claims = await Promise.all([
    user.client.rpc("certificate_claim", options),
    user.client.rpc("certificate_claim", options),
  ]);
  expect(claims[0].data).toBe(claims[1].data);
  const cert = await issueDoc(user, id);
  const route = `/certyfikaty/pliki/${cert.id}`;
  expect((await page.request.get(route)).status()).toBe(404);
  expect(
    (await other.client.rpc("certificate_detail", { document: cert.id })).data,
  ).toBeNull();
  expect(
    (
      await other.client.rpc("certificate_admin_revoke", {
        document: cert.id,
        reason: "Niedozwolony test",
      })
    ).error,
  ).not.toBeNull();
  await signedIn(page, user);
  const [download, secondDownload] = await Promise.all([
    page.request.get(route),
    page.request.get(route),
  ]);
  expect(secondDownload.ok()).toBe(true);
  expect((await download.body()).equals(await secondDownload.body())).toBe(
    true,
  );
  expect(download.ok()).toBe(true);
  expect(download.headers()["cache-control"]).toContain("no-store");
  expect((await download.body()).subarray(0, 5).toString()).toBe("%PDF-");
  await testInfo.attach("certyfikat-testowy", {
    body: await download.body(),
    contentType: "application/pdf",
  });
  await testInfo.attach("cel-qr", {
    body: new URL(`/weryfikacja/${cert.token}`, cert.origin).href,
    contentType: "text/plain",
  });
  const key = `${user.id}/${cert.id}.pdf`;
  expect(
    (
      await user.client.storage
        .from("kursavio-private-certificates")
        .download(key)
    ).error,
  ).toBeNull();
  expect(
    (
      await other.client.storage
        .from("kursavio-private-certificates")
        .download(key)
    ).error,
  ).not.toBeNull();
  expect(
    (
      await other.client.storage
        .from("kursavio-private-certificates")
        .upload(key, new Blob(["fałszywy PDF"]))
    ).error,
  ).not.toBeNull();
  await page.goto(`/panel/certyfikaty/${cert.id}`);
  await expect(page.locator("canvas")).toBeVisible({ timeout: 25_000 });
  const guest = await browser.newContext({
    baseURL: new URL(page.url()).origin,
  });
  try {
    const verify = await guest.newPage();
    await verify.goto(`/weryfikacja/${cert.token}`);
    await expect(
      verify.getByRole("heading", { name: "Certyfikat ważny" }),
    ).toBeVisible();
    await expect(verify.getByText(cert.last, { exact: true })).toHaveCount(0);
    await verify.getByLabel("Nazwisko z dokumentu").fill(cert.last);
    await verify.getByRole("button", { name: "Sprawdź zgodność" }).click();
    await expect(
      verify.getByText("Nazwisko jest zgodne z certyfikatem."),
    ).toBeVisible();
    for (let n = 0; n < 4; n++)
      expect(
        (
          await api().rpc("certificate_check_surname", {
            token: cert.token,
            candidate: "Inne",
          })
        ).data,
      ).toBe("no_match");
    expect(
      (
        await api().rpc("certificate_check_surname", {
          token: cert.token,
          candidate: cert.last,
        })
      ).data,
    ).toBe("limited");
    expect(
      (
        await user.client.rpc("certificate_request_change", {
          document: cert.id,
          given: "Łucja Maria",
          family: "Źródełko",
          reason: "Korekta pisowni nazwiska w danych testowych.",
        })
      ).data,
    ).toBe(true);
    const owner = await ownerApi();
    const queue = await owner.rpc("certificate_admin_queue");
    const request = queue.data.find(
      (item: { document: string }) => item.document === cert.id,
    );
    expect(
      (
        await owner.rpc("certificate_admin_change", {
          request_id: request.id,
          decision: "accept",
          reason: "Sprawdzono zgłoszenie uczestnika testowego.",
        })
      ).data,
    ).toBe(true);
    await verify.reload();
    await expect(
      verify.getByRole("heading", { name: "Certyfikat unieważniony" }),
    ).toBeVisible();
    expect((await page.request.get(route)).status()).toBe(404);
    const replacement = await issueDoc(user, id);
    expect(replacement.id).not.toBe(cert.id);
    expect(replacement.token).not.toBe(cert.token);
    expect(replacement.last).toBe("Źródełko");
    expect(
      (
        await owner.rpc("certificate_admin_revoke", {
          document: replacement.id,
          reason: "Zakończenie testu wydawania dokumentów.",
        })
      ).data,
    ).toBe(true);
    expect(
      (await api().rpc("certificate_verify", { token: replacement.token })).data
        ?.status,
    ).toBe("revoked");
  } finally {
    await guest.close();
  }
});

test("egzamin mobilny, klawiatura i tryb ciemny", async ({ page }) => {
  test.setTimeout(75_000);
  const user = await verifiedApiUser("Mobilność QA");
  expect(
    (await user.client.rpc("lms_enroll_free", { course_slug: ai.slug })).data,
  ).toBe(true);
  const id = await startAttempt(user, ai.slug, "quiz-modul-1");
  await signedIn(page, user);
  await page.goto(`/podejscia/${id}`);
  await expect(page.locator("#current-question")).toBeVisible();
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const dark = page.getByRole("button", { name: "Tryb ciemny" });
  await dark.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".exam-shell")).toHaveClass(/exam-dark/);
  const finish = page.getByRole("button", {
    name: "Zakończ podejście",
    exact: true,
  });
  await finish.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(finish).toBeFocused();
  expect(
    (await user.client.rpc("assessment_finish", { attempt: id })).data,
  ).toBe("failed");
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Jeszcze jeden krok do zaliczenia" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
