import JSZip from "jszip";
import { csvCell } from "@/lib/admin/csv";
import { html } from "../lms/print-block";

const declaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const office =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const pkg = "http://schemas.openxmlformats.org/package/2006/relationships";
const types = "http://schemas.openxmlformats.org/package/2006/content-types";
const spreadsheet = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const word = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const presentation =
  "http://schemas.openxmlformats.org/presentationml/2006/main";
const drawing = "http://schemas.openxmlformats.org/drawingml/2006/main";
const documents = "application/vnd.openxmlformats-officedocument.";
const rows = (data: SheetCell[][]) =>
  data
    .map((r) =>
      r
        .map((v) => csvCell(typeof v === "object" ? (v.value ?? "") : v))
        .join(";"),
    )
    .join("\r\n");
const xml = html;
const binary = (zip: JSZip) =>
  zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
function contentTypes(parts: Record<string, string>) {
  return (
    declaration +
    `<Types xmlns="${types}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
    <Default Extension="xml" ContentType="application/xml"/>${Object.entries(
      parts,
    )
      .map(
        ([name, value]) =>
          `<Override PartName="/${name}" ContentType="${value}"/>`,
      )
      .join("")}</Types>`
  );
}
function relations(items: { id: string; kind: string; path: string }[]) {
  return (
    declaration +
    `<Relationships xmlns="${pkg}">${items.map(({ id, kind, path }) => `<Relationship Id="${id}" Type="${office}/${kind}" Target="${path}"/>`).join("")}</Relationships>`
  );
}
function starter(main: string) {
  const zip = new JSZip();
  zip.file(
    "_rels/.rels",
    relations([{ id: "rId1", kind: "officeDocument", path: main }]),
  );
  return zip;
}
const allowedFormulaFunctions = new Set([
  "SUM",
  "AVERAGE",
  "MIN",
  "MAX",
  "MEDIAN",
  "COUNT",
  "COUNTA",
  "IF",
  "IFERROR",
  "AND",
  "OR",
  "NOT",
  "COUNTIF",
  "COUNTIFS",
  "SUMIF",
  "SUMIFS",
  "AVERAGEIF",
  "AVERAGEIFS",
  "SUMPRODUCT",
  "ROUND",
  "ABS",
  "LEFT",
  "RIGHT",
  "MID",
  "LEN",
  "TRIM",
  "SUBSTITUTE",
  "DATE",
  "YEAR",
  "MONTH",
  "DAY",
  "NETWORKDAYS",
  "VLOOKUP",
  "INDEX",
  "MATCH",
]);
export type SheetCell =
  string | number | { formula: string; value?: number | string };
export type Sheet = { title: string; rows: SheetCell[][] };
export function csv(data: SheetCell[][]) {
  return Buffer.from("\uFEFF" + rows(data) + "\r\n");
}
function column(n: number): string {
  return n < 26
    ? String.fromCharCode(65 + n)
    : column(Math.floor(n / 26) - 1) + column(n % 26);
}
export async function makeWorkbook(sheets: Sheet[]) {
  if (!sheets.length || sheets.length > 20)
    throw new Error("Skoroszyt wymaga od 1 do 20 arkuszy.");
  const zip = starter("xl/workbook.xml");
  const parts: Record<string, string> = {
    "xl/workbook.xml": documents + "spreadsheetml.sheet.main+xml",
    "xl/styles.xml": documents + "spreadsheetml.styles+xml",
  };
  const relationships = [{ id: "rStyles", kind: "styles", path: "styles.xml" }];
  const names = new Set<string>();
  const entries = sheets.map((sheet, i) => {
    const no = i + 1,
      name =
        sheet.title.replace(/[\\[\]?:*\/\\]/g, " ").slice(0, 31) ||
        "Arkusz " + no;
    if (names.has(name)) throw new Error("Nazwy arkuszy muszą być unikalne.");
    names.add(name);
    if (sheet.rows.length > 6000 || sheet.rows.some((row) => row.length > 40))
      throw new Error("Dane przekraczają pojemność szablonu.");
    const path = "xl/worksheets/sheet" + no + ".xml";
    parts[path] = documents + "spreadsheetml.worksheet+xml";
    relationships.push({
      id: "rId" + no,
      kind: "worksheet",
      path: "worksheets/sheet" + no + ".xml",
    });
    const table = sheet.rows
      .map((row, rowIndex) => {
        const cells = row
          .map((value, colIndex) => {
            const id = column(colIndex) + (rowIndex + 1),
              format =
                rowIndex === 0 ? ' s="1"' : rowIndex % 2 === 0 ? ' s="2"' : "";
            if (typeof value === "number")
              return `<c r="${id}"${format}><v>${Number.isFinite(value) ? value : 0}</v></c>`;
            if (typeof value === "object") {
              const text = value.formula.replace(/^=/, "").trim();
              const syntax = text
                .replace(/"(?:[^"\r\n]|"")*"/gu, '""')
                .toUpperCase();
              const functions = [
                ...syntax.matchAll(/([A-Z][A-Z0-9._]*)\s*\(/g),
              ].map(([, name]) => name);
              if (
                text.length > 140 ||
                !/^[A-Z0-9_$.:(),<>=+*/ "%&-]+$/.test(syntax) ||
                functions.some((name) => !allowedFormulaFunctions.has(name))
              )
                throw new Error(
                  "Formuła nie mieści się w bezpiecznym formacie generatora.",
                );
              const cached = value.value;
              const cachedType = typeof cached === "string" ? ' t="str"' : "";
              const result =
                typeof cached === "string" || Number.isFinite(cached)
                  ? `<v>${xml(String(cached))}</v>`
                  : "";
              return `<c r="${id}"${format}${cachedType}><f>${xml(text)}</f>${result}</c>`;
            }
            // Inline strings remain literal even when the cell begins with a formula prefix.
            return `<c r="${id}"${format} t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`;
          })
          .join("");
        return `<row r="${rowIndex + 1}">${cells}</row>`;
      })
      .join("");
    const width = Math.max(1, ...sheet.rows.map((r) => r.length));
    const cols = Array.from(
      { length: width },
      (_, i) =>
        `<col min="${i + 1}" max="${i + 1}" width="${Math.min(46, Math.max(14, ...sheet.rows.slice(0, 150).map((row) => (typeof row[i] === "string" ? (row[i] as string).length + 4 : 14))))}" customWidth="1"/>`,
    ).join("");
    zip.file(
      path,
      declaration +
        `<worksheet xmlns="${spreadsheet}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${table}</sheetData><pageMargins left="0.35" right="0.35" top="0.5" bottom="0.5" header="0.2" footer="0.2"/></worksheet>`,
    );
    return `<sheet name="${xml(name)}" sheetId="${no}" r:id="rId${no}"/>`;
  });
  zip.file(
    "xl/workbook.xml",
    declaration +
      `<workbook xmlns="${spreadsheet}" xmlns:r="${office}"><sheets>${entries.join("")}</sheets><calcPr calcId="171027" fullCalcOnLoad="1"/></workbook>`,
  );
  zip.file("xl/_rels/workbook.xml.rels", relations(relationships));
  zip.file(
    "xl/styles.xml",
    declaration +
      `<styleSheet xmlns="${spreadsheet}">
    <fonts count="2"><font><sz val="11"/><name val="Aptos"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Aptos"/></font></fonts>
    <fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF4E3CCA"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF1EEFF"/><bgColor indexed="64"/></patternFill></fill></fills>
    <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
    <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
    <cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
    <xf numFmtId="0" fontId="0" fillId="3" borderId="0" xfId="0" applyFill="1"/></cellXfs>
    <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
  );
  zip.file("[Content_Types].xml", contentTypes(parts));
  return binary(zip);
}
export type DocumentSection = {
  title: string;
  paragraphs: string[];
  table?: string[][];
};
export async function makeDocument(title: string, sections: DocumentSection[]) {
  const zip = starter("word/document.xml");
  const p = (s: string, kind = "Normal") =>
    `<w:p><w:pPr><w:pStyle w:val="${kind}"/></w:pPr><w:r><w:t xml:space="preserve">${xml(s)}</w:t></w:r></w:p>`;
  const table = (
    d: string[][],
  ) => `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders><w:top w:val="single" w:sz="6" w:color="D7DCEF"/><w:bottom w:val="single" w:sz="6" w:color="D7DCEF"/><w:insideH w:val="single" w:sz="6" w:color="D7DCEF"/></w:tblBorders></w:tblPr>
    ${d.map((row, i) => `<w:tr>${row.map((cell) => `<w:tc><w:tcPr>${i === 0 ? '<w:shd w:fill="EEF0FF"/>' : ""}</w:tcPr>${p(cell)}</w:tc>`).join("")}</w:tr>`).join("")}</w:tbl>`;
  zip.file(
    "word/document.xml",
    declaration +
      `<w:document xmlns:w="${word}"><w:body>${p("Kursavio · Akademia Kompetencji Online")}
    ${p(title, "Title")}${sections.map((s) => p(s.title, "Heading1") + s.paragraphs.map((line) => p(line)).join("") + (s.table ? table(s.table) : "")).join("")}
    <w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1050" w:right="1100" w:bottom="1050" w:left="1100"/></w:sectPr></w:body></w:document>`,
  );
  const heading = (id: string, name: string, size: number) =>
    `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="170" w:after="105"/></w:pPr><w:rPr><w:b/><w:sz w:val="${size}"/><w:color w:val="4937B8"/></w:rPr></w:style>`;
  zip.file(
    "word/styles.xml",
    declaration +
      `<w:styles xmlns:w="${word}"><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:pPr><w:spacing w:after="125"/></w:pPr><w:rPr><w:rFonts w:ascii="Aptos" w:hAnsi="Aptos"/><w:sz w:val="23"/><w:lang w:val="pl-PL"/></w:rPr></w:style>${heading("Title", "Title", 52)}${heading("Heading1", "heading 1", 33)}</w:styles>`,
  );
  zip.file(
    "word/_rels/document.xml.rels",
    relations([{ id: "rStyles", kind: "styles", path: "styles.xml" }]),
  );
  zip.file(
    "[Content_Types].xml",
    contentTypes({
      "word/document.xml": documents + "wordprocessingml.document.main+xml",
      "word/styles.xml": documents + "wordprocessingml.styles+xml",
    }),
  );
  return binary(zip);
}

type Slide = { title: string; lines: string[] };
export async function makePresentation(title: string, slides: Slide[]) {
  if (!slides.length || slides.length > 40)
    throw new Error("Prezentacja wymaga od 1 do 40 slajdów.");
  const zip = starter("ppt/presentation.xml");
  const ns = `xmlns:a="${drawing}" xmlns:r="${office}" xmlns:p="${presentation}"`;
  const group =
    '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>';
  const shape = (
    id: number,
    name: string,
    lines: string[],
    x: number,
    y: number,
    w: number,
    h: number,
    size: number,
    color: string,
  ) =>
    `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>
      <a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${w}" cy="${h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>
      <p:txBody><a:bodyPr wrap="square"/><a:lstStyle/>${lines.map((s) => `<a:p><a:r><a:rPr lang="pl-PL" sz="${size}"><a:solidFill><a:srgbClr val="${color}"/></a:solidFill><a:latin typeface="Aptos"/></a:rPr><a:t>${xml(s)}</a:t></a:r><a:endParaRPr lang="pl-PL"/></a:p>`).join("")}</p:txBody></p:sp>`;
  const parts: Record<string, string> = {
    "ppt/presentation.xml": documents + "presentationml.presentation.main+xml",
  };
  const rels: { id: string; kind: string; path: string }[] = [];
  const ids = slides.map((slide, i) => {
    const no = i + 1,
      path = "ppt/slides/slide" + no + ".xml";
    parts[path] = documents + "presentationml.slide+xml";
    rels.push({
      id: "rId" + no,
      kind: "slide",
      path: "slides/slide" + no + ".xml",
    });
    zip.file(
      path,
      declaration +
        `<p:sld ${ns}><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="F8F7FD"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>
      <p:spTree>${group}${shape(2, "Kursavio", ["Kursavio · " + title], 530000, 390000, 10000000, 400000, 1700, "5740C2")}
      ${shape(3, "Nagłówek", [slide.title], 530000, 1200000, 10600000, 1300000, 4100, "21194A")}
      ${shape(
        4,
        "Treść",
        slide.lines.map((l) => "• " + l),
        650000,
        2800000,
        10400000,
        3200000,
        2450,
        "27304A",
      )}
      ${shape(5, "Numer", ["Akademia Kompetencji Online · " + no], 550000, 6240000, 10000000, 350000, 1200, "575D78")}</p:spTree></p:cSld></p:sld>`,
    );
    return `<p:sldId id="${255 + no}" r:id="rId${no}"/>`;
  });
  zip.file(
    "ppt/presentation.xml",
    declaration +
      `<p:presentation ${ns}><p:sldIdLst>${ids.join("")}</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`,
  );
  zip.file("ppt/_rels/presentation.xml.rels", relations(rels));
  zip.file("[Content_Types].xml", contentTypes(parts));
  return binary(zip);
}
