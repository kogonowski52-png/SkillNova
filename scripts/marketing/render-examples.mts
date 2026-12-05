import { mkdir, readFile, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { marketingLandings } from "../../src/data/marketing-landings";
import { marketingTemplates } from "../../src/data/marketing-templates";
import { renderMarketingEmail } from "../../src/lib/marketing/email";

const folder = "docs/marketing-materials";
await mkdir(folder + "/e-mail", { recursive: true });
await mkdir(folder + "/kreacje", { recursive: true });
for (const template of marketingTemplates) {
  const rendered = renderMarketingEmail({
    origin: "https://kursavio.pl",
    preheader: template.preheader,
    blocks: template.blocks,
    unsubscribe: "https://kursavio.pl/newsletter",
  });
  await Promise.all([
    writeFile(`${folder}/e-mail/${template.id}.html`, rendered.html),
    writeFile(`${folder}/e-mail/${template.id}.txt`, rendered.text + "\n"),
  ]);
}

const palette = ["#bdebd5", "#ffe4c5", "#f8bce6", "#c0caff", "#ffd2bc"];
const examples = marketingLandings.filter(
  (item) => item.slug !== "akademia-ai",
);
const formats = [
  ["kwadrat", 1080, 1080],
  ["pion", 900, 1300],
  ["poziom", 1200, 630],
] as const;
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM,
});
try {
  const page = await browser.newPage();
  for (const [index, landing] of examples.entries()) {
    const buffer = await readFile(
      `public/images/courses/${landing.image}.webp`,
    );
    for (const [variant, [format, width, height]] of formats.entries()) {
      await page.setViewportSize({ width, height });
      const heading = [landing.heading, landing.skills[0], landing.skills[1]][
        variant
      ];
      const layout = format === "poziom" ? "wide" : "stacked";
      const art = `data:image/webp;base64,${buffer.toString("base64")}`;
      await page.setContent(`<!doctype html><html lang="pl"><meta charset="utf-8"><style>
        *{box-sizing:border-box}body{margin:0;color:#fff;background:#211830;font:24px/1.35 "DejaVu Sans", sans-serif}
        article{height:100vh;display:grid;align-items:center;gap:40px;padding:54px;background:radial-gradient(ellipse at 87% 20%,#4a376c,transparent 58%),#211830}
        .wide{grid-template-columns:1fr .9fr}.stacked{grid-template-rows:auto 1fr}.brand{font-size:30px;font-weight:800;letter-spacing:-.04em}
        h1{font-size:clamp(54px,7vw,98px);letter-spacing:-.07em;line-height:.98;margin:24px 0}
        p{max-width:38ch;color:#f0e2fa}.tag{display:inline-block;background:${palette[index]};color:#251b36;font-weight:750;border-radius:12px;padding:9px 16px}
        img{width:100%;height:auto;max-height:100%;object-fit:cover;border-radius:24px;box-shadow:0 12px 40px #140b2899}
        footer{font-size:18px;color:#eddefa;padding-top:18px}
        </style><article class="${layout}"><div><div class="brand">Kursavio</div><h1>${heading}</h1>
        <p>${landing.intro}</p><span class="tag">Poznaj zapowiedź</span><footer>Projekt kreacji do akceptacji</footer></div>
        <img src="${art}" alt=""></article></html>`);
      await page.screenshot({
        path: `${folder}/kreacje/${landing.slug}-${format}.png`,
        animations: "disabled",
      });
    }
  }
} finally {
  await browser.close();
}
