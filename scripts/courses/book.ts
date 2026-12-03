import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { z } from "zod";
import { lessonContent, type LessonBlock } from "@/domain/learning";
import { html, printBlock } from "../lms/print-block";

const palette = {
  violet: { ink: "#221947", accent: "#553cd5", pale: "#f0ebff" },
  emerald: { ink: "#142e2b", accent: "#167457", pale: "#e8f6ee" },
  navy: { ink: "#14253e", accent: "#245fb1", pale: "#eaf2ff" },
} as const;
export type PressStyle = keyof typeof palette;
export const bookSource = z.object({
  id: z.string(),
  title: z.string().min(1),
  version: z.string(),
  revision: z.number(),
  fields: z
    .object({
      description: z.string().optional(),
      summary: z.string().optional(),
      goals: z.array(z.string()).optional(),
      cover: z
        .object({
          asset: z
            .string()
            .regex(/^[a-z0-9-]+$/)
            .optional(),
          art: z.number().int().min(0).max(15).optional(),
        })
        .optional(),
    })
    .optional(),
  sources: z.array(
    z.object({
      title: z.string(),
      publisher: z.string(),
      url: z.url().refine((value) => value.startsWith("https://")),
      checked: z.string().nullable().optional(),
    }),
  ),
  modules: z
    .array(
      z.object({
        title: z.string(),
        lessons: z
          .array(
            z.object({
              title: z.string(),
              slug: z.string().nullable(),
              body: lessonContent,
              resources: z
                .array(
                  z.object({
                    title: z.string().max(220),
                    description: z.string().max(2000),
                  }),
                )
                .max(12)
                .default([]),
              images: z
                .array(
                  z.object({
                    id: z.uuid(),
                    key: z.string(),
                    mime: z.string(),
                    bytes: z.number(),
                  }),
                )
                .default([]),
            }),
          )
          .min(1),
      }),
    )
    .min(1),
});
export type BookSource = z.infer<typeof bookSource>;
const style = ({ ink, accent, pale }: (typeof palette)[PressStyle]) => `
@page{size:A4;margin:16mm 17mm 17mm}
*{box-sizing:border-box}body{font:400 11pt/1.53 Manrope,sans-serif;color:#1b2234;margin:0}
h1,h2,h3,h4,p{margin:0 0 7px} h1{font-size:38pt;line-height:1.04;letter-spacing:-.052em}
h2{font-size:24pt;line-height:1.1;letter-spacing:-.04em} h3{font-size:15pt;margin:13px 0 7px}
h4{font-size:11pt} a{color:${accent}} ul,ol{padding-left:19px;margin:6px 0 9px} li{margin:2px 0}
.cover{background:${ink};color:white;padding:13mm 11mm;border-radius:4mm;min-height:184mm;overflow-wrap:anywhere}
.cover .kicker{color:#e1dbff}.cover h1{max-width:95%}.cover p{font-size:12pt}.cover img.cover-art{width:100%;height:78mm;object-fit:cover;border-radius:3mm;margin-top:8mm}
.brand{font-size:14pt;font-weight:800;display:flex;align-items:center;gap:7px;margin-bottom:12mm}.brand img{width:30px}
.kicker{font-size:9pt;font-weight:800;letter-spacing:.065em;color:${accent};text-transform:uppercase}
.legal{margin-top:7mm;font-size:9pt;color:#e3def1}
.toc,.chapter[id],.sources,.resource-index{break-before:page}.toc li{border-bottom:1px solid #e6e9f1;padding:2px 0}.toc>ol>li{padding-bottom:4px}
.chapter{background:${pale};border-left:3mm solid ${accent};padding:8mm;border-radius:0 3mm 3mm 0}
.toc+.chapter,.lesson{margin-top:7mm}.lesson header,.sources header,.resource-index>header{border-bottom:1px solid #ccd4e5;margin-bottom:4mm;padding-bottom:3mm;break-after:avoid}
.resource{margin:4mm 0;border-bottom:1px solid #e6e9f1;padding-bottom:2mm}.resource header{break-after:avoid}
aside,figure{padding:9px 10px;background:${pale};border-radius:1.5mm;margin:9px 0;break-inside:avoid}
aside p{margin:3px 0} figcaption,caption{font-weight:750;text-align:left}.illustration{display:block;width:100%;max-height:120mm;object-fit:contain}
strong{font-weight:780} .diagram{color:${accent};font-weight:800;margin:4px 0}.bar{display:flex;align-items:center;gap:6px;font-size:9pt}
.bar i{display:block;height:7px;background:${accent}}.bar b{white-space:nowrap}table{width:100%;border-collapse:collapse;font-size:9.5pt;margin:8px 0}
th,td{border:1px solid #cdd7e6;padding:5px;text-align:left;overflow-wrap:anywhere} th{background:${pale}} thead{display:table-header-group} tr{break-inside:avoid}
pre{font:9.3pt/1.42 monospace;background:#202643;color:#f8f6ff;padding:9px 10px;border-radius:2mm;white-space:pre-wrap;overflow-wrap:anywhere}
h2,h3,h4{break-after:avoid} p{orphans:3;widows:3}.note{font-size:9pt;color:#47516a} .glossary{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}
blockquote{border-left:2px solid ${accent};padding:6px 10px;margin:8px 0}
`;
const fontPath = (file: string) => join(process.cwd(), "public", file);

export async function renderBook(
  input: BookSource,
  theme: PressStyle,
  includeSolutions: boolean,
  images: ReadonlyMap<string, string> = new Map(),
) {
  const data = bookSource.parse(input);
  const fonts = await Promise.all(
    ["latin", "latin-ext"].map(async (subset) =>
      (
        await readFile(
          fontPath("fonts/manrope-" + subset + "-wght-normal.woff2"),
        )
      ).toString("base64"),
    ),
  );
  const mark = (await readFile(fontPath("brand/mark.svg"))).toString("base64");
  const coverInfo = data.fields?.cover;
  const coverFile = coverInfo?.asset
    ? "images/courses/" + coverInfo.asset + ".webp"
    : "images/cover-" + String(coverInfo?.art ?? 0).padStart(2, "0") + ".webp";
  const cover = await readFile(fontPath(coverFile))
    .then((buffer) => buffer.toString("base64"))
    .catch(() => null);
  const approvedImages = new Map(images);
  const officialFiles = new Set<string>();
  for (const item of data.modules
    .flatMap((m) => m.lessons)
    .flatMap((lesson) => lesson.body.blocks)) {
    const sources =
      item.type === "illustration" || item.type === "screenshot"
        ? [item.source]
        : item.type === "gallery"
          ? item.images.map((x) => x.source)
          : [];
    for (const source of sources)
      if (source.startsWith("/images/")) officialFiles.add(source);
  }
  for (const source of [...officialFiles].slice(0, 200)) {
    const asset = await readFile(fontPath(source.slice(1))).catch(() => null);
    if (!asset || asset.length > 512000) continue;
    const mime = source.endsWith(".webp")
      ? "image/webp"
      : source.endsWith(".png")
        ? "image/png"
        : "image/jpeg";
    approvedImages.set(
      source,
      "data:" + mime + ";base64," + asset.toString("base64"),
    );
  }
  const image = (source: string) => approvedImages.get(source);
  const list = (items: string[]) =>
    "<ul>" +
    items.map((part) => "<li>" + html(part) + "</li>").join("") +
    "</ul>";
  const bookParts: string[] = [];
  const resources: string[] = [];
  const practiceTypes = new Set<LessonBlock["type"]>([
    "task",
    "solution",
    "exercise",
    "checklist",
    "simulator",
  ]);
  const glossary = new Map<string, string>();
  data.modules.forEach((module, m) => {
    bookParts.push(
      `<section class="chapter" id="mod-${m}"><p class="kicker">Moduł ${m + 1}</p><h2>${html(module.title)}</h2><ol>${module.lessons.map((lesson, l) => `<li><a href="#lek-${m}-${l}">${html(lesson.title)}</a></li>`).join("")}</ol></section>`,
    );
    module.lessons.forEach((lesson, l) => {
      for (const block of lesson.body.blocks)
        if (block.type === "definition" || block.type === "concept")
          glossary.set(block.term, block.text);
      const core = lesson.body.blocks.filter(
        (item) => !practiceTypes.has(item.type),
      );
      const practice = lesson.body.blocks.filter(
        (item) =>
          practiceTypes.has(item.type) &&
          (includeSolutions || item.type !== "solution"),
      );
      const id = "lek-" + m + "-" + l;
      bookParts.push(`<section class="lesson" id="${id}"><header><p class="kicker">Moduł ${m + 1} · Lekcja ${l + 1}</p><h2>${html(lesson.title)}</h2></header>
        <h3>Cele</h3>${list(lesson.body.goals)}${core.map((item) => printBlock(item, image)).join("")}
        ${practice.length ? "<h3>Zeszyt ćwiczeń</h3>" + practice.map((item) => printBlock(item, image, includeSolutions)).join("") : ""}</section>`);
      for (const resource of [...lesson.resources].sort(
        (a, b) =>
          a.title.localeCompare(b.title, "pl") ||
          a.description.localeCompare(b.description, "pl"),
      )) {
        resources.push(`<section class="resource"><header><p class="kicker">Lekcja ${m + 1}.${l + 1}</p>
          <h3>${html(resource.title)}</h3><p>Do lekcji <a href="#${id}">${html(lesson.title)}</a></p></header>
          ${resource.description
            .split(/\r?\n/)
            .filter(Boolean)
            .map((text) => "<p>" + html(text) + "</p>")
            .join("")}
          </section>`);
      }
    });
  });
  const doc = `<!doctype html><html lang="pl"><head><meta charset="utf-8"><title>${html(data.title)} | Kursavio</title><style>
    @font-face{font-family:Manrope;src:url(data:font/woff2;base64,${fonts[0]});font-weight:400 800}
    @font-face{font-family:Manrope;src:url(data:font/woff2;base64,${fonts[1]});font-weight:400 800;unicode-range:U+0100-024F}
    ${style(palette[theme])}</style></head>
    <body><section class="cover"><div class="brand"><img src="data:image/svg+xml;base64,${mark}" alt=""> Kursavio</div>
      <p class="kicker">Akademia Kompetencji Online</p><h1>${html(data.title)}</h1>
      <p>Podręcznik z ćwiczeniami · ${html(data.id)}</p>${cover ? `<img class="cover-art" alt="" src="data:image/webp;base64,${cover}">` : ""}
      <p>${html(data.fields?.summary ?? "")}</p><p class="legal">Wydanie ${html(data.version)} · rewizja ${data.revision} · Wydanie robocze</p></section>
    <section class="toc"><p class="kicker">Program</p><h2>Spis treści</h2>
      <ol>${data.modules.map((m, i) => `<li><b><a href="#mod-${i}">${html(m.title)}</a></b><ol>${m.lessons.map((l, n) => `<li><a href="#lek-${i}-${n}">${html(l.title)}</a></li>`).join("")}</ol></li>`).join("")}</ol>
      ${resources.length ? '<p><a href="#materials">Materiały do pracy własnej</a></p>' : ""}
    </section>
    ${data.fields?.goals?.length ? `<section class="chapter"><p class="kicker">Przed nauką</p><h2>Umiejętności po kursie</h2>${list(data.fields.goals)}</section>` : ""}
    ${bookParts.join("")}
    ${resources.length ? `<section class="resource-index" id="materials"><header><p class="kicker">Praktyka</p><h2>Materiały do pracy własnej</h2></header>${resources.join("")}</section>` : ""}
    <section class="sources"><header><p class="kicker">Materiały odniesienia</p><h2>Słownik i źródła</h2></header>
      <div class="glossary">${Array.from(glossary)
        .map(
          ([term, text]) =>
            `<aside><strong>${html(term)}</strong><p>${html(text)}</p></aside>`,
        )
        .join("")}</div>
      <ul>${data.sources.map((s) => `<li><a href="${html(s.url)}">${html(s.title)}</a> · ${html(s.publisher)}${s.checked ? " · sprawdzono " + html(s.checked) : ""}</li>`).join("")}</ul>
    </section></body></html>`;
  if (Buffer.byteLength(doc) > 32 * 1024 * 1024)
    throw new Error("Podręcznik przekracza limit roboczy ilustracji.");
  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM,
    timeout: 20_000,
    args: ["--disable-dev-shm-usage"],
  });
  try {
    const page = await browser.newPage({ javaScriptEnabled: false });
    await page.route(/^(https?|file):/i, (route) => route.abort());
    await page.setContent(doc, { waitUntil: "load", timeout: 40_000 });
    const result = await page.pdf({
      preferCSSPageSize: true,
      printBackground: true,
      tagged: true,
      outline: true,
      displayHeaderFooter: true,
      headerTemplate:
        '<div style="font:8px sans-serif;color:#5a6073;margin-left:17mm">Kursavio · Akademia Kompetencji Online</div>',
      footerTemplate:
        '<div style="font:8px sans-serif;color:#5a6073;margin:0 17mm;width:100%;text-align:right"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
    });
    const parsed = await PDFDocument.load(result);
    return { bytes: result, pages: parsed.getPageCount() };
  } finally {
    await browser.close();
  }
}
