import { z } from "zod";
import { lessonContent, type LessonContent } from "@/domain/learning";
import { identifyMedia } from "@/lib/admin/media-validation";
import {
  assetFormats,
  courseMetadata,
  curriculumSchema,
  packageAssessments,
  packageManifest,
  sourceSchema,
} from "@/domain/studio/package";
import { readArchive, sha256 } from "./archive";

const decoder = new TextDecoder("utf-8", { fatal: true });
const lessonBudget = 300_000;
const read = (entries: Map<string, Buffer>, key: string) => {
  const file = entries.get(key);
  if (!file) throw new Error("Brak pliku " + key + ".");
  try {
    return JSON.parse(decoder.decode(file)) as unknown;
  } catch {
    throw new Error("Błędny JSON w " + key + ".");
  }
};
const codeRef = /^@([a-z0-9][a-z0-9-]{0,80})$/;
export function linkDocument(
  input: unknown,
  ids: Map<string, string>,
  hints: Map<string, { lesson: string; image: boolean }>,
  lesson: string,
) {
  const copy = structuredClone(input);
  const object =
    copy && typeof copy === "object" && !Array.isArray(copy)
      ? (copy as Record<string, unknown>)
      : {};
  const touched = new Set<string>();
  function rewrite(
    record: Record<string, unknown>,
    key: "material" | "source",
  ) {
    const value = record[key];
    if (typeof value !== "string") return;
    if (key === "source" && value.startsWith("/images/")) return;
    const code = codeRef.exec(value)?.[1];
    if (
      !code ||
      !ids.has(code) ||
      hints.get(code)?.lesson !== lesson ||
      (key === "source" && hints.get(code)?.image !== true)
    )
      throw new Error(
        "Nieprawidłowe odwołanie do materiału w lekcji " + lesson + ".",
      );
    record[key] = ids.get(code);
    touched.add(code);
  }
  if (Array.isArray(object.blocks))
    for (const item of object.blocks) {
      if (item && typeof item === "object" && !Array.isArray(item)) {
        if ("material" in item) rewrite(item, "material");
        if (["illustration", "screenshot"].includes(item.type))
          rewrite(item, "source");
        if (item.type === "gallery" && Array.isArray(item.images)) {
          for (const image of item.images)
            if (image && typeof image === "object" && !Array.isArray(image))
              rewrite(image, "source");
        }
      }
    }
  if (Buffer.byteLength(JSON.stringify(object)) > lessonBudget)
    throw new Error("Lekcja " + lesson + " przekracza limit dokumentu.");
  const result = lessonContent.safeParse(object);
  if (!result.success)
    throw new Error(
      "Nieprawidłowy schemat lekcji " +
        lesson +
        ": " +
        result.error.issues[0]?.path.join(".") +
        ".",
    );
  return { document: result.data, touched };
}

export function inspectPackage(bytes: Buffer) {
  const files = readArchive(bytes);
  const manifest = packageManifest.parse(read(files, "manifest.json"));
  if (
    new Set(manifest.files.map(({ path }) => path)).size !==
      manifest.files.length ||
    files.size !== manifest.files.length + 1
  )
    throw new Error("Manifest musi wymieniać każdy wpis dokładnie raz.");
  for (const entry of manifest.files) {
    const value = files.get(entry.path);
    if (
      !value ||
      value.length !== entry.bytes ||
      sha256(value) !== entry.sha256
    )
      throw new Error(
        "Niezgodna suma kontrolna lub rozmiar pliku " + entry.path + ".",
      );
  }
  const metadata = courseMetadata.parse(read(files, "course.json"));
  const curriculum = curriculumSchema.parse(read(files, "curriculum.json"));
  const sources = z
    .array(sourceSchema)
    .max(150)
    .parse(read(files, "sources.json"));
  const assessments = files.has("assessments/banks.json")
    ? packageAssessments.parse(read(files, "assessments/banks.json"))
    : { banks: [] };
  const reference = new Map<string, { lesson: string; image: boolean }>();
  const placeholders = new Map<string, string>();
  const lessons = curriculum.modules.flatMap(({ lessons }, m) =>
    lessons.map((row, i) => ({ ...row, module: m + 1, position: i + 1 })),
  );
  const lessonIds = new Set(lessons.map((lesson) => lesson.slug));
  const sourcesById = new Set(sources.map((source) => source.code));
  if (
    lessonIds.size !== lessons.length ||
    new Set(lessons.map((lesson) => lesson.content)).size !== lessons.length
  )
    throw new Error("Powtarzające się adresy lub treści lekcji w programie.");
  if (
    sourcesById.size !== sources.length ||
    sources.some((source) =>
      source.lessons.some((link) => !lessonIds.has(link)),
    )
  )
    throw new Error("Nieprawidłowe odwołania w źródłach.");
  const expect = new Set([
    "manifest.json",
    "course.json",
    "curriculum.json",
    "sources.json",
    "assessments/banks.json",
    "README.md",
    "quality-report.json",
  ]);
  const assets = curriculum.materials.map((asset, index) => {
    if (
      !/^(materials|images)\//.test(asset.path) ||
      expect.has(asset.path) ||
      reference.has(asset.code) ||
      !lessonIds.has(asset.lesson)
    )
      throw new Error(
        "Nieprawidłowy identyfikator lub powiązanie pliku " + asset.code + ".",
      );
    const file = files.get(asset.path);
    const format = file
      ? identifyMedia(asset.path.split("/").at(-1) ?? "", file)
      : null;
    if (!format || !assetFormats.includes(format.extension))
      throw new Error(
        "Typ dokumentu jest niedozwolony lub niezgodny z zawartością: " +
          asset.path +
          ".",
      );
    if (
      (asset.kind === "pdf" && format.extension !== "pdf") ||
      (asset.kind === "audio" && format.extension !== "mp3") ||
      (asset.kind === "video" && format.extension !== "mp4")
    )
      throw new Error("Typ i rola materiału są niespójne.");
    const image = format.mime.startsWith("image/");
    if (
      asset.path.startsWith("images/") &&
      (!image || !asset.license || !asset.author)
    )
      throw new Error("Ilustracja wymaga pliku rastrowego, autora i licencji.");
    if (asset.source && !sourcesById.has(asset.source))
      throw new Error("Materiał odwołuje się do nieznanego źródła.");
    expect.add(asset.path);
    reference.set(asset.code, { lesson: asset.lesson, image });
    placeholders.set(
      asset.code,
      "00000000-0000-4000-8000-" + String(index + 1).padStart(12, "0"),
    );
    return { ...asset, ...format, bytes: file!.length, sha256: sha256(file!) };
  });
  const warnings: string[] = [];
  const repeated = new Map<string, string>();
  const raw = new Map<string, unknown>();
  const documents = new Map<string, LessonContent>();
  for (const item of lessons) {
    if (
      !item.content.startsWith("lessons/") ||
      !item.content.endsWith(".json") ||
      expect.has(item.content)
    )
      throw new Error("Niedozwolony plik lekcji.");
    expect.add(item.content);
    const input = read(files, item.content);
    const { document } = linkDocument(
      input,
      placeholders,
      reference,
      item.slug,
    );
    raw.set(item.slug, input);
    documents.set(item.slug, document);
    if (
      !document.blocks.some((block) =>
        ["exercise", "task", "simulator"].includes(block.type),
      )
    )
      warnings.push("Sprawdź zakres praktyki: " + item.slug + ".");
    const fingerprint = sha256(Buffer.from(JSON.stringify(document.blocks)));
    if (repeated.has(fingerprint))
      warnings.push(
        "Identyczne bloki: " +
          repeated.get(fingerprint) +
          " i " +
          item.slug +
          ".",
      );
    repeated.set(fingerprint, item.slug);
  }
  if (Array.from(files.keys()).some((file) => !expect.has(file)))
    throw new Error("Nieznany plik poza dozwolonym schematem paczki.");
  const quizKeys = new Set<string>(),
    examKeys = new Set<string>(),
    prompts = new Map<string, string>();
  const canonical = (prompt: string) =>
    prompt
      .normalize("NFC")
      .toLocaleLowerCase("pl")
      .trim()
      .replace(/\s+/gu, " ")
      .replace(/[.!?]$/u, "");
  for (const bank of assessments.banks) {
    const use = new Set<string>();
    const questionKeys = new Set<string>();
    for (const entry of bank.questions) {
      const fingerprint = canonical(entry.prompt);
      if (
        entry.module > curriculum.modules.length ||
        use.has(fingerprint) ||
        questionKeys.has(entry.code)
      )
        throw new Error("Duplikat albo nieprawidłowy moduł pytania.");
      use.add(fingerprint);
      questionKeys.add(entry.code);
      if (prompts.has(fingerprint) && prompts.get(fingerprint) !== bank.title)
        warnings.push("Podobne pytanie w dwóch bankach: " + entry.code + ".");
      prompts.set(fingerprint, bank.title);
    }
    for (const exam of bank.exams) {
      if (
        examKeys.has(exam.slug) ||
        (exam.module && exam.module > curriculum.modules.length) ||
        (exam.lesson &&
          lessons.find((item) => item.slug === exam.lesson)?.module !==
            exam.module)
      )
        throw new Error("Niespójne powiązania egzaminu.");
      examKeys.add(exam.slug);
      const pool = bank.questions.filter(
        (q) =>
          (!exam.module || q.module === exam.module) &&
          exam.difficulties.includes(q.difficulty),
      );
      if (
        pool.length < exam.count ||
        Object.values(exam.minimums).reduce((sum, n) => sum + n, 0) >
          exam.count ||
        Object.entries(exam.minimums).some(
          ([module, minimum]) =>
            pool.filter((q) => q.module === Number(module)).length < minimum,
        )
      )
        throw new Error("Za mało pytań dla konfiguracji " + exam.slug + ".");
      if (
        exam.kind === "final" &&
        pool.some((q) => quizKeys.has(canonical(q.prompt)))
      )
        throw new Error("Pytanie egzaminacyjne powtarza się w quizie.");
      if (exam.kind !== "final")
        for (const q of pool) quizKeys.add(canonical(q.prompt));
    }
  }
  for (const bank of assessments.banks)
    for (const exam of bank.exams.filter((entry) => entry.kind === "final")) {
      if (
        bank.questions.some(
          (q) =>
            exam.difficulties.includes(q.difficulty) &&
            quizKeys.has(canonical(q.prompt)),
        )
      )
        throw new Error("Pytanie egzaminacyjne powtarza się w quizie.");
    }
  if (
    "certificate" in assessments &&
    assessments.certificate &&
    !metadata.certificate
  )
    throw new Error("Program certyfikacji nie zgadza się z ofertą kursu.");
  if (sources.length === 0)
    warnings.push("Uzupełnij źródła i prawa do materiałów.");
  if (!assessments.banks.length)
    warnings.push("Brak banków quizów i egzaminu.");
  const report = {
    courseId: manifest.courseId,
    slug: manifest.slug,
    version: manifest.version,
    sourceVersion: manifest.sourceVersion ?? null,
    packageId: manifest.packageId,
    digest: sha256(bytes),
    modules: curriculum.modules.length,
    lessons: lessons.length,
    files: assets.length,
    bytes: assets.reduce((sum, file) => sum + file.bytes, 0),
    questions: assessments.banks.reduce(
      (sum, bank) => sum + bank.questions.length,
      0,
    ),
    warnings: warnings.slice(0, 200),
  };
  return {
    manifest,
    metadata,
    curriculum,
    lessons,
    sources,
    assessments,
    assets,
    files,
    raw,
    documents,
    reference,
    report,
  };
}
export type InspectedPackage = ReturnType<typeof inspectPackage>;
