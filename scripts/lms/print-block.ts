import type { LessonBlock } from "../../src/domain/learning";
export const html = (input: string) =>
  input.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ] ?? c,
  );
export const inline = (input: string) =>
  html(input).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
const toList = (items: string[]) =>
  `<ul>${items.map((item) => `<li>${inline(item)}</li>`).join("")}</ul>`;
const box = (title: string, value: string) =>
  `<aside><strong>${html(title)}</strong>${value}</aside>`;
export function printBlock(
  block: LessonBlock,
  imageSource?: (source: string) => string | undefined,
  showSolutions = true,
): string {
  switch (block.type) {
    case "illustration":
    case "screenshot": {
      const image = imageSource?.(block.source);
      return image
        ? `<figure><img class="illustration" src="${html(image)}" alt="${html(block.alt)}"><figcaption>${html(block.caption ?? block.alt)}</figcaption></figure>`
        : `<p><em>${html(block.caption ?? block.alt)}</em></p>`;
    }
    case "gallery":
      return block.images
        .map((item) =>
          printBlock({ ...item, type: "illustration" }, imageSource),
        )
        .join("");
    case "quote":
      return `<blockquote>${inline(block.text)}${block.author ? ` <cite>${html(block.author)}</cite>` : ""}</blockquote>`;
    case "flashcard":
      return box(block.front, `<p>${inline(block.back)}</p>`);
    case "download":
      return "<p><em>Plik do pobrania jest w materiałach lekcji w Kursavio.</em></p>";
    case "audio":
    case "video":
      return box(block.title, `<p>${inline(block.transcript)}</p>`);
    case "simulator":
      return "<p><em>Symulator interaktywny otworzysz w lekcji w Kursavio.</em></p>";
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
        showSolutions ? `<p>${inline(block.exercise.explanation)}</p>` : "",
      );
    default:
      return "";
  }
}
