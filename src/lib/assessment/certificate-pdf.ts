import { readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  PDFArray,
  PDFDocument,
  PDFName,
  PDFString,
  rgb,
  type PDFFont,
} from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import QRCode from "qrcode";
import { verificationHref, type Certificate } from "../../domain/assessment";

const fonts = () =>
  Promise.all(
    [
      "Manrope-Regular.ttf",
      "Manrope-Bold.ttf",
      "CormorantGaramond-Semibold.ttf",
    ].map((name) =>
      readFile(join(process.cwd(), "src/lib/assessment/font-assets", name)),
    ),
  );
let cachedFonts: ReturnType<typeof fonts> | undefined;
const navy = rgb(0.093, 0.116, 0.22),
  violet = rgb(0.337, 0.262, 0.839),
  paper = rgb(0.997, 0.99, 0.973);
const gold = rgb(0.668, 0.506, 0.258),
  rule = rgb(0.81, 0.758, 0.633),
  soft = rgb(0.315, 0.331, 0.42),
  white = rgb(1, 1, 1);
const month = new Intl.DateTimeFormat("pl-PL", {
  dateStyle: "long",
  timeZone: "Europe/Warsaw",
});
const mark = "M12 12h5.5v13.8l14-13.8h7.1L23.1 27.1l15 9h-10L17.5 29.8v6.3H12z";

function lines(text: string, font: PDFFont, size: number, width: number) {
  const result: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/u)) {
    const next = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) <= width) {
      line = next;
      continue;
    }
    if (line) result.push(line);
    line = "";
    for (const character of word) {
      if (line && font.widthOfTextAtSize(line + character, size) > width) {
        result.push(line);
        line = "";
      }
      line += character;
    }
  }
  if (line) result.push(line);
  return result;
}
function fit(
  text: string,
  font: PDFFont,
  initial: number,
  minimum: number,
  width: number,
  maxRows: number,
) {
  for (let size = initial; size >= minimum; size--) {
    const rows = lines(text, font, size, width);
    if (rows.length <= maxRows) return { rows, size };
  }
  throw new Error("Długość tekstu przekracza miejsce w szablonie certyfikatu.");
}

export async function renderCertificate(record: Certificate) {
  const href = verificationHref(record);
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  cachedFonts ??= fonts().catch((error: unknown) => {
    cachedFonts = undefined;
    throw error;
  });
  const [regular, bold, serif] = await Promise.all(
    (await cachedFonts).map((buffer, index) =>
      pdf.embedFont(buffer, {
        subset: index !== 2,
        features: { liga: false, clig: false },
      }),
    ),
  );
  pdf.setTitle(`Certyfikat Kursavio ${record.serial}`);
  pdf.setAuthor(record.issuer);
  pdf.setCreationDate(new Date(record.issued));
  pdf.setModificationDate(new Date(record.issued));
  pdf.setLanguage("pl-PL");
  const width = 841.89,
    height = 595.28;
  const page = pdf.addPage([width, height]);
  page.drawRectangle({ x: 0, y: 0, width, height, color: paper });
  for (const margin of [21, 29])
    page.drawRectangle({
      x: margin,
      y: margin,
      width: width - 2 * margin,
      height: height - 2 * margin,
      borderColor: rule,
      borderWidth: margin === 21 ? 0.7 : 0.3,
    });
  const line = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color = rule,
    thickness = 0.55,
  ) =>
    page.drawLine({
      start: { x: x1, y: y1 },
      end: { x: x2, y: y2 },
      color,
      thickness,
    });
  for (const [x, y, a, b] of [
    [37, 37, 1, 1],
    [width - 37, 37, -1, 1],
    [37, height - 37, 1, -1],
    [width - 37, height - 37, -1, -1],
  ]) {
    line(x, y, x + 28 * a, y, gold, 1.3);
    line(x, y, x, y + 28 * b, gold, 1.3);
  }
  const draw = (
    text: string,
    x: number,
    y: number,
    font: PDFFont,
    size: number,
    color = navy,
  ) => {
    if (!text) return;
    if (
      [...text].some(
        (char) => !font.getCharacterSet().includes(char.codePointAt(0)!),
      )
    )
      throw new Error("Znak niedostępny w foncie certyfikatu.");
    page.drawText(text, { x, y, font, size, color });
  };
  const path = record.template === "path-v1";
  page.drawRectangle({
    x: 63,
    y: 507,
    width: 40,
    height: 40,
    color: violet,
    borderColor: violet,
  });
  page.drawSvgPath(mark, { x: 63, y: 547, scale: 40 / 48, color: white });
  draw("Kursavio", 115, 526, bold, 19);
  draw("Akademia Kompetencji Online", 115, 509, regular, 10.5, soft);
  if (record.example) draw("DOKUMENT PRZYKŁADOWY", 603, 524, bold, 10.5, gold);
  line(63, 485, width - 63, 485);

  draw(
    path ? "ŚCIEŻKA EDUKACYJNA" : "UKOŃCZENIE KURSU",
    63,
    459,
    bold,
    10,
    violet,
  );
  draw(
    path ? "Certyfikat ukończenia ścieżki" : "Certyfikat ukończenia kursu",
    61,
    414,
    serif,
    46,
  );
  draw("Dokument otrzymuje", 63, 386, regular, 11, soft);
  let y = 349;
  const fullName = `${record.first} ${record.last}`;
  let name;
  try {
    name = fit(fullName, serif, 37, 18, 537, 2);
  } catch {
    name = fit(fullName, serif, 24, 10, 537, 3);
  }
  for (const text of name.rows) {
    draw(text, 62, y, serif, name.size);
    y -= name.size * 0.98;
  }
  const title = fit(record.title, bold, 23, 12, 529, 3);
  y = Math.min(y - 3, 305);
  for (const text of title.rows) {
    draw(text, 63, y, bold, title.size, violet);
    y -= title.size + 3;
  }
  y -= 8;
  let fontSize = 11;
  let bodyEntries = record.competencies.map((value) =>
    lines(value, regular, fontSize, 501),
  );
  while (
    fontSize > 7.5 &&
    (bodyEntries.flat().length + 1) * (fontSize + 2) > y - 118
  ) {
    fontSize -= 0.5;
    bodyEntries = record.competencies.map((value) =>
      lines(value, regular, fontSize, 501),
    );
  }
  const rowHeight = fontSize + 2;
  if ((bodyEntries.flat().length + 1) * rowHeight > y - 115)
    throw new Error("Kompetencje przekraczają pojemność szablonu.");
  draw("ZAKRES POTWIERDZANYCH KOMPETENCJI", 63, y, bold, 8.5, gold);
  y -= rowHeight + 3;
  for (const ability of bodyEntries) {
    page.drawCircle({ x: 67, y: y + 4, size: 1.55, color: violet });
    for (const text of ability) {
      draw(text, 76, y, regular, fontSize, soft);
      y -= rowHeight;
    }
  }
  line(63, 109, 583, 109);
  draw(
    `Ukończenie  ${month.format(new Date(record.completed))}`,
    63,
    91,
    bold,
    9.3,
  );
  if (record.score !== null)
    draw(`Wynik egzaminu  ${record.score}%`, 63, 75, regular, 9.2, soft);
  if (record.estimated !== null)
    draw(
      `Szacowany zakres nauki  ${record.estimated} min`,
      63,
      59,
      regular,
      9.2,
      soft,
    );
  const issuerName = fit(record.issuer, bold, 9.5, 7.5, 255, 2);
  issuerName.rows.forEach((text, index) =>
    draw(text, 322, 94 - index * 10, bold, issuerName.size),
  );
  const issuer = fit(record.issuerDetails, regular, 8.5, 6.5, 255, 4);
  issuer.rows.forEach((text, index) =>
    draw(
      text,
      322,
      84 - issuerName.rows.length * 6 - index * 8,
      regular,
      issuer.size,
      soft,
    ),
  );

  // Paint solid vector modules with a four-module quiet zone for reliable print scanning.
  const qr = QRCode.create(href, { errorCorrectionLevel: "M" });
  const cardX = 611,
    cardY = 70,
    cardW = 166;
  page.drawRectangle({
    x: cardX,
    y: cardY,
    width: cardW,
    height: 282,
    color: navy,
  });
  draw("WERYFIKACJA", cardX + 16, cardY + 250, bold, 9, white);
  draw(record.serial, cardX + 16, cardY + 231, bold, 11, white);
  const qrSize = 132,
    qrX = cardX + 17,
    qrY = cardY + 83,
    moduleSize = qrSize / (qr.modules.size + 8);
  page.drawRectangle({
    x: qrX,
    y: qrY,
    width: qrSize,
    height: qrSize,
    color: white,
  });
  for (let row = 0; row < qr.modules.size; row++) {
    for (let column = 0; column < qr.modules.size; column++) {
      if (qr.modules.get(row, column))
        page.drawRectangle({
          x: qrX + (column + 4) * moduleSize,
          y: qrY + (qr.modules.size + 3 - row) * moduleSize,
          width: moduleSize + 0.06,
          height: moduleSize + 0.06,
          color: navy,
        });
    }
  }
  draw("Zeskanuj, aby sprawdzić", cardX + 16, cardY + 59, regular, 9.4, white);
  const host = new URL(href).host;
  for (const [index, text] of fit(
    `${host}/weryfikacja`,
    regular,
    8.5,
    7,
    136,
    2,
  ).rows.entries())
    draw(
      text,
      cardX + 16,
      cardY + 39 - index * 12,
      regular,
      8.5,
      rgb(0.82, 0.78, 0.98),
    );
  draw(
    `Szablon ${path ? "ścieżki" : "kursu"} · wydanie 1`,
    cardX + 16,
    cardY + 12,
    regular,
    7.2,
    rgb(0.82, 0.78, 0.98),
  );
  const annotation = pdf.context.register(
    pdf.context.obj({
      Type: "Annot",
      Subtype: "Link",
      Rect: [qrX, qrY, qrX + qrSize, qrY + qrSize],
      Border: [0, 0, 0],
      A: { Type: "Action", S: "URI", URI: PDFString.of(href) },
    }),
  );
  const annots = pdf.context.obj([annotation]) as PDFArray;
  page.node.set(PDFName.of("Annots"), annots);
  return pdf.save();
}
