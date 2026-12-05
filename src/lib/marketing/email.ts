import type { MarketingBlock } from "./model";

const escape = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ] ?? char,
  );

export function renderMarketingEmail({
  origin,
  preheader,
  blocks,
  unsubscribe,
}: {
  origin: string;
  preheader: string;
  blocks: MarketingBlock[];
  unsubscribe?: string;
}) {
  const createLink = (path: string) => new URL(path, origin).href;
  const text: string[] = [];
  const html: string[] = [];
  for (const block of blocks) {
    const value = block.text ?? "";
    const safe = escape(value);
    switch (block.type) {
      case "logo":
        text.push("Kursavio · Akademia Kompetencji Online");
        html.push(
          '<p style="font-size:20px;font-weight:bold;color:#443098">Kursavio</p>',
        );
        break;
      case "heading":
        text.push(value);
        html.push(
          `<h1 style="font-size:26px;line-height:1.2;color:#211a38">${safe}</h1>`,
        );
        break;
      case "image":
        if (!block.src) break;
        text.push(block.alt ?? "");
        html.push(
          `<img width="520" style="width:100%;height:auto;border-radius:12px" src="${escape(createLink(block.src))}" alt="${escape(block.alt ?? "")}">`,
        );
        break;
      case "button":
      case "course":
      case "bundle":
      case "premium": {
        if (!block.href) break;
        const href = createLink(block.href);
        const label = value || "Zobacz aktualną ofertę";
        text.push(`${label} — ${href}`);
        html.push(
          `<p><a style="display:inline-block;background:#4d37bf;color:#fff;padding:11px 16px;border-radius:8px;font-weight:bold" href="${escape(href)}">${escape(label)}</a></p>`,
        );
        break;
      }
      case "divider":
        html.push('<hr style="border:0;border-top:1px solid #ded5ee">');
        break;
      case "unsubscribe":
        break;
      case "benefits":
        text.push(value);
        html.push(
          `<ul>${value
            .split("\n")
            .filter(Boolean)
            .map((line) => `<li>${escape(line)}</li>`)
            .join("")}</ul>`,
        );
        break;
      default:
        text.push(value);
        html.push(`<p>${safe.replaceAll("\n", "<br>")}</p>`);
    }
  }
  if (unsubscribe) {
    text.push(`Preferencje i wypisanie — ${unsubscribe}`);
    html.push(
      `<p><a style="color:#443098" href="${escape(unsubscribe)}">Preferencje i wypisanie</a></p>`,
    );
  }
  return {
    text: [preheader, ...text, "Wiadomość testowa Kursavio."]
      .filter(Boolean)
      .join("\n\n"),
    html: `<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0;background:#f0ebff;color:#211a38;font:16px/1.6 system-ui,sans-serif"><p style="display:none">${escape(preheader)}</p><table role="presentation" width="100%" cellpadding="0" style="padding:16px"><tr><td align="center"><table role="presentation" width="100%" style="max-width:560px;background:#fff;border-radius:16px"><tr><td style="padding:24px;text-align:left">${html.join("")}<small style="color:#59506d">Wiadomość testowa Kursavio</small></td></tr></table></td></tr></table></body></html>`,
  };
}
