import { posix } from "node:path";
import { SaxesParser, type SaxesTagNS } from "saxes";
import { identifyMedia } from "@/lib/admin/media-validation";
import { readArchive } from "@/lib/studio/archive";

const svgNamespace = "http://www.w3.org/2000/svg";
const linkNamespace = "http://www.w3.org/1999/xlink";
const relNamespace =
  "http://schemas.openxmlformats.org/package/2006/relationships";
const utf8 = new TextDecoder("utf-8", { fatal: true });
const maxPixels = 16_000_000;
const maxXml = 4 * 1024 * 1024;

function expect(condition: unknown, detail: string): asserts condition {
  if (!condition)
    throw new Error("Niedozwolony lub uszkodzony " + detail + ".");
}

function structure(
  data: Buffer,
  visit: (tag: SaxesTagNS, level: number) => void,
) {
  expect(data.length <= maxXml, "rozmiar XML");
  let nesting = 0;
  let tags = 0;
  const parser = new SaxesParser({ xmlns: true });
  parser.on("error", () => expect(false, "składnia XML"));
  parser.on("doctype", () => expect(false, "DTD"));
  parser.on("processinginstruction", () => expect(false, "kod XML"));
  parser.on("opentag", (tag) => {
    expect(++tags <= 40_000 && ++nesting <= 40, "układ XML");
    visit(tag, nesting);
  });
  parser.on("closetag", () => nesting--);
  parser.write(utf8.decode(data)).close();
}

function dimensions(width: number, height: number) {
  expect(
    Number.isInteger(width) &&
      Number.isInteger(height) &&
      width > 0 &&
      height > 0 &&
      width * height <= maxPixels,
    "rozmiar płótna",
  );
}

function raster(name: string, data: Buffer) {
  expect(identifyMedia(name, data), "plik obrazu");
  if (name.toLowerCase().endsWith(".png")) {
    dimensions(data.readUInt32BE(16), data.readUInt32BE(20));
  }
}

const svgTags = new Set(
  "svg g defs title desc symbol use image path rect circle ellipse line polyline polygon text tspan textPath linearGradient radialGradient stop clipPath mask pattern marker".split(
    " ",
  ),
);
const svgLocal = /^#[a-zA-Z_][\w.-]*$/;
const inlineImage =
  /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/;
export function inspectSvg(data: Buffer, scanText: (bytes: Buffer) => string) {
  scanText(data);
  structure(data, (tag, level) => {
    expect(tag.uri === svgNamespace && svgTags.has(tag.local), "element SVG");
    if (level === 1) expect(tag.local === "svg", "korzeń SVG");
    for (const { local, uri, value } of Object.values(tag.attributes)) {
      if (uri === "http://www.w3.org/2000/xmlns/") continue;
      expect(
        (!uri ||
          uri === linkNamespace ||
          (uri === "http://www.w3.org/XML/1998/namespace" &&
            ["space", "lang"].includes(local))) &&
          !/^on|^src$|^base$/i.test(local),
        "atrybut SVG",
      );
      if (local === "style") {
        expect(/^--[a-z][a-z-]{0,20}:#[0-9a-f]{6};?$/i.test(value), "styl SVG");
        continue;
      }
      if (local === "href") {
        if (svgLocal.test(value)) continue;
        const match = tag.local === "image" && inlineImage.exec(value);
        expect(match && match[2].length % 4 === 0, "odsyłacz SVG");
        raster("obraz." + match[1], Buffer.from(match[2], "base64"));
      } else {
        const cleaned = value.replace(/url\(\s*#[a-zA-Z_][\w.-]*\s*\)/gi, "");
        expect(
          !/url\s*\(|\\|@import|\b(?:https?|file|javascript|data):/i.test(
            cleaned,
          ),
          "odsyłacz SVG",
        );
      }
    }
  });
}

export function inspectPsd(data: Buffer) {
  expect(
    data.length >= 40 &&
      data.toString("ascii", 0, 4) === "8BPS" &&
      data.readUInt16BE(4) === 1 &&
      data.subarray(6, 12).every((byte) => byte === 0),
    "nagłówek PSD",
  );
  const channels = data.readUInt16BE(12);
  const height = data.readUInt32BE(14);
  const width = data.readUInt32BE(18);
  const depth = data.readUInt16BE(22);
  dimensions(width, height);
  expect(
    channels >= 1 &&
      channels <= 8 &&
      [8, 16].includes(depth) &&
      [1, 3].includes(data.readUInt16BE(24)),
    "tryb PSD",
  );
  expect(
    width * height * channels * (depth / 8) <= 64 * 1024 * 1024,
    "raster PSD",
  );
  let cursor = 26;
  for (let section = 0; section < 3; section++) {
    expect(cursor + 4 <= data.length - 2, "sekcja PSD");
    const length = data.readUInt32BE(cursor);
    cursor += length + 4;
    expect(cursor <= data.length - 2, "sekcja PSD");
  }
  const compression = data.readUInt16BE(cursor);
  cursor += 2;
  const rowLength = width * (depth / 8);
  const rows = channels * height;
  if (compression === 0) {
    expect(data.length === cursor + rows * rowLength, "raster PSD");
    return;
  }
  expect(compression === 1 && cursor + rows * 2 < data.length, "kompresja PSD");
  let next = cursor + rows * 2;
  for (let row = 0; row < rows; row++) {
    const end = next + data.readUInt16BE(cursor + row * 2);
    expect(end <= data.length, "wiersz PSD");
    let produced = 0;
    while (next < end) {
      const code = data.readInt8(next++);
      if (code >= 0) {
        produced += code + 1;
        next += code + 1;
      } else if (code !== -128) {
        produced += 1 - code;
        next++;
      }
      expect(next <= end && produced <= rowLength, "wiersz PSD");
    }
    expect(produced === rowLength, "wiersz PSD");
  }
  expect(next === data.length, "koniec PSD");
}

function nestedArchive(data: Buffer, budget: number) {
  const files = readArchive(data, {
    verifyCrc: true,
    nested: true,
    maxExpandedBytes: budget,
  });
  const names = new Set([...files.keys()].map((name) => name.toLowerCase()));
  for (const name of names) {
    const pieces = name.split("/");
    expect(
      pieces.every(
        (piece, index) =>
          !piece.endsWith(".") &&
          !/^(?:con|nul|prn|aux|com[0-9]|lpt[0-9])(?:\.|$)/i.test(piece) &&
          (index === pieces.length - 1 ||
            !names.has(pieces.slice(0, index + 1).join("/"))),
      ),
      "konflikt ścieżek wewnętrznych",
    );
  }
  return files;
}

export function inspectOra(
  data: Buffer,
  budget: number,
  scanText: (bytes: Buffer) => string,
) {
  const files = nestedArchive(data, budget);
  expect(
    files.get("mimetype")?.toString("ascii") === "image/openraster",
    "typ ORA",
  );
  expect(
    data.readUInt16LE(8) === 0 &&
      data.toString("ascii", 30, 38) === "mimetype" &&
      files.has("mergedimage.png"),
    "struktura ORA",
  );
  const stack = files.get("stack.xml");
  expect(stack, "manifest ORA");
  scanText(stack);
  const referenced = new Set<string>();
  let stacks = 0;
  structure(stack, (tag, level) => {
    expect(!tag.uri, "element ORA");
    if (level === 1) {
      expect(tag.local === "image", "korzeń ORA");
      dimensions(
        Number(tag.attributes.w?.value),
        Number(tag.attributes.h?.value),
      );
    } else if (tag.local === "stack") {
      stacks++;
    } else {
      const file = tag.attributes.src?.value;
      expect(
        tag.local === "layer" &&
          file &&
          /^data\/[\w.-]+\.png$/.test(file) &&
          files.has(file),
        "warstwa ORA",
      );
      referenced.add(file);
    }
  });
  expect(stacks > 0 && referenced.size > 0, "pusta kompozycja ORA");
  for (const [part, bytes] of files) {
    if (["mimetype", "stack.xml"].includes(part)) continue;
    expect(
      referenced.has(part) ||
        ["mergedimage.png", "Thumbnails/thumbnail.png"].includes(part),
      "dodatkowy plik ORA",
    );
    raster("obraz.png", bytes);
  }
  return [...files.values()].reduce((sum, bytes) => sum + bytes.length, 0);
}

const officeEntry = {
  docx: "word/document.xml",
  pptx: "ppt/presentation.xml",
  xlsx: "xl/workbook.xml",
};
const relationshipTypes = new Set(
  "slideLayout slideMaster slide image theme officeDocument thumbnail core-properties extended-properties styles printerSettings presProps viewProps tableStyles stylesWithEffects settings webSettings fontTable numbering customXml header footer customXmlProps worksheet sharedStrings table chart calcChain hyperlink".split(
    " ",
  ),
);

export function inspectOffice(
  data: Buffer,
  ext: keyof typeof officeEntry,
  budget: number,
  scanText: (bytes: Buffer) => string,
) {
  const files = nestedArchive(data, budget);
  const main = officeEntry[ext];
  expect(
    files.has(main) &&
      files.has("[Content_Types].xml") &&
      files.has("_rels/.rels"),
    "typ dokumentu Office",
  );
  let officeRoot = false;
  const blocked =
    /(?:macroEnabled|vbaProject|activeX|oleObject|externalLink|embeddedPackage)/i;
  for (const [part, bytes] of files) {
    expect(!blocked.test(part), "aktywna część Office");
    if (/\.(png|jpe?g|webp)$/i.test(part)) {
      raster(posix.basename(part), bytes);
    } else {
      expect(/\.(xml|rels)$/.test(part), "dodatkowa część Office");
      scanText(bytes);
      structure(bytes, (tag, level) => {
        expect(
          !/^(?:oleObject|altChunk|ddeLink|object|externalReference|control|webExtension)$/i.test(
            tag.local,
          ),
          "aktywna treść Office",
        );
        if (part.endsWith(".rels")) {
          expect(
            tag.uri === relNamespace &&
              (level === 1
                ? tag.local === "Relationships"
                : level === 2 && tag.local === "Relationship"),
            "relacja Office",
          );
          if (level === 1) return;
          const type = tag.attributes.Type?.value;
          const target = tag.attributes.Target?.value;
          expect(
            type &&
              target &&
              /^http:\/\/schemas\.openxmlformats\.org\/(?:officeDocument\/2006\/relationships|package\/2006\/relationships)\//.test(
                type,
              ) &&
              relationshipTypes.has(type.split("/").at(-1)!) &&
              tag.attributes.TargetMode?.value !== "External" &&
              /^[A-Za-z0-9._/-]+$/.test(target),
            "zewnętrzna lub aktywna relacja Office",
          );
          const folder = posix.dirname(posix.dirname(part));
          const resolved = target.startsWith("/")
            ? target.slice(1)
            : posix.normalize(posix.join(folder, target));
          expect(files.has(resolved), "brakujący cel relacji Office");
          if (part === "_rels/.rels" && type.endsWith("/officeDocument"))
            officeRoot = resolved === main;
        }
        if (part === "[Content_Types].xml")
          expect(
            !blocked.test(tag.attributes.ContentType?.value ?? ""),
            "typ aktywnej treści Office",
          );
        if (part.startsWith("xl/") && tag.local === "f")
          expect(
            !tag.attributes.t?.value ||
              ["normal", "shared", "array"].includes(tag.attributes.t.value),
            "typ formuły Office",
          );
      });
      if (part.startsWith("xl/"))
        expect(
          !/\b(?:DDE|WEBSERVICE|RTD|HYPERLINK)\s*\(|\bDDEAUTO\b/i.test(
            utf8.decode(bytes),
          ),
          "zewnętrzna formuła Office",
        );
    }
  }
  expect(officeRoot, "dokument główny Office");
  return [...files.values()].reduce((sum, bytes) => sum + bytes.length, 0);
}

export function inspectMp4(data: Buffer) {
  expect(identifyMedia("wideo.mp4", data), "nagłówek MP4");
  let position = 0;
  const kinds = new Set<string>();
  while (position < data.length) {
    expect(position + 8 <= data.length, "blok MP4");
    const size = data.readUInt32BE(position);
    const kind = data.toString("ascii", position + 4, position + 8);
    expect(size >= 8 && position + size <= data.length, "blok MP4");
    expect(
      ["ftyp", "free", "skip", "wide", "moov", "mdat"].includes(kind),
      "typ bloku MP4",
    );
    if (kind !== "mdat" && !["free", "skip", "wide"].includes(kind))
      expect(!kinds.has(kind), "powtarzający się blok MP4");
    if (kind === "moov")
      expect(
        size >= 32 &&
          data
            .subarray(position + 8, position + size)
            .includes(Buffer.from("trak")),
        "ścieżka MP4",
      );
    kinds.add(kind);
    position += size;
  }
  expect(kinds.has("moov") && kinds.has("mdat"), "struktura MP4");
}
