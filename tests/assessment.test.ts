import { describe, expect, it } from "vitest";
import { assessmentPilots } from "../scripts/assessments/pilots";
import {
  authoredQuestion,
  bankImport,
  percent,
  verificationHref,
} from "../src/domain/assessment";
import { safeReturnPath } from "../src/lib/auth/validation";

describe("bank pytań i bezpieczne linki", () => {
  const question = assessmentPilots[0].exam.questions[0];
  it("obejmuje osobne banki, 30 pozycji egzaminacyjnych na kurs i komplet quizów", () => {
    for (const pilot of assessmentPilots) {
      expect(pilot.exam.questions).toHaveLength(30);
      expect(pilot.quizzes.map((bank) => bank.questions.length)).toEqual([
        3, 3, 3,
      ]);
      expect(new Set(pilot.exam.questions.map((q) => q.kind))).toEqual(
        new Set(["single", "multiple", "fill", "match", "boolean", "order"]),
      );
      expect(
        pilot.exam.questions.filter((q) => q.data.context.kind !== "plain")
          .length,
      ).toBeGreaterThan(0);
    }
  });
  it("odrzuca duplikaty, brakujące klucze i niespójną punktację", () => {
    for (const invalid of [
      { ...question, correct: "unknown" },
      { ...question, points: 0 },
      { ...question, quality: "expert-pending" },
      { ...question, choices: [question.choices[0], question.choices[0]] },
    ]) {
      expect(authoredQuestion.safeParse(invalid).success).toBe(false);
    }
    expect(
      bankImport.safeParse({
        ...assessmentPilots[0].exam,
        questions: [question, { ...question, code: "duplicate" }],
      }).success,
    ).toBe(false);
  });
  it("nie pozwala importować dwóch tekstów równoważnych po normalizacji", () => {
    expect(
      authoredQuestion.safeParse({
        ...question,
        kind: "fill",
        choices: [],
        correct: ["DO USTALENIA", " do  ustalenia "],
      }).success,
    ).toBe(false);
    expect(
      authoredQuestion.safeParse({
        ...question,
        kind: "fill",
        choices: [],
        normalization: { caseSensitive: true },
        correct: ["A", "a"],
      }).success,
    ).toBe(true);
  });
  it("liczy procent bez zaokrąglania w górę do progu", () => {
    expect(percent(12, 15)).toBe(80);
    expect(percent(119, 150)).toBe(79);
    expect(percent(0, 0)).toBe(0);
  });
  it("udostępnia wyłącznie losowy identyfikator w linku publicznym", () => {
    const token = "69707a14-5727-4e51-958e-ba6cb7e1fb35";
    expect(verificationHref({ origin: "https://kursavio.pl", token })).toBe(
      `https://kursavio.pl/weryfikacja/${token}`,
    );
    expect(safeReturnPath(`/podejscia/${token}`)).toBe(`/podejscia/${token}`);
    expect(safeReturnPath("/egzaminy/pilot-budzet-excel/egzamin-koncowy")).toBe(
      "/egzaminy/pilot-budzet-excel/egzamin-koncowy",
    );
    expect(safeReturnPath("/egzaminy/%2f/google")).toBe("/panel");
  });
});
