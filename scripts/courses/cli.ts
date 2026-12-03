import { randomUUID } from "node:crypto";
import { lstat, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import JSZip from "jszip";
import { z } from "zod";
import {
  entryLimit,
  expandedLimit,
  safePackagePath,
  zipCountLimit,
} from "@/domain/studio/package";
import { supabaseConfig } from "@/lib/supabase/config";
import { sha256 } from "@/lib/studio/archive";
import { inspectPackage } from "@/lib/studio/inspect";
import type { Database } from "@/lib/supabase/database";
import { renderBook, type PressStyle } from "./book";
import { csv, makeDocument, makePresentation, makeWorkbook } from "./materials";

const asJson = (value: unknown) => JSON.stringify(value, null, 2) + "\n";
const load = async (path: string) =>
  JSON.parse(await readFile(path, "utf8")) as unknown;
const required = (value: string | undefined, label: string) => {
  if (!value) throw new Error("Podaj " + label + ".");
  return value;
};
const base = z
  .object({
    courseId: z.string(),
    slug: z.string(),
    version: z.string(),
    sourceVersion: z.string().optional(),
    packageId: z.uuid(),
    preparedAt: z.iso.datetime(),
    provenance: z.string(),
  })
  .strict();

async function entries(
  dir: string,
  relative = "",
  found = new Map<string, Buffer>(),
  budget = { size: 0 },
) {
  for (const entry of (
    await readdir(join(dir, relative), { withFileTypes: true })
  ).sort((a, b) => a.name.localeCompare(b.name, "en"))) {
    const path = relative ? relative + "/" + entry.name : entry.name;
    if (path === "package.json") continue;
    if (!safePackagePath(path) || path === "manifest.json")
      throw new Error("Niedozwolony plik: " + path);
    if (entry.isDirectory()) {
      await entries(dir, path, found, budget);
      continue;
    }
    const absolute = join(dir, path);
    if (!entry.isFile() || entry.isSymbolicLink())
      throw new Error("Użyj zwykłych plików: " + path);
    const info = await lstat(absolute);
    budget.size += info.size;
    if (
      info.size < 1 ||
      info.size > entryLimit ||
      budget.size > expandedLimit ||
      found.size >= zipCountLimit - 1
    )
      throw new Error("Przekroczono limity paczki: " + path);
    found.set(path, await readFile(absolute));
  }
  return found;
}

async function pack(dir: string) {
  const metadata = base.parse(await load(join(dir, "package.json")));
  const files = await entries(dir);
  const manifest = {
    ...metadata,
    format: "kursavio.course/1",
    requires: ["lms-blocks-v1", "assessments-v1", "private-storage"],
    files: Array.from(files, ([path, bytes]) => ({
      path,
      bytes: bytes.length,
      sha256: sha256(bytes),
    })),
  };
  const zip = new JSZip();
  zip.file("manifest.json", asJson(manifest), { createFolders: false });
  for (const [path, data] of files)
    zip.file(path, data, { createFolders: false });
  const bytes = await zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
    streamFiles: false,
    platform: "DOS",
  });
  return { bytes, pack: inspectPackage(bytes) };
}

async function template(
  dir: string,
  courseId: string,
  slug: string,
  category: string,
  version: string,
) {
  await mkdir(dir, { mode: 0o700 });
  await mkdir(join(dir, "lessons"));
  const file = async (path: string, data: unknown) =>
    writeFile(join(dir, path), asJson(data), { mode: 0o600, flag: "wx" });
  await file("package.json", {
    courseId,
    slug,
    version,
    packageId: randomUUID(),
    preparedAt: new Date().toISOString(),
    provenance: "Kursavio · szablon autorski",
  });
  await file("course.json", {
    title: "Tytuł kursu",
    category,
    subject: "Temat",
    level: "podstawowy",
    summary: "Wpisz rezultat, który uczestnik osiągnie.",
    description: "Uzupełnij opis kursu, wersję oprogramowania i zakres.",
    goals: ["Nazwij umiejętność, którą można samodzielnie sprawdzić."],
    audience: ["Określ odbiorcę."],
    prerequisites: [],
    tags: [],
    formats: ["tekst"],
    minutes: 20,
    certificate: false,
    expertReview: false,
    cover: { art: 0, variant: 0 },
    seo: { title: "Tytuł kursu", description: "Opisz rezultat kursu." },
  });
  await file("curriculum.json", {
    modules: [
      {
        title: "Moduł 1",
        lessons: [
          {
            slug: "pierwsza-lekcja",
            title: "Pierwsza lekcja",
            content: "lessons/pierwsza-lekcja.json",
            minutes: 20,
            required: true,
            format: "reading",
          },
        ],
      },
    ],
    materials: [],
  });
  await file("sources.json", []);
  await file("lessons/pierwsza-lekcja.json", {
    version: 1,
    lead: "Opisz zastosowanie techniki.",
    goals: ["Ustal sprawdzalny cel lekcji."],
    blocks: [{ type: "paragraph", text: "Opisz kontekst i jeden przykład." }],
    summary: ["Sprawdź rezultat z przykładem."],
    check: [],
  });
}

async function book(
  input: Awaited<ReturnType<typeof pack>>["pack"],
  output: string,
  style: PressStyle,
) {
  const files = new Map<string, string>();
  for (const [i, asset] of input.assets.entries())
    if (asset.mime.startsWith("image/")) {
      const id = "00000000-0000-4000-8000-" + String(i + 1).padStart(12, "0");
      files.set(
        id,
        "data:" +
          asset.mime +
          ";base64," +
          input.files.get(asset.path)!.toString("base64"),
      );
    }
  const modules = input.curriculum.modules.map((m) => ({
    title: m.title,
    lessons: m.lessons.map((l) => ({
      title: l.title,
      slug: l.slug,
      body: input.documents.get(l.slug)!,
      images: [],
      resources: input.assets
        .filter(
          (asset) =>
            asset.lesson === l.slug &&
            asset.kind === "exercise" &&
            asset.description,
        )
        .slice(0, 12)
        .map((asset) => ({
          title: asset.title,
          description: asset.description!,
        })),
    })),
  }));
  const pdf = await renderBook(
    {
      id: input.manifest.courseId,
      version: input.manifest.version,
      revision: 0,
      title: input.metadata.title,
      fields: input.metadata,
      modules,
      sources: input.sources,
    },
    style,
    true,
    files,
  );
  await writeFile(output, pdf.bytes, { mode: 0o600, flag: "wx" });
  return { pages: pdf.pages, bytes: pdf.bytes.length };
}

const cell = z.union([
  z.string().max(2500),
  z.number().finite(),
  z
    .object({
      formula: z.string().max(500),
      value: z.number().finite().optional(),
    })
    .strict(),
]);
const rows = z.array(z.array(cell).max(64)).max(5000);
const buildSpec = z
  .object({
    workbooks: z
      .array(
        z.object({
          name: z.string(),
          sheets: z.array(z.object({ title: z.string(), rows })).max(30),
        }),
      )
      .max(25)
      .default([]),
    csv: z
      .array(z.object({ name: z.string(), rows }))
      .max(20)
      .default([]),
    documents: z
      .array(
        z.object({
          name: z.string(),
          title: z.string(),
          sections: z.array(
            z.object({
              title: z.string(),
              paragraphs: z.array(z.string()),
              table: z.array(z.array(z.string())).optional(),
            }),
          ),
        }),
      )
      .max(20)
      .default([]),
    slides: z
      .array(
        z.object({
          name: z.string(),
          title: z.string(),
          slides: z.array(
            z.object({ title: z.string(), lines: z.array(z.string()) }),
          ),
        }),
      )
      .max(20)
      .default([]),
  })
  .strict();
async function generate(file: string, dir: string) {
  const config = buildSpec.parse(await load(file));
  const outputs: string[] = [];
  async function save(name: string, ext: string, data: Buffer) {
    const path = name + "." + ext;
    if (!/^[a-z0-9][a-z0-9-]{0,80}$/.test(name))
      throw new Error("Niedozwolona nazwa materiału.");
    await writeFile(join(dir, path), data, { mode: 0o600, flag: "wx" });
    outputs.push(path);
  }
  await mkdir(dir, { recursive: true, mode: 0o700 });
  for (const entry of config.workbooks)
    await save(entry.name, "xlsx", await makeWorkbook(entry.sheets));
  for (const entry of config.csv)
    await save(entry.name, "csv", csv(entry.rows));
  for (const entry of config.documents)
    await save(
      entry.name,
      "docx",
      await makeDocument(entry.title, entry.sections),
    );
  for (const entry of config.slides)
    await save(
      entry.name,
      "pptx",
      await makePresentation(entry.title, entry.slides),
    );
  return outputs;
}

async function importDraft(path: string) {
  const endpoint = supabaseConfig();
  const token = required(
    process.env.KURSAVIO_STUDIO_ACCESS_TOKEN,
    "KURSAVIO_STUDIO_ACCESS_TOKEN z bieżącej sesji redaktora",
  );
  if (!endpoint) throw new Error("Brak konfiguracji Supabase.");
  const bytes = await readFile(path),
    checked = inspectPackage(bytes);
  const client = createClient<Database>(endpoint.url, endpoint.key, {
    global: { headers: { Authorization: "Bearer " + token } },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  const allocated = await client.rpc("studio_jobs_write", {
    operation: "allocate",
    payload: { size: bytes.length, report: checked.report },
  });
  if (allocated.error)
    throw new Error("Paczka nie mogła zostać zarezerwowana.");
  const job = z
    .object({ key: z.string(), id: z.uuid(), state: z.string() })
    .parse(allocated.data);
  if (job.state === "receiving") {
    const store = client.storage.from("kursavio-studio-inbox");
    const result = await store.upload(job.key, bytes, {
      contentType: "application/zip",
      upsert: false,
      cacheControl: "0",
    });
    if (result.error) {
      const existing = await store.download(job.key);
      if (
        !existing.data ||
        sha256(Buffer.from(await existing.data.arrayBuffer())) !==
          checked.report.digest
      )
        throw new Error("Prywatny magazyn odrzucił paczkę.");
    }
    const dry = await client.rpc("studio_jobs_write", {
      operation: "dry_run",
      payload: { job: job.id },
    });
    if (dry.error)
      throw new Error(
        "Nie udało się potwierdzić raportu. Ponów tę samą paczkę.",
      );
  }
  return { job: job.id, report: "/administracja/studio/import/" + job.id };
}

async function run() {
  const [action, input, output, ...rest] = process.argv.slice(2);
  const source = required(input, "plik albo katalog wejściowy");
  switch (action) {
    case "template":
      await template(
        source,
        required(output, "identyfikator z katalogu"),
        required(rest[0], "slug"),
        required(rest[1], "kategorię"),
        rest[2] ?? "0.1.0",
      );
      return;
    case "pack": {
      const result = await pack(resolve(source));
      const target = required(output, "docelowy plik ZIP");
      await mkdir(dirname(target), { recursive: true, mode: 0o700 });
      await writeFile(target, result.bytes, { mode: 0o600, flag: "wx" });
      return result.pack.report;
    }
    case "pdf": {
      const printed = (await lstat(source)).isDirectory()
        ? (await pack(source)).pack
        : inspectPackage(await readFile(source));
      return book(
        printed,
        required(output, "docelowy plik PDF"),
        z.enum(["violet", "emerald", "navy"]).parse(rest[0] ?? "violet"),
      );
    }
    case "validate":
    case "inspect":
    case "dry-run":
    case "report":
      return (await lstat(source)).isDirectory()
        ? (await pack(source)).pack.report
        : inspectPackage(await readFile(source)).report;
    case "build":
      return generate(source, required(output, "katalog materiałów"));
    case "import":
      return importDraft(source);
    default:
      throw new Error("Nieznane polecenie produkcyjne.");
  }
}
run()
  .then((result) => {
    if (result) process.stdout.write(asJson(result));
  })
  .catch((error: unknown) => {
    process.stderr.write(
      (error instanceof Error ? error.message : "Operacja nie powiodła się.") +
        "\n",
    );
    process.exitCode = 1;
  });
