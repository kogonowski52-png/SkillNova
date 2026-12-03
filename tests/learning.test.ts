import { describe, expect, it } from "vitest";
import {
  lessonContent,
  markdownBlocks,
  progressPercent,
} from "../src/domain/learning";
import { spreadsheetResult } from "../src/domain/workshop";
import { safeReturnPath } from "../src/lib/auth/validation";

describe("LMS", () => {
  it("odrzuca nieznane bloki, zewnętrzne źródła obrazu i niespójny klucz", () => {
    const data = {
      version: 1,
      goals: ["Sprawdź dane."],
      blocks: [] as unknown[],
    };
    for (const block of [
      { type: "html", value: "<script></script>" },
      { type: "illustration", source: "//cdn.example.org/x.webp", alt: "Opis" },
      {
        type: "table",
        caption: "Wynik",
        columns: ["A", "B"],
        rows: [["a", "b", "c"]],
      },
      {
        type: "exercise",
        exercise: {
          mode: "single",
          question: "Która?",
          options: ["A", "B"],
          answer: [2],
          explanation: "Odpowiedź",
        },
      },
    ])
      expect(
        lessonContent.safeParse({ ...data, blocks: [block] }).success,
      ).toBe(false);
  });
  it("pozostawia znaczniki Markdown danymi tekstowymi", () => {
    const blocks = markdownBlocks(
      "## Tytuł\n\n- jeden\n- dwa\n\n<img onerror='bad'>",
    );
    expect(blocks.map((b) => b.type)).toEqual(["heading", "list", "paragraph"]);
    expect(blocks[2]).toMatchObject({ text: "<img onerror='bad'>" });
  });
  it("nie zaokrągla niepełnego kursu do 100 procent", () => {
    expect(progressPercent(0, 0)).toBe(0);
    expect(progressPercent(999, 1000)).toBe(99);
    expect(progressPercent(6, 6)).toBe(100);
  });
  it("oblicza wspierane formuły i odrzuca zewnętrzne zakresy", () => {
    expect(spreadsheetResult("=suma(C2:C5)")).toBe(1440);
    expect(spreadsheetResult("=ŚREDNIA(C2:C5)")).toBe(360);
    expect(spreadsheetResult("=C2-B2")).toBe(80);
    expect(spreadsheetResult("=MIN(B2:B5)")).toBe(180);
    expect(spreadsheetResult("=MAX(C2:C5)")).toBe(810);
    expect(spreadsheetResult("=SUMA(C2:B5)")).toBeNull();
    expect(spreadsheetResult("=SUMA(C1:C5)")).toBeNull();
    expect(spreadsheetResult("=SUMA(C5:C2)")).toBeNull();
  });
  it("wraca po logowaniu wyłącznie na poprawne trasy lekcji", () => {
    expect(safeReturnPath("/nauka/pilot-budzet-excel/policz-sume")).toBe(
      "/nauka/pilot-budzet-excel/policz-sume",
    );
    expect(safeReturnPath("/nauka/%2e%2e/panel")).toBe("/panel");
    expect(safeReturnPath("//example.org/nauka/pilot")).toBe("/panel");
  });
});
