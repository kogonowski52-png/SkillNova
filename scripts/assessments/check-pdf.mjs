import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import png from "pngjs";
import jsQR from "jsqr";

const examples = [
  [
    "kurs",
    "69707a14-5727-4e51-958e-ba6cb7e1fb35",
    "Łucja Maria Źródełko-Świątek",
  ],
  [
    "sciezka",
    "da811c1b-023e-4c24-92d8-6bb050391699",
    "Żółkiewska-Podlesińska-Korzeniowska",
  ],
];
const folder = mkdtempSync(join(tmpdir(), "kursavio-pdf-"));
try {
  for (const [name, token, expectedName] of examples) {
    const pdf = `docs/certyfikaty-testowe/${name}.pdf`;
    const target = join(folder, name);
    const info = execFileSync("pdfinfo", [pdf], { encoding: "utf8" });
    assert.match(info, /Page size:\s+841\.89 x 595\.28 pts/);
    const selectable = execFileSync("pdftotext", ["-layout", pdf, "-"], {
      encoding: "utf8",
    });
    assert(selectable.includes(expectedName));
    assert(selectable.includes("DOKUMENT PRZYKŁADOWY"));
    execFileSync("pdftoppm", ["-r", "120", "-singlefile", "-png", pdf, target]);
    const raster = png.PNG.sync.read(readFileSync(target + ".png"));
    const decoded = jsQR(
      new Uint8ClampedArray(raster.data),
      raster.width,
      raster.height,
    );
    assert.equal(decoded?.data, `https://kursavio.pl/weryfikacja/${token}`);
    console.log(
      `${name}.pdf · A4 poziomo, polski tekst i odczyt QR z rastra 120 dpi`,
    );
  }
} finally {
  rmSync(folder, { recursive: true, force: true });
}
