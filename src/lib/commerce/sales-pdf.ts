import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { PDFDocument, rgb, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import {
  documentKinds,
  testDocumentMark,
  type FinancialDocument,
} from "./finance-model";
import { gross } from "./model";

let fonts: Promise<Buffer[]> | undefined;
const navy = rgb(0.09, 0.11, 0.21);
const violet = rgb(0.29, 0.21, 0.77);
const paper = rgb(0.98, 0.97, 0.995);
const rule = rgb(0.87, 0.86, 0.92);

export async function renderSalesPdf(record: FinancialDocument) {
  fonts ??= Promise.all(
    ["Manrope-Regular.ttf", "Manrope-Bold.ttf"].map((file) =>
      readFile(join(process.cwd(), "src/lib/assessment/font-assets", file)),
    ),
  ).catch((error: unknown) => {
    fonts = undefined;
    throw error;
  });
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const [regular, bold] = await Promise.all(
    (await fonts).map((bytes) => doc.embedFont(bytes, { subset: true })),
  );
  const title = documentKinds[record.kind];
  const snapshot = record.snapshot;
  const stamp = new Date(record.issued_at);
  const day = new Intl.DateTimeFormat("pl-PL", {
    dateStyle: "long",
    timeZone: "Europe/Warsaw",
  }).format(stamp);
  doc.setTitle(title + " · TEST-KV-" + record.number);
  doc.setAuthor("Kursavio");
  doc.setCreationDate(stamp);
  doc.setModificationDate(stamp);
  doc.setLanguage("pl-PL");

  let page: PDFPage;
  let y: number;
  function nextPage() {
    page = doc.addPage([595.28, 841.89]);
    page.drawRectangle({ x: 0, y: 721, width: 596, height: 121, color: paper });
    page.drawRectangle({ x: 40, y: 778, width: 5, height: 20, color: violet });
    page.drawText("Kursavio", {
      x: 54,
      y: 782,
      size: 20,
      font: bold,
      color: navy,
    });
    page.drawText(testDocumentMark, {
      x: 40,
      y: 742,
      size: 9,
      font: bold,
      color: violet,
    });
    page.drawText("TEST-KV-" + record.number + "  ·  " + doc.getPageCount(), {
      x: 40,
      y: 34,
      size: 9,
      font: regular,
      color: navy,
    });
    y = 695;
  }
  function line(text: string, strong = false, size = 10) {
    const font = strong ? bold : regular;
    const allowed = new Set(font.getCharacterSet());
    const chars = Array.from(
      text.normalize("NFC").replace(/[\r\n\t]/g, " "),
      (char) => (allowed.has(char.codePointAt(0)!) ? char : "?"),
    );
    let row = "";
    for (const char of chars) {
      if (row && font.widthOfTextAtSize(row + char, size) > 510) {
        drawRow(row);
        row = char;
      } else {
        row += char;
      }
    }
    if (row) drawRow(row);
    function drawRow(value: string) {
      if (y < 62) nextPage();
      page.drawText(value, { x: 40, y, size, font, color: navy });
      y -= size + 8;
    }
  }

  nextPage();
  line(title, true, 19);
  line("Wystawiono " + day + " · Zamówienie " + snapshot.order);
  line("Sprzedawca w środowisku testowym · " + snapshot.seller);
  if (snapshot.sellerNote) line(snapshot.sellerNote);
  if (snapshot.buyer)
    line(
      "Odbiorca testowy · " +
        snapshot.buyer +
        " · " +
        (snapshot.customerType === "business" ? "B2B" : "B2C"),
    );
  y! -= 12;
  line("Pozycje według zapisanej migawki", true, 12);
  for (const item of snapshot.items)
    line(item.title + "    " + gross(item.amount), false, 11);
  if (y! < 100) nextPage();
  page!.drawLine({
    start: { x: 40, y: y! + 3 },
    end: { x: 555, y: y! + 3 },
    thickness: 1,
    color: rule,
  });
  y! -= 12;
  line("Łączna kwota " + gross(snapshot.total), true, 14);
  if (snapshot.original)
    line("Dokument pierwotny TEST-KV-" + snapshot.original, true);
  if (snapshot.reason) line("Uzasadnienie · " + snapshot.reason);
  for (const term of snapshot.terms) {
    y! -= 8;
    line(
      term.title +
        " · wersja " +
        term.version +
        " · " +
        (term.accepted ? "Zapisano akceptację" : "Brak akceptacji"),
      true,
    );
    for (const paragraph of term.body.split(/\r?\n/).filter(Boolean))
      line(paragraph);
  }
  return doc.save();
}
