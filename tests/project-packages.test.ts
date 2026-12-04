import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { inspectProjectZip, projectZipLimit } from "@/lib/projects/archive";
import { identifyMedia } from "@/lib/admin/media-validation";

async function archive(
  entries: Record<string, string | Buffer>,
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

describe("Źródła graficzne w oddzielnej paczce", () => {
  const readme = {
    "README.md": "# Instrukcja w bezpiecznym środowisku testowym",
  };
  const svg = (body: string) =>
    '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32">' +
    body +
    "</svg>";
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9mT2gAAAAASUVORK5CYII=",
    "base64",
  );
  const officeRel =
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument";
  const relationship = (tag: string) =>
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    tag +
    "</Relationships>";
  const typed = "<Types />";
  it("przyjmuje SVG, warstwowy ORA, PSD i dokument tekstowy o zgodnej strukturze", async () => {
    const psd = Buffer.alloc(43);
    psd.write("8BPS");
    psd.writeUInt16BE(1, 4);
    psd.writeUInt16BE(3, 12);
    psd.writeUInt32BE(1, 14);
    psd.writeUInt32BE(1, 18);
    psd.writeUInt16BE(8, 22);
    psd.writeUInt16BE(3, 24);
    const ora = await archive({
      mimetype: "image/openraster",
      "stack.xml":
        '<image w="1" h="1"><stack><layer src="data/layer001.png"/></stack></image>',
      "mergedimage.png": png,
      "data/layer001.png": png,
    });
    const doc = await archive({
      "[Content_Types].xml": typed,
      "_rels/.rels": relationship(
        '<Relationship Id="r1" Target="word/document.xml" Type="' +
          officeRel +
          '"/>',
      ),
      "word/document.xml":
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body/></w:document>',
    });
    const bytes = await archive({
      ...readme,
      "znak.svg": svg('<rect width="32" height="32" fill="#7580ea"/>'),
      "projekt.psd": psd,
      "projekt.ora": ora,
      "brief.docx": doc,
    });
    expect(inspectProjectZip("wlasny-projekt.zip", bytes).files).toBe(5);
    expect(identifyMedia("znak.svg", Buffer.from(svg("<path/>")))).toBeNull();
    expect(identifyMedia("projekt.ora", ora)).toBeNull();
  });
  it.each([
    svg("<script/>"),
    svg('<rect oNL oad="test"/>'),
    svg('<g onload="test"/>'),
    svg('<image href="https://example.invalid/x.png"/>'),
    svg('<g fill="url(&#x68;ttps://example.invalid/x)"/>'),
    svg("<style>.element{fill:#fff}</style>"),
    svg("<foreignObject><p>zewnętrzny węzeł</p></foreignObject>"),
    '<!DOCTYPE svg [<!ENTITY z SYSTEM "file:///example">]>' +
      svg("<title>&z;</title>"),
  ])("odrzuca niepasywny lub nieprawidłowy SVG", async (image) => {
    const data = await archive({ ...readme, "plansza.svg": image });
    expect(() => inspectProjectZip("test.zip", data)).toThrow();
  });
  it("odrzuca plik ORA z warstwą spoza archiwum i Office z relacją zewnętrzną", async () => {
    const ora = await archive({
      mimetype: "image/openraster",
      "stack.xml":
        '<image w="1" h="1"><stack><layer src="../wyjscie.png"/></stack></image>',
      "mergedimage.png": png,
    });
    const doc = await archive({
      "[Content_Types].xml": typed,
      "word/document.xml": "<document/>",
      "_rels/.rels": relationship(
        '<Relationship TargetMode="External" Target="https://example.invalid" Type="' +
          officeRel +
          '"/>',
      ),
    });
    for (const [file, buffer] of [
      ["projekt.ora", ora],
      ["brief.docx", doc],
    ] as const) {
      const data = await archive({ ...readme, [file]: buffer });
      expect(() => inspectProjectZip("test.zip", data)).toThrow();
    }
  });
  it("odrzuca uszkodzone media i zwykły ZIP pod rozszerzeniem ORA", async () => {
    const zip = await archive({
      ...readme,
      "ukryte.zip": "niezgodny załącznik",
    });
    for (const [file, buffer] of [
      ["projekt.psd", Buffer.concat([Buffer.from("8BPS"), Buffer.alloc(64)])],
      ["projekt.ora", zip],
      ["klip.mp4", Buffer.alloc(48)],
      ["napisy.srt", Buffer.from("Niewłaściwa struktura napisów")],
    ] as const) {
      const data = await archive({ ...readme, [file]: buffer });
      expect(() => inspectProjectZip("test.zip", data)).toThrow();
    }
  });
});
