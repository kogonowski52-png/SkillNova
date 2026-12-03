import { execFileSync } from "node:child_process";
import { expect, type Page } from "@playwright/test";
import { assessmentPilots } from "../scripts/assessments/pilots";
import {
  attemptSchema,
  certificateSchema,
  type Attempt,
} from "../src/domain/assessment";
import {
  api,
  authTesting,
  fillLogin,
  verifiedApiUser,
} from "./supabase-fixture";

export const assessmentTesting =
  authTesting && process.env.KURSAVIO_TEST_ASSESSMENTS === "true";
export const excel = { course: "SN-901", slug: "pilot-budzet-excel" };
export const ai = { course: "SN-902", slug: "pilot-warsztat-promptow" };
export const examSlug = "egzamin-koncowy";
export const assessmentsPath = (slug = excel.slug, exam = examSlug) =>
  `/egzaminy/${slug}/${exam}`;
export type TestUser = Awaited<ReturnType<typeof verifiedApiUser>>;
const solutions = new Map(
  assessmentPilots.flatMap(({ exam, quizzes }) =>
    [exam, ...quizzes].flatMap((bank) =>
      bank.questions.map(
        (question) => [question.prompt, question.correct] as const,
      ),
    ),
  ),
);
export function fixtureCorrect(prompt: string) {
  const value = solutions.get(prompt);
  if (!value) throw new Error("Brak pytania w lokalnym banku.");
  return value;
}
export async function attemptDoc(user: TestUser, id: string) {
  const result = await user.client.rpc("assessment_attempt", { attempt: id });
  expect(result.error).toBeNull();
  return attemptSchema.parse(result.data);
}
export async function startAttempt(
  user: TestUser,
  slug = excel.slug,
  exam = examSlug,
) {
  const result = await user.client.rpc("assessment_start", {
    course_slug: slug,
    assessment_slug: exam,
  });
  if (result.error) throw new Error(`Start: ${result.error.message}`);
  expect(result.data).toMatch(/^[a-f0-9-]{36}$/);
  return result.data as string;
}
export async function answerAll(user: TestUser, attempt: Attempt, keep = 80) {
  const rows = attempt.questions?.slice(0, keep) ?? [];
  for (const question of rows) {
    const solved = fixtureCorrect(question.prompt);
    const response =
      question.kind === "fill" && Array.isArray(solved) ? solved[0] : solved;
    const saved = await user.client.rpc("assessment_save", {
      attempt: attempt.id,
      question: question.position,
      response,
      marked: false,
      expected: question.revision,
    });
    if (saved.error)
      throw new Error(
        `Odpowiedź: ${saved.error.message}, typ ${question.kind}`,
      );
    expect(saved.data?.status).toBe("saved");
  }
}
export async function satisfyExam(user: TestUser, pilot = excel) {
  const enrolled = await user.client.rpc("lms_enroll_free", {
    course_slug: pilot.slug,
  });
  expect(enrolled.data).toBe(true);
  for (let section = 1; section <= 3; section++) {
    for (let item = 1; item <= 2; item++) {
      const saved = await user.client.rpc("lms_progress", {
        target: pilot.course,
        edition: "1.0.0",
        section,
        item,
        event: "complete",
      });
      expect(saved.data).toBe(true);
    }
    const quiz = await startAttempt(user, pilot.slug, `quiz-modul-${section}`);
    const value = await attemptDoc(user, quiz);
    await answerAll(user, value);
    expect(
      (await user.client.rpc("assessment_finish", { attempt: quiz })).data,
    ).toBe("passed");
  }
}
export async function signedIn(page: Page, user: TestUser) {
  await fillLogin(page, user);
  await expect(page).toHaveURL(/\/panel$/);
}
export async function issueDoc(
  user: TestUser,
  id: string,
  given = "Łucja Maria",
  family = "Źródełko-Świątek",
) {
  const response = await user.client.rpc("certificate_claim", {
    attempt: id,
    given,
    family,
    confirmed: true,
  });
  if (response.error) throw new Error(`Wydanie: ${response.error.message}`);
  const cert = await user.client.rpc("certificate_detail", {
    document: response.data,
  });
  return certificateSchema.parse(cert.data);
}
export async function ownerApi() {
  const owner = api();
  const email = process.env.KURSAVIO_TEST_OWNER_EMAIL;
  const password = process.env.KURSAVIO_TEST_OWNER_PASSWORD;
  if (!email || !password)
    throw new Error("Brak konta właściciela lokalnych testów.");
  expect(
    (await owner.auth.signInWithPassword({ email, password })).error,
  ).toBeNull();
  return owner;
}
export function localAssessmentSql(query: string) {
  const container = process.env.KURSAVIO_TEST_LMS_DATABASE_CONTAINER;
  if (
    !assessmentTesting ||
    !container ||
    !/^(?:kursavio-e2e-db|supabase_db_kursavio-local)$/.test(container)
  )
    throw new Error("Test mutacji wymaga lokalnej bazy.");
  return execFileSync(
    "docker",
    [
      "--host=unix:///var/run/docker.sock",
      "exec",
      "-i",
      container,
      "psql",
      "-U",
      "postgres",
      "-v",
      "ON_ERROR_STOP=1",
      "-Atq",
    ],
    { input: query, encoding: "utf8" },
  ).trim();
}
