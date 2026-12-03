import { Buffer } from "node:buffer";

export const maxMediaBytes = 25 * 1024 * 1024;
const formats = {
  pdf: "application/pdf",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  csv: "text/csv",
  txt: "text/plain",
  zip: "application/zip",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  mp3: "audio/mpeg",
  mp4: "video/mp4",
} as const;
type Extension = keyof typeof formats;
const officeFiles: Partial<Record<Extension, string>> = {
  xlsx: "xl/workbook.xml",
  docx: "word/document.xml",
  pptx: "ppt/presentation.xml",
};

function validArchive(bytes: Buffer, extension: Extension) {
  const offset = bytes.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (offset < 0 || bytes.length - offset < 22 || bytes.length - offset > 65557)
    return false;
  const count = bytes.readUInt16LE(offset + 10);
  const size = bytes.readUInt32LE(offset + 12);
  let pointer = bytes.readUInt32LE(offset + 16);
  if (
    pointer + size !== offset ||
    count < 1 ||
    count > 1400 ||
    bytes.readUInt32LE(offset + 4) !== 0
  )
    return false;
  const files = new Set<string>();
  let total = 0;
  for (let index = 0; index < count; index++) {
    if (pointer + 46 > offset || bytes.readUInt32LE(pointer) !== 0x02014b50)
      return false;
    const flags = bytes.readUInt16LE(pointer + 8);
    const method = bytes.readUInt16LE(pointer + 10);
    const compressed = bytes.readUInt32LE(pointer + 20);
    const size = bytes.readUInt32LE(pointer + 24);
    const nameSize = bytes.readUInt16LE(pointer + 28);
    const local = bytes.readUInt32LE(pointer + 42);
    const end = pointer + 46 + nameSize;
    if (
      local + 30 > pointer ||
      bytes.readUInt32LE(local) !== 0x04034b50 ||
      end > offset ||
      flags & 1 ||
      ![0, 8].includes(method)
    )
      return false;
    const name = bytes.toString("utf8", pointer + 46, end);
    const localSize = bytes.readUInt16LE(local + 26);
    if (
      localSize !== nameSize ||
      !bytes
        .subarray(local + 30, local + 30 + localSize)
        .equals(bytes.subarray(pointer + 46, end))
    )
      return false;
    if (
      bytes.readUInt32LE(pointer + 38) >>> 28 === 0xa ||
      /^[\/\\]|[\u0000-\u001f\\:]|(?:^|\/)\.\.?(?:\/|$)/.test(name) ||
      /(?:^|\/)vbaProject\.bin$|\.(exe|com|bat|cmd|js|mjs|htm|html|ps1|svg|vbs|scr|lnk|jar|msi|sh)$/i.test(
        name,
      ) ||
      files.has(name)
    )
      return false;
    total += size;
    if (
      total > 120 * 1024 * 1024 ||
      size > Math.max(1024 * 1024, compressed * 700)
    )
      return false;
    files.add(name);
    pointer =
      end + bytes.readUInt16LE(pointer + 30) + bytes.readUInt16LE(pointer + 32);
  }
  const main = officeFiles[extension];
  return (
    pointer === offset &&
    (!main || (files.has(main) && files.has("[Content_Types].xml")))
  );
}
function textFile(bytes: Buffer, extension: Extension) {
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    if (
      !text.trim() ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text) ||
      /^\s*<(?:!doctype\s+html|html|script|svg)\b/i.test(text)
    )
      return false;
    if (extension === "csv")
      return /[,;\t]/.test(text.split(/\r?\n/, 1)[0] ?? "");
    return true;
  } catch {
    return false;
  }
}
function signature(bytes: Buffer, extension: Extension) {
  const starts = (text: string) =>
    bytes.subarray(0, text.length).toString("latin1") === text;
  switch (extension) {
    case "pdf":
      return (
        starts("%PDF-") && bytes.subarray(-4096).includes(Buffer.from("%%EOF"))
      );
    case "png":
      return (
        bytes.length >= 45 &&
        bytes
          .subarray(0, 8)
          .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
        bytes.toString("ascii", 12, 16) === "IHDR" &&
        bytes.subarray(-8, -4).toString("ascii") === "IEND"
      );
    case "jpeg":
    case "jpg":
      return (
        bytes.length >= 16 &&
        bytes[0] === 255 &&
        bytes[1] === 216 &&
        bytes[2] === 255 &&
        bytes.at(-2) === 255 &&
        bytes.at(-1) === 217
      );
    case "webp":
      return (
        bytes.length >= 25 &&
        starts("RIFF") &&
        bytes.toString("ascii", 8, 12) === "WEBP" &&
        bytes.readUInt32LE(4) + 8 === bytes.length
      );
    case "mp3":
      return (
        bytes.length >= 128 &&
        (starts("ID3") ||
          (bytes[0] === 255 &&
            (bytes[1] & 0xe0) === 0xe0 &&
            (bytes[1] & 0x06) !== 0))
      );
    case "mp4":
      return (
        bytes.length >= 32 &&
        bytes.toString("ascii", 4, 8) === "ftyp" &&
        bytes.readUInt32BE(0) >= 16 &&
        bytes.readUInt32BE(0) < bytes.length
      );
    case "txt":
    case "csv":
      return textFile(bytes, extension);
    case "zip":
    case "xlsx":
    case "docx":
    case "pptx":
      return bytes.length >= 22 && validArchive(bytes, extension);
  }
}
export function identifyMedia(filename: string, bytes: Buffer) {
  if (
    bytes.length < 1 ||
    bytes.length > maxMediaBytes ||
    filename.length > 180 ||
    /[\/\\\u0000-\u001f]/.test(filename)
  )
    return null;
  const suffix = /\.([a-z0-9]{2,4})$/i.exec(filename)?.[1]?.toLowerCase();
  if (!suffix || !Object.hasOwn(formats, suffix)) return null;
  const extension = suffix as Extension;
  return signature(bytes, extension)
    ? { extension, mime: formats[extension] }
    : null;
}
