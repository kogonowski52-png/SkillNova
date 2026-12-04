import { identifyMedia } from "@/lib/admin/media-validation";
import { expandedLimit } from "@/domain/studio/package";
import { readArchive, sha256 } from "@/lib/studio/archive";
import {
  inspectMp4,
  inspectOffice,
  inspectOra,
  inspectPsd,
  inspectSvg,
} from "./graphics";

export const projectZipLimit = 12 * 1024 * 1024;
const projectName = /^[a-z0-9][a-z0-9-]{0,87}\.zip$/;
const textExtensions = new Set([
  "html",
  "css",
  "js",
  "mjs",
  "ts",
  "py",
  "md",
  "txt",
  "json",
  "csv",
  "log",
  "diff",
  "xml",
  "srt",
  "vtt",
]);
const imageExtensions = new Set(["png", "jpg", "jpeg", "webp"]);

const sensitivePath =
  /(?:^|\/)(?:node_modules|__pycache__|id_(?:rsa|ed25519)|secrets?|credentials?)(?:[\/.]|$)/i;
const windowsDevice = /^(?:con|nul|prn|aux|com[0-9]|lpt[0-9])(?:\.|$)/i;
const sensitiveValue =
  /-----BEGIN [^-\r\n]*PRIVATE KEY-----|\b(?:sb_secret_|sk-proj-|github_pat_|ghp_|AKIA)[a-zA-Z0-9_-]{16,}|\beyJ[a-zA-Z0-9_-]{9,}\.[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{12,}\b|\bbearer\s+[a-zA-Z0-9_.\/+~-]{24,}|\b(?:password|client_secret|api[_-]?key|access[_-]?token|refresh[_-]?token)\s*["']?\s*[:=]\s*["'][^"'\r\n]{12,}["']/i;

const decoder = new TextDecoder("utf-8", { fatal: true });

function scanText(data: Buffer) {
  let text: string;
  try {
    text = decoder.decode(data);
  } catch {
    throw new Error("Plik źródłowy musi być zakodowany w UTF-8.");
  }
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text))
    throw new Error("Plik źródłowy zawiera dane binarne.");
  if (sensitiveValue.test(text))
    throw new Error(
      "Wykryto potencjalne dane dostępowe. Usuń je przed ponowną próbą.",
    );
  return text;
}

export function safeProjectName(name: string) {
  return projectName.test(name);
}

export function inspectProjectZip(filename: string, bytes: Buffer) {
  if (!safeProjectName(filename) || bytes.length > projectZipLimit)
    throw new Error("Paczka wymaga krótkiej nazwy ASCII i limitu 12 MiB.");
  const files = readArchive(bytes, { verifyCrc: true });
  const names = new Set([...files.keys()].map((name) => name.toLowerCase()));
  let expandedRemaining =
    expandedLimit -
    [...files.values()].reduce((sum, data) => sum + data.length, 0);
  for (const [name, data] of files) {
    const parts = name.split("/");
    if (
      sensitivePath.test(name) ||
      parts.some(
        (part, i) =>
          part.endsWith(".") ||
          windowsDevice.test(part) ||
          (i < parts.length - 1 &&
            names.has(
              parts
                .slice(0, i + 1)
                .join("/")
                .toLowerCase(),
            )),
      )
    )
      throw new Error("Niedozwolona nazwa lub kolizja ścieżek projektu.");
    const extension = name.split(".").at(-1)?.toLowerCase() ?? "";
    if (textExtensions.has(extension)) {
      const text = scanText(data);
      if (
        (extension === "srt" &&
          !/^\s*1\r?\n\d{2}:\d{2}:\d{2},\d{3} --> /u.test(text)) ||
        (extension === "vtt" && !/^WEBVTT(?:\s|$)/u.test(text))
      )
        throw new Error("Niezgodny format napisów projektu.");
    } else if (extension === "svg") {
      inspectSvg(data, scanText);
    } else if (extension === "psd") {
      inspectPsd(data);
    } else if (extension === "ora") {
      expandedRemaining -= inspectOra(data, expandedRemaining, scanText);
    } else if (
      extension === "docx" ||
      extension === "pptx" ||
      extension === "xlsx"
    ) {
      expandedRemaining -= inspectOffice(
        data,
        extension,
        expandedRemaining,
        scanText,
      );
    } else if (extension === "mp4") {
      inspectMp4(data);
    } else if (imageExtensions.has(extension)) {
      if (!identifyMedia(parts.at(-1)!, data))
        throw new Error("Plik obrazu jest niezgodny z jego rozszerzeniem.");
    } else if (extension === "ttf") {
      if (data.length < 24 || data.readUInt32BE(0) !== 0x00010000)
        throw new Error("Niezgodna sygnatura fontu projektu.");
    } else {
      throw new Error("Typ pliku w paczce jest niedozwolony.");
    }
  }
  if (![...names].some((name) => /(?:^|\/)readme\.md$/.test(name)))
    throw new Error(
      "Dołącz README.md z instrukcją, ograniczeniami i warunkami wykorzystania.",
    );
  return { digest: sha256(bytes), files: files.size };
}
