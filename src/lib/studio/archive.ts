import { createHash } from "node:crypto";
import { crc32, inflateRawSync } from "node:zlib";
import {
  entryLimit,
  expandedLimit,
  safePackagePath,
  zipCountLimit,
  zipLimit,
} from "@/domain/studio/package";

type Entry = {
  name: string;
  offset: number;
  compressed: number;
  size: number;
  method: number;
  start: number;
  checksum: number;
  end: number;
};
export function sha256(bytes: Uint8Array) {
  return createHash("sha256").update(bytes).digest("hex");
}
function stop(message: string): never {
  throw new Error(message);
}
const decode = new TextDecoder("utf-8", { fatal: true });

export function readArchive(
  bytes: Buffer,
  {
    verifyCrc = false,
    maxExpandedBytes = expandedLimit,
    nested = false,
  }: { verifyCrc?: boolean; maxExpandedBytes?: number; nested?: boolean } = {},
): Map<string, Buffer> {
  if (bytes.length < 22 || bytes.length > zipLimit)
    stop("Paczka ZIP musi mieścić się w limicie 40 MiB.");
  const finish = bytes.length - 22;
  if (
    bytes.readUInt32LE(finish) !== 0x06054b50 ||
    bytes.readUInt16LE(finish + 20) !== 0 ||
    bytes.readUInt32LE(finish + 4) !== 0
  )
    stop("Nieprawidłowy katalog ZIP lub komentarz archiwum.");
  const count = bytes.readUInt16LE(finish + 10),
    central = bytes.readUInt32LE(finish + 16),
    length = bytes.readUInt32LE(finish + 12);
  if (
    count < 1 ||
    count > zipCountLimit ||
    count !== bytes.readUInt16LE(finish + 8) ||
    central + length !== finish
  )
    stop("Nieprawidłowy zakres lub liczba wpisów ZIP.");
  const entries: Entry[] = [];
  const names = new Set<string>();
  let total = 0,
    pointer = central;
  for (let i = 0; i < count; i++) {
    if (pointer + 46 > finish || bytes.readUInt32LE(pointer) !== 0x02014b50)
      stop("Uszkodzony nagłówek wpisu ZIP.");
    const flags = bytes.readUInt16LE(pointer + 8),
      method = bytes.readUInt16LE(pointer + 10);
    const checksum = bytes.readUInt32LE(pointer + 16),
      compressed = bytes.readUInt32LE(pointer + 20),
      size = bytes.readUInt32LE(pointer + 24);
    const nameSize = bytes.readUInt16LE(pointer + 28),
      extra = bytes.readUInt16LE(pointer + 30),
      comment = bytes.readUInt16LE(pointer + 32);
    const mode = bytes.readUInt32LE(pointer + 38) >>> 16,
      offset = bytes.readUInt32LE(pointer + 42),
      nameEnd = pointer + 46 + nameSize;
    if (
      nameEnd + extra + comment > finish ||
      offset + 30 > central ||
      bytes.readUInt32LE(offset) !== 0x04034b50
    )
      stop("Wpis poza granicami archiwum.");
    if (
      (flags & ~0x0800) !== 0 ||
      ![0, 8].includes(method) ||
      (mode & 0xf000) === 0xa000
    )
      stop("Niedozwolony sposób kompresji, katalog lub dowiązanie.");
    const raw = bytes.subarray(pointer + 46, nameEnd);
    const name = decode.decode(raw);
    const directory = nested && name.endsWith("/");
    const entryName = directory ? name.slice(0, -1) : name;
    const folded = entryName.toLowerCase();
    const type = mode & 0xf000;
    const path = nested
      ? entryName === "[Content_Types].xml" ||
        safePackagePath(
          "part/" +
            entryName.replace(
              /(^|\/)_rels\/\.rels$/,
              "$1_rels/relationships.rels",
            ),
        )
      : safePackagePath(name);
    if (
      !path ||
      names.has(folded) ||
      (type !== 0 && type !== (directory ? 0x4000 : 0x8000))
    )
      stop("Paczka zawiera niebezpieczną lub powtarzającą się ścieżkę.");
    if (
      (directory
        ? size !== 0 || compressed !== 0 || method !== 0 || checksum !== 0
        : !size) ||
      size > entryLimit ||
      compressed > zipLimit ||
      size > Math.max(1024 * 1024, compressed * 225)
    )
      stop("Plik przekracza limit rozmiaru lub kompresji.");
    const localName = bytes.readUInt16LE(offset + 26),
      localExtra = bytes.readUInt16LE(offset + 28);
    const start = offset + 30 + localName + localExtra,
      end = start + compressed;
    if (
      nameSize !== localName ||
      !raw.equals(bytes.subarray(offset + 30, offset + 30 + localName)) ||
      end > central ||
      bytes.readUInt16LE(offset + 6) !== flags ||
      bytes.readUInt16LE(offset + 8) !== method ||
      (verifyCrc &&
        (bytes.readUInt32LE(offset + 14) !== checksum ||
          extra ||
          localExtra ||
          comment ||
          (!directory && (bytes.readUInt32LE(pointer + 38) & 0x10) !== 0) ||
          bytes.readUInt16LE(pointer + 34) !== 0)) ||
      bytes.readUInt32LE(offset + 18) !== compressed ||
      bytes.readUInt32LE(offset + 22) !== size
    )
      stop("Niespójny nagłówek lokalny ZIP.");
    total += size;
    if (total > maxExpandedBytes)
      stop("Rozpakowane dane przekraczają limit paczki.");
    names.add(folded);
    entries.push({
      name,
      offset,
      compressed,
      size,
      method,
      start,
      end,
      checksum,
    });
    pointer = nameEnd + extra + comment;
  }
  if (pointer !== finish) stop("Nieprawidłowy koniec katalogu ZIP.");
  const byOffset = [...entries].sort((a, b) => a.offset - b.offset);
  for (let i = 0; i < byOffset.length; i++)
    if (byOffset[i].offset !== (i === 0 ? 0 : byOffset[i - 1].end))
      stop(
        "Wpisy archiwum nachodzą na siebie lub zawierają dane poza manifestem.",
      );
  if (byOffset.at(-1)?.end !== central) stop("Dodatkowe dane w archiwum ZIP.");
  return new Map(
    entries
      .filter(({ name }) => !name.endsWith("/"))
      .map(({ name, start, end, method, size, compressed, checksum }) => {
        if (method === 0 && compressed !== size)
          stop("Rozmiar danych ZIP jest niespójny.");
        const data =
          method === 0
            ? bytes.subarray(start, end)
            : inflateRawSync(bytes.subarray(start, end), {
                maxOutputLength: size,
              });
        if (data.length !== size)
          stop("Długość rozpakowanego wpisu jest niezgodna.");
        if (verifyCrc && crc32(data) !== checksum)
          stop("Niezgodna suma pliku w ZIP.");
        return [name, data];
      }),
  );
}
