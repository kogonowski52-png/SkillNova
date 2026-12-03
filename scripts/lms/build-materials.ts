import { readFile, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import JSZip from "jszip";
import { budget } from "../../src/domain/workshop";
import type { LessonBlock } from "../../src/domain/learning";
import { pilots } from "./pilots";

const dir = process.argv[2] ?? "docs/materialy-testowe";
const html = (input: string) =>
  input.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ] ?? c,
  );
const inline = (input: string) =>
  html(input).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
const toList = (items: string[]) =>
  `<ul>${items.map((item) => `<li>${inline(item)}</li>`).join("")}</ul>`;
const box = (title: string, value: string) =>
  `<aside><strong>${html(title)}</strong>${value}</aside>`;
function printBlock(block: LessonBlock) {
  switch (block.type) {
    case "heading":
      return `<h4>${html(block.text)}</h4>`;
    case "paragraph":
      return `<p>${inline(block.text)}</p>`;
    case "formula":
    case "code":
    case "prompt":
      return `<pre>${html(block.text)}</pre>`;
    case "summary":
    case "mistakes":
    case "checklist":
    case "steps":
    case "list":
      return toList(block.items);
    case "table":
      return `<table><caption>${html(block.caption)}</caption><thead><tr>${block.columns.map((c) => `<th>${html(c)}</th>`).join("")}</tr></thead><tbody>${block.rows.map((r) => `<tr>${r.map((v) => `<td>${html(v)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    case "chart":
      return `<figure><figcaption>${html(block.title)}</figcaption>${block.values
        .map(
          ({ label, value }) =>
            `<div class="bar"><span>${html(label)}</span><i style="width:${(value / Math.max(1, ...block.values.map((v) => v.value))) * 42}%"></i><b>${value} ${html(block.unit)}</b></div>`,
        )
        .join("")}</figure>`;
    case "diagram":
      return `<figure><figcaption>${html(block.title)}</figcaption><div class="diagram">${block.nodes.map(html).join(" → ")}</div></figure>`;
    case "tip":
    case "important":
    case "warning":
    case "example":
    case "task":
    case "solution":
    case "reveal":
      return box(block.title ?? "Wskazówka", `<p>${inline(block.text)}</p>`);
    case "definition":
    case "concept":
      return box(block.term, `<p>${inline(block.text)}</p>`);
    case "compare":
      return box(
        block.leftTitle,
        `<p>${inline(block.left)}</p><strong>${html(block.rightTitle)}</strong><p>${inline(block.right)}</p>`,
      );
    case "exercise":
      return box(
        block.exercise.question,
        `<p>${inline(block.exercise.explanation)}</p>`,
      );
    default:
      return "";
  }
}

async function makeBooks() {
  const fonts = await Promise.all(
    ["latin", "latin-ext"].map(async (subset) =>
      (
        await readFile(`public/fonts/manrope-${subset}-wght-normal.woff2`)
      ).toString("base64"),
    ),
  );
  const mark = (await readFile("public/brand/mark.svg")).toString("base64");
  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM,
  });
  try {
    for (const [index, course] of pilots.entries()) {
      const cover = (await readFile(`public${course.cover}`)).toString(
        "base64",
      );
      const page = await browser.newPage();
      await page.setContent(
        `<!doctype html><html lang="pl"><head><meta charset="utf-8"><title>${html(course.title)} | Kursavio</title><style>
      @font-face{font-family:Manrope;src:url(data:font/woff2;base64,${fonts[0]});font-weight:400 800}
      @font-face{font-family:Manrope;src:url(data:font/woff2;base64,${fonts[1]});font-weight:400 800;unicode-range:U+0100-024F}
      @page{size:A4;margin:16mm 17mm 17mm}
      *{box-sizing:border-box}body{font:400 11pt/1.54 Manrope,sans-serif;color:#171d33;margin:0}
      h1,h2,h3,h4,p{margin:0 0 7px} h1{font-size:38pt;line-height:1.04;letter-spacing:-.052em}
      h2{font-size:23pt;line-height:1.14;letter-spacing:-.04em} h3{font-size:14pt;margin:13px 0 7px}
      h4{font-size:10pt} ul{margin:4px 0 8px;padding-left:17px}li{margin:2px 0} a{color:${course.accent}}
      .cover{color:#fff;background:#1a2035;padding:12mm 11mm;border-radius:4mm;min-height:180mm}
      .brand{display:flex;align-items:center;gap:8px;font-size:16pt;font-weight:800;margin-bottom:12mm}
      .brand img{width:37px}.cover > img{width:100%;height:72mm;object-fit:cover;border-radius:2mm;margin:9mm 0 4mm}
      .eyebrow{font-size:9pt;font-weight:800;color:${course.accent};margin:0 0 7px;letter-spacing:.045em}
      .cover .eyebrow{color:#d8d0ff}.cover .subtitle{font-size:14pt;color:#e5e3f2}.cover .lead{max-width:90%;font-size:11pt}
      .toc{margin:9mm 0 0}.toc ol{padding-left:22px}.toc li{padding:3px 4px;border-bottom:1px solid #e8e5eb}
      .chapter,.appendix{break-before:page}.chapter header{border-bottom:1px solid #dcd8e4;padding-bottom:7px}
      .units{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7mm}.unit{min-width:0}
      aside,figure{padding:9px 10px;background:${course.pale};border-radius:1.5mm;margin:7px 0;break-inside:avoid}
      aside p{margin:3px 0 0}.diagram{color:${course.accent};font-weight:750;margin:4px 0}
      figure figcaption, caption{font-weight:800;text-align:left}.bar{display:flex;gap:5px;align-items:center;font-size:8pt}
      .bar span{width:23%}.bar i{display:block;height:6px;background:${course.accent}} .bar b{white-space:nowrap}
      table{border-collapse:collapse;width:100%;font-size:9.1pt;margin-block:7px}td,th{padding:4px;border-bottom:1px solid #e8e5eb;text-align:left}
      pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#222741;color:white;padding:7px;font:9.2pt/1.5 monospace;border-radius:1.5mm}
      dd{margin:2px 0 11px}dt{font-weight:800}.appendix strong{color:${course.accent}}
      </style></head><body>
      <section class="cover"><div class="brand"><img alt="" src="data:image/svg+xml;base64,${mark}"> Kursavio</div>
      <p class="eyebrow">Podręcznik pilotażowy · wersja 1.0.0</p><h1>${html(course.title)}</h1>
      <p class="subtitle">${html(course.subtitle)}</p><img alt="" src="data:image/webp;base64,${cover}">
      <p class="lead">${html(course.summary)}</p></section>
      <section class="toc"><h2>Spis treści</h2><ol>${course.modules.map((m, i) => `<li><a href="#mod-${i}">${html(m.title)}</a></li>`).join("")}<li><a href="#slownik">Słownik i źródła</a></li></ol></section>
      ${course.modules
        .map(
          (
            module,
            i,
          ) => `<section class="chapter" id="mod-${i}"><header><p class="eyebrow">Moduł 0${i + 1}</p><h2>${html(module.title)}</h2></header>
      <div class="units">${module.lessons
        .map(
          (
            unit,
            j,
          ) => `<article class="unit"><h3>${i + 1}.${j + 1} ${html(unit.title)}</h3>
      <p><strong>Cel</strong> · ${html(unit.content.goals[0])}</p>
      ${unit.content.blocks.map(printBlock).join("")}</article>`,
        )
        .join("")}</div></section>`,
        )
        .join("")}
      <section class="appendix" id="slownik"><p class="eyebrow">Materiały uzupełniające</p><h2>Słownik i źródła</h2><dl>${course.glossary.map(([name, value]) => `<dt>${html(name)}</dt><dd>${html(value)}</dd>`).join("")}</dl>
      <h3>Źródła i dalsza nauka</h3><ul>${course.sources.map(({ label, url }) => `<li><a href="${html(url)}">${html(label)}</a></li>`).join("")}</ul>
      <aside><strong>Wróć do kursu</strong><p>Podręcznik towarzyszy ćwiczeniom w Kursavio. Po samodzielnym wykonaniu zadania porównaj tok rozumowania z rozwiązaniem.</p></aside>
      </section></body></html>`,
        { waitUntil: "load" },
      );
      await page.evaluate(() => document.fonts.ready);
      await page.pdf({
        path: join(
          dir,
          index === 0 ? "podrecznik-budzet.pdf" : "podrecznik-prompty.pdf",
        ),
        preferCSSPageSize: true,
        printBackground: true,
        tagged: true,
        outline: true,
        displayHeaderFooter: true,
        headerTemplate: "<div></div>",
        footerTemplate:
          '<div style="width:100%;margin:0 17mm;color:#525970;font:10px system-ui;display:flex;justify-content:space-between"><span>Kursavio · materiał pilotażowy</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
      });
      await page.close();
    }
  } finally {
    await browser.close();
  }
}

function workbook() {
  const zip = new JSZip();
  const xml = (value: string) =>
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + value;
  const office = "http://schemas.openxmlformats.org";
  const cell = (id: string, value: string | number, style = 0) =>
    typeof value === "number"
      ? `<c r="${id}" s="${style}"><v>${value}</v></c>`
      : `<c r="${id}" s="${style}" t="inlineStr"><is><t>${html(value)}</t></is></c>`;
  const formula = (id: string, value: string, computed: number) =>
    `<c r="${id}" s="2"><f>${html(value)}</f><v>${computed}</v></c>`;
  const sheet = (solved: boolean) =>
    xml(`<worksheet xmlns="${office}/spreadsheetml/2006/main">
    <cols><col min="1" max="1" width="32" customWidth="1"/><col min="2" max="4" width="22" customWidth="1"/></cols>
    <sheetData><row r="1">${["Kategoria", "Plan (zł)", "Wydano (zł)", "Odchylenie (zł)"].map((item, i) => cell("ABCD"[i] + "1", item, 1)).join("")}</row>
    ${budget
      .map(([name, planned, spent], i) => {
        const r = i + 2;
        return `<row r="${r}">${cell("A" + r, name)}${cell("B" + r, planned, 2)}${cell("C" + r, spent, 2)}${solved ? formula("D" + r, `C${r}-B${r}`, spent - planned) : ""}</row>`;
      })
      .join("")}
    <row r="6">${cell("A6", "Razem", 1)}${solved ? formula("B6", "SUM(B2:B5)", 1480) + formula("C6", "SUM(C2:C5)", 1440) + formula("D6", "SUM(D2:D5)", -40) : ""}</row>
    <row r="8">${cell("A8", solved ? "Kontrola: odchylenie to −40 zł. Najpierw zbadaj jedzenie (+80 zł)." : "Uzupełnij kolumnę D i wiersz 6. Wpisz rekomendację poniżej.")}</row>
    </sheetData></worksheet>`);
  zip.file(
    "[Content_Types].xml",
    xml(`<Types xmlns="${office}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
    <Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
    <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
    ${[1, 2].map((n) => `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`),
  );
  zip.file(
    "_rels/.rels",
    xml(
      `<Relationships xmlns="${office}/package/2006/relationships"><Relationship Id="rId1" Type="${office}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    ),
  );
  zip.file(
    "xl/workbook.xml",
    xml(
      `<workbook xmlns="${office}/spreadsheetml/2006/main" xmlns:r="${office}/officeDocument/2006/relationships"><sheets><sheet name="Start" sheetId="1" r:id="rId1"/><sheet name="Rozwiązanie" sheetId="2" r:id="rId2"/></sheets><calcPr fullCalcOnLoad="1"/></workbook>`,
    ),
  );
  zip.file(
    "xl/_rels/workbook.xml.rels",
    xml(`<Relationships xmlns="${office}/package/2006/relationships">
    ${[1, 2].map((n) => `<Relationship Id="rId${n}" Type="${office}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${n}.xml"/>`).join("")}
    <Relationship Id="rId3" Type="${office}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
  );
  zip.file(
    "xl/styles.xml",
    xml(`<styleSheet xmlns="${office}/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts>
    <fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF285E4E"/><bgColor indexed="64"/></patternFill></fill></fills>
    <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
    <cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>
    <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`),
  );
  zip.file("xl/worksheets/sheet1.xml", sheet(false));
  zip.file("xl/worksheets/sheet2.xml", sheet(true));
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}

async function run() {
  await mkdir(dir, { recursive: true });
  await makeBooks();
  const xlsx = await workbook();
  await Promise.all(
    ["budzet-domowy.xlsx", "budzet-final.xlsx"].map((name) =>
      writeFile(join(dir, name), xlsx),
    ),
  );
  await writeFile(
    join(dir, "szablony-promptow.txt"),
    `Kursavio · Skuteczne prompty AI · materiał testowy v1.0.0

A. Zespół strony internetowej
Ola przygotuje nową listę pytań do klientów do piątku. Trzeba uzgodnić nazwy sekcji. Osobę odpowiedzialną ustalimy jutro.

B. Warsztaty dla początkujących
Tomek zarezerwuje salę we wtorek. Agata przygotuje instrukcję dla uczestników. Termin instrukcji zależy od potwierdzenia programu.

C. Szablon
Cel: wypisz działania z notatki.
Kontekst: odbiorcą jest zespół realizujący ustalenia.
Ograniczenia: trzymaj się informacji wejściowych. Dla brakującego pola wpisz „do ustalenia”.
Format: tabela Zadanie | Osoba | Termin, a pod nią pytania do wyjaśnienia.

D. Kontrola jakości
1. Odczytaj każdą decyzję w notatce.
2. Porównaj imiona i terminy z oryginałem.
3. Sprawdź, czy pola bez terminu są jawnie oznaczone.
`,
  );
}
run().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
