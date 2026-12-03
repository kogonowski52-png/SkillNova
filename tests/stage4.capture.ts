import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { verifiedApiUser } from "./supabase-fixture";
import {
  ai,
  answerAll,
  assessmentTesting,
  assessmentsPath,
  attemptDoc,
  excel,
  ownerApi,
  satisfyExam,
  signedIn,
  startAttempt,
} from "./assessment-fixture";

test.skip(
  !assessmentTesting,
  "Zrzuty Etapu 4 wymagają lokalnych banków pytań i Storage.",
);
test("siedemnaście widoków Etapu 4 z realnymi próbami i certyfikatem", async ({
  page,
  browser,
}) => {
  test.setTimeout(155_000);
  const output =
    process.env.KURSAVIO_STAGE4_SCREENSHOTS ?? "docs/screenshots/stage-4";
  await mkdir(output, { recursive: true });
  async function shot(name: string, selector?: string) {
    if (selector)
      await page
        .locator(selector)
        .evaluate((element) => element.scrollIntoView({ block: "center" }));
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        [...document.images]
          .filter((img) => img.getBoundingClientRect().top < innerHeight)
          .map((img) => img.decode().catch(() => undefined)),
      );
    });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(page.viewportSize()!.width);
    await page.screenshot({
      path: `${output}/${name}.png`,
      animations: "disabled",
    });
  }
  async function question(position: number) {
    await page
      .getByRole("button", { name: new RegExp(`^Pytanie ${position}(,|$)`) })
      .click();
    await expect(page.locator(".exam-player-bar")).toContainText(
      `Pytanie ${position} z`,
    );
  }
  const user = await verifiedApiUser("Łucja");
  await satisfyExam(user);
  await satisfyExam(user, ai);
  await page.setViewportSize({ width: 1440, height: 950 });
  await signedIn(page, user);
  await page.goto(assessmentsPath());
  await expect(
    page.getByRole("heading", { name: "Egzamin końcowy", exact: true }),
  ).toBeVisible();
  await shot("01-rozpoczecie-egzaminu");
  await page.getByRole("button", { name: "Rozpocznij podejście" }).click();
  await expect(page).toHaveURL(/\/podejscia\//);
  const passedId = page.url().split("/").at(-1)!;
  const final = await attemptDoc(user, passedId);

  const quizId = await startAttempt(user, excel.slug, "quiz-modul-1");
  const quiz = await attemptDoc(user, quizId);
  await page.goto(`/podejscia/${quizId}`);
  const single = quiz.questions!.find(
    (question) => question.kind === "single",
  )!;
  const multiple = quiz.questions!.find(
    (question) => question.kind === "multiple",
  )!;
  await question(single.position);
  await page.getByRole("radio").first().check();
  await expect(
    page.getByText("Odpowiedź zapisana", { exact: true }),
  ).toBeVisible();
  await shot("02-jednokrotny-wybor");
  await question(multiple.position);
  await page.getByRole("checkbox").nth(0).check();
  await page.getByRole("checkbox").nth(1).check();
  await expect(
    page.getByText("Odpowiedź zapisana", { exact: true }),
  ).toBeVisible();
  await shot("03-wielokrotny-wybor");

  await page.goto(`/podejscia/${passedId}`);
  const practical = final.questions?.find(
    (item) => item.context.context.kind !== "plain",
  );
  expect(
    practical,
    "Lokalne losowanie powinno wybrać przynajmniej jedno pytanie z kontekstem",
  ).toBeTruthy();
  await question(practical!.position);
  await shot("04-pytanie-praktyczne");
  await page.getByRole("button", { name: "Do powtórki" }).click();
  await expect(
    page.getByRole("button", { name: /do powtórki/, exact: false }).first(),
  ).toBeVisible();
  await expect
    .poll(
      async () =>
        (await attemptDoc(user, passedId)).questions?.find(
          (item) => item.position === practical!.position,
        )?.flagged,
    )
    .toBe(true);
  await shot("05-nawigacja");
  await page.getByRole("button", { name: "Tryb ciemny" }).click();
  await expect(page.locator(".exam-shell")).toHaveClass(/exam-dark/);
  await shot("17-tryb-ciemny");
  await page.getByRole("button", { name: "Tryb ciemny" }).click();
  await page
    .getByRole("button", { name: "Zakończ podejście", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await shot("06-potwierdzenie-zakonczenia");
  await page.getByRole("button", { name: "Wróć do pytań" }).click();

  const failId = await startAttempt(user, ai.slug);
  const fail = await attemptDoc(user, failId);
  await answerAll(user, fail, 7);
  expect(
    (await user.client.rpc("assessment_finish", { attempt: failId })).data,
  ).toBe("failed");
  await page.goto(`/podejscia/${failId}`);
  await expect(
    page.getByRole("heading", { name: "Jeszcze jeden krok do zaliczenia" }),
  ).toBeVisible();
  await shot("08-wynik-negatywny");
  await shot("09-analiza-wynikow", ".exam-analysis");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/podejscia/${passedId}`);
  await expect(page.locator("#current-question")).toBeVisible();
  await shot("15-egzamin-mobilny");
  await page.goto(`/podejscia/${failId}`);
  await shot("16-wynik-mobilny");
  await page.setViewportSize({ width: 1440, height: 950 });

  await answerAll(user, await attemptDoc(user, passedId), 14);
  await page.goto(`/podejscia/${passedId}`);
  await page
    .getByRole("button", { name: "Zakończ podejście", exact: true })
    .click();
  await page.getByRole("button", { name: "Potwierdź zakończenie" }).click();
  await expect(
    page.getByRole("heading", { name: "Podejście zaliczone" }),
  ).toBeVisible();
  await shot("07-wynik-pozytywny");
  await page.getByLabel("Nazwisko", { exact: true }).fill("Źródełko-Świątek");
  await page.getByRole("checkbox", { name: /Potwierdzam/ }).check();
  await page.getByRole("button", { name: "Wystaw certyfikat" }).click();
  await expect(page).toHaveURL(/\/panel\/certyfikaty\/[a-f0-9-]+$/);
  await expect(page.locator("canvas")).toBeVisible({ timeout: 25_000 });
  const documentId = page.url().split("/").at(-1)!;
  const cert = (
    await user.client.rpc("certificate_detail", { document: documentId })
  ).data;
  await shot("12-podglad-certyfikatu");
  await page.goto("/panel/certyfikaty");
  await expect(
    page.getByRole("heading", { name: "Moje certyfikaty" }),
  ).toBeVisible();
  await shot("11-panel-certyfikatow");
  await page.goto("/panel/egzaminy");
  await expect(
    page.getByRole("heading", { name: "Historia podejść" }),
  ).toBeVisible();
  await shot("10-historia-podejsc");

  const visitor = await browser.newContext({
    baseURL: new URL(page.url()).origin,
    viewport: { width: 1440, height: 950 },
  });
  try {
    const publicPage = await visitor.newPage();
    await publicPage.goto(`/weryfikacja/${cert.token}`);
    await expect(
      publicPage.getByRole("heading", { name: "Certyfikat ważny" }),
    ).toBeVisible();
    await publicPage.screenshot({
      path: `${output}/13-weryfikacja-wazny.png`,
      animations: "disabled",
    });
    const owner = await ownerApi();
    expect(
      (
        await owner.rpc("certificate_admin_revoke", {
          document: documentId,
          reason: "Kontrola zmiany statusu dokumentu przykładowego.",
        })
      ).data,
    ).toBe(true);
    await publicPage.reload();
    await expect(
      publicPage.getByRole("heading", { name: "Certyfikat unieważniony" }),
    ).toBeVisible();
    await publicPage.screenshot({
      path: `${output}/14-weryfikacja-uniewazniony.png`,
      animations: "disabled",
    });
  } finally {
    await visitor.close();
  }
});
