import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { inspectProjectZip, projectZipLimit } from "@/lib/projects/archive";
import { identifyMedia } from "@/lib/admin/media-validation";

async function archive(
  entries: Record<string, string>,
  permissions?: Record<string, number>,
) {
  const zip = new JSZip();
  for (const [path, content] of Object.entries(entries))
    zip.file(path, content, {
      createFolders: false,
      unixPermissions: permissions?.[path],
    });
  return zip.generateAsync({
    type: "nodebuffer",
    platform: "UNIX",
    compression: "STORE",
  });
}

describe("Prywatne paczki projektu", () => {
  const readme = {
    "README.md": "# Odtwarzanie projektu na danych ćwiczebnych",
  };
  it("przyjmuje projekt szkoleniowy wyłącznie w osobnej ścieżce", async () => {
    const bytes = await archive({
      ...readme,
      "index.html": "<h1>Aplikacja ćwiczebna</h1>",
      "main.mjs": "export const title = 'Tor';",
    });
    expect(inspectProjectZip("wlasny-projekt.zip", bytes)).toMatchObject({
      files: 3,
      digest: expect.stringMatching(/^[0-9a-f]{64}$/),
    });
    expect(identifyMedia("wlasny-projekt.zip", bytes)).toBeNull();
  });
  const rejected: Record<string, string>[] = [
    { "DANE.csv": "id,opis", "dane.csv": "id,inny" },
    { "CON.txt": "Próba" },
    { "folder.txt": "Treść", "folder.txt/plik.txt": "Drugie źródło" },
    { ".env": "DEMO=pole" },
    { "nieznany.bin": "nieobsługiwany typ" },
    {
      "ok.js": 'const record = {"access_token": "syntetyczna-proba-wartosci"};',
    },
  ];
  it.each(rejected)(
    "odrzuca pliki poza dozwolonym formatem lub zakresem",
    async (entries) => {
      const bytes = await archive({ ...readme, ...entries } as Record<
        string,
        string
      >);
      expect(() => inspectProjectZip("proba.zip", bytes)).toThrow();
    },
  );
  it("odrzuca niewłaściwy typ wpisu i niepoprawną sumę CRC", async () => {
    const link = await archive(
      { ...readme, "katalog.md": "Uczciwy test metadanych" },
      { "katalog.md": 0o120777 },
    );
    expect(() => inspectProjectZip("proba.zip", link)).toThrow();
    const damaged = await archive({
      ...readme,
      "styl.css": "body { color: #123; }",
    });
    const text = damaged.indexOf(Buffer.from("body { color: #123; }"));
    damaged[text + 3] ^= 1;
    expect(() => inspectProjectZip("proba.zip", damaged)).toThrow(/suma/);
  });
  it("odrzuca metadane zaszyfrowanego wpisu i nadmierną dekompresję", async () => {
    const encrypted = await archive({
      ...readme,
      "style.css": "body { color: #123; }",
    });
    const firstCentral = encrypted.indexOf(
      Buffer.from([0x50, 0x4b, 0x01, 0x02]),
    );
    encrypted.writeUInt16LE(
      encrypted.readUInt16LE(firstCentral + 8) | 1,
      firstCentral + 8,
    );
    expect(() => inspectProjectZip("proba.zip", encrypted)).toThrow(
      /kompresji/,
    );

    const compressed = new JSZip();
    compressed.file("README.md", readme["README.md"]);
    compressed.file("dlugi.txt", "a".repeat(2 * 1024 * 1024));
    const bytes = await compressed.generateAsync({
      type: "nodebuffer",
      compression: "DEFLATE",
    });
    expect(() => inspectProjectZip("proba.zip", bytes)).toThrow(/kompresji/);
  });
  it("odrzuca plik bez instrukcji oraz przekroczenie limitu wejścia", async () => {
    const bytes = await archive({ "index.html": "<h1>Próba</h1>" });
    expect(() => inspectProjectZip("proba.zip", bytes)).toThrow(/README/);
    expect(() =>
      inspectProjectZip("proba.zip", Buffer.alloc(projectZipLimit + 1)),
    ).toThrow(/limit/);
  });
});
