import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { blockKeys, newBlock, validateDocument } from "@/domain/studio/blocks";
import { safePackagePath } from "@/domain/studio/package";
import { readArchive, sha256 } from "@/lib/studio/archive";
import { linkDocument } from "@/lib/studio/inspect";
import { makeWorkbook } from "../scripts/courses/materials";

async function archive(
  files: Record<string, string>,
  unixPermissions?: number,
) {
  const zip = new JSZip();
  for (const [path, value] of Object.entries(files))
    zip.file(path, value, { createFolders: false, unixPermissions });
  return zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
    streamFiles: false,
    platform: unixPermissions ? "UNIX" : "DOS",
  });
}

describe("Studio", () => {
  it("ma komplet 33 bloków i sprawdza poprawność danych w dokumencie", () => {
    expect(new Set(blockKeys).size).toBe(33);
    expect(blockKeys.every((key) => newBlock(key).type === key)).toBe(true);
    expect(
      validateDocument({
        version: 1,
        goals: ["Cel"],
        blocks: [{ type: "paragraph", text: "Treść." }],
      }).data,
    ).toBeTruthy();
    expect(
      validateDocument({
        version: 1,
        goals: ["Cel"],
        blocks: [
          {
            type: "table",
            caption: "Błąd",
            columns: ["A", "B"],
            rows: [["X", "Y", "Z"]],
          },
        ],
      }).error,
    ).toMatch(/blok 1/);
  });
  it("zachowuje prawidłowe wpisy i odrzuca ścieżki wyjścia, zduplikowane nazwy i dowiązania", async () => {
    const bytes = await archive({ "lessons/lekcja.json": "ćwiczenie" });
    expect(readArchive(bytes).get("lessons/lekcja.json")!.toString()).toBe(
      "ćwiczenie",
    );
    expect(sha256(bytes)).toHaveLength(64);
    expect(safePackagePath("lessons/../outside")).toBe(false);
    expect(() => readArchive(bytes.subarray(0, -1))).toThrow();
    const duplicate = await archive({ "lesson.json": "A", "Lesson.json": "B" });
    expect(() => readArchive(duplicate)).toThrow(/powtarzającą/);
    const symlink = await archive({ "link.json": "wejscie.json" }, 0o120777);
    expect(() => readArchive(symlink)).toThrow(/dowiązanie/);
  });
  it("podmienia tylko własne pliki lekcji i rozpoznaje typ obrazu", () => {
    const id = "00000000-0000-4000-8000-000000000001";
    const ids = new Map([["plan", id]]);
    const hints = new Map([["plan", { lesson: "wstep", image: true }]]);
    const input = {
      version: 1,
      goals: ["Cel"],
      blocks: [{ type: "illustration", source: "@plan", alt: "Plan" }],
    };
    expect(
      linkDocument(input, ids, hints, "wstep").document.blocks[0],
    ).toMatchObject({ source: id });
    expect(() => linkDocument(input, ids, hints, "inna-lekcja")).toThrow();
  });
  it("zapisuje wzór biurowy i zachowuje wielkość liter kryterium", async () => {
    const bytes = await makeWorkbook([
      {
        title: "Ćwiczenie",
        rows: [
          ["Kategoria"],
          ["Północ"],
          [{ formula: 'COUNTIF(A2:A2,"Północ")', value: 1 }],
        ],
      },
    ]);
    const zip = await JSZip.loadAsync(bytes);
    expect(
      await zip.file("xl/worksheets/sheet1.xml")?.async("string"),
    ).toContain("Północ");
    await expect(
      makeWorkbook([
        {
          title: "Test",
          rows: [[{ formula: 'WEBSERVICE("https://example.test")' }]],
        },
      ]),
    ).rejects.toThrow();
  });
});
