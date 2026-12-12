import { createHmac } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { PDFDocument } from "pdf-lib";
import type { Database } from "@/lib/supabase/database";
import { supabaseConfig } from "@/lib/supabase/config";
import { sha256 } from "@/lib/studio/archive";
import { inspectPackage, linkDocument } from "@/lib/studio/inspect";
import { bookSource, renderBook, type PressStyle } from "./book";
import { studioMachineSession } from "./worker-session";

type Data = Record<string, unknown>;
const obj = (value: unknown): Data =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Data)
    : {};
const string = (value: unknown) => (typeof value === "string" ? value : "");
function setting(name: string) {
  const value = process.env[name];
  if (!value) throw new Error("Brak ustawienia " + name + ".");
  return value;
}
const secret = setting("KURSAVIO_ADMIN_MEDIA_ATTESTATION");
if (!/^[a-f0-9]{64}$/.test(secret))
  throw new Error("Błędna konfiguracja atestacji plików.");
const endpoint = supabaseConfig();
if (!endpoint) throw new Error("Brak konfiguracji Supabase.");
const sessionFile = process.env.KURSAVIO_STUDIO_SESSION_FILE;
const getMachineToken = sessionFile
  ? studioMachineSession(
      endpoint,
      sessionFile,
      setting("KURSAVIO_STUDIO_WORKER_USER_ID"),
    )
  : undefined;
const db = createClient<Database>(endpoint.url, endpoint.key, {
  ...(getMachineToken && { accessToken: getMachineToken }),
  auth: {
    persistSession: false,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});
const store = db.storage.from("kursavio-private-materials");
const inbox = db.storage.from("kursavio-studio-inbox");
let running = true;
process.on("SIGTERM", () => {
  running = false;
});
process.on("SIGINT", () => {
  running = false;
});
const once = process.argv.includes("--once");
const max = Number(process.env.KURSAVIO_STUDIO_MAX_JOBS ?? 0);

class JobProblem extends Error {}
async function rpc(operation: string, payload: Data = {}) {
  const result = await db.rpc("studio_worker", { operation, payload });
  if (result.error) throw new JobProblem(result.error.message);
  return obj(result.data);
}
async function download(bucket: typeof store, key: string, size?: number) {
  const response = await bucket.download(key);
  if (response.error)
    throw new JobProblem("Nie udało się odczytać prywatnego obiektu.");
  if (size !== undefined && response.data.size !== size)
    throw new JobProblem("Rozmiar zapisanego obiektu jest niezgodny.");
  return Buffer.from(await response.data.arrayBuffer());
}
async function upload(
  scope: Data,
  code: string,
  extension: string,
  bytes: Buffer,
) {
  const digest = sha256(bytes);
  const a = await rpc("reserve", {
    ...scope,
    code,
    extension,
    digest,
    bytes: bytes.length,
  });
  const key = string(a.key),
    mime = string(a.mime);
  if (a.verified !== true) {
    const result = await store.upload(key, bytes, {
      contentType: mime,
      upsert: false,
      cacheControl: "0",
    });
    if (
      result.error &&
      sha256(await download(store, key, bytes.length)) !== digest
    )
      throw new JobProblem("Prywatny magazyn zawiera obiekt o innej sumie.");
  }
  const proof = createHmac("sha256", Buffer.from(secret, "hex"))
    .update([a.job, a.id, key, a.bytes, mime, digest].join("|"))
    .digest("hex");
  await rpc("verify", { ...scope, code, proof });
  return string(a.id);
}
async function runImport(job: Data, scope: Data) {
  const archive = await download(
    inbox,
    string(job.key),
    Number(job.archive_bytes),
  );
  if (sha256(archive) !== job.digest)
    throw new JobProblem("Archiwum różni się od zatwierdzonego raportu.");
  let pack: ReturnType<typeof inspectPackage>;
  try {
    pack = inspectPackage(archive);
  } catch {
    throw new JobProblem("Paczka nie przeszła ponownej walidacji.");
  }
  const ids = new Map<string, string>();
  for (const entry of pack.assets) {
    if (!running) throw new JobProblem("Zadanie przerwano. Można je ponowić.");
    const data = pack.files.get(entry.path);
    if (!data) throw new JobProblem("Brakuje zadeklarowanego materiału.");
    ids.set(entry.code, await upload(scope, entry.code, entry.extension, data));
  }
  const plan = {
    manifest: pack.manifest,
    metadata: pack.metadata,
    digest: pack.report.digest,
    modules: pack.curriculum.modules.map((m) => m.title),
    lessons: pack.lessons.map((row) => ({
      ...row,
      body: linkDocument(pack.raw.get(row.slug), ids, pack.reference, row.slug)
        .document,
    })),
    sources: pack.sources,
    assets: pack.assets,
    assessments: pack.assessments,
  };
  await rpc("done", { ...scope, plan });
}
async function runBook(job: Data, scope: Data) {
  const data = bookSource.parse(job.snapshot);
  const resources = new Map<string, string>();
  let total = 0;
  for (const item of data.modules
    .flatMap((m) => m.lessons)
    .flatMap((l) => l.images)) {
    if (
      resources.has(item.id) ||
      item.bytes > 512000 ||
      total + item.bytes > 16 * 1024 * 1024
    )
      continue;
    if (!["image/png", "image/jpeg", "image/webp"].includes(item.mime))
      continue;
    const source = await download(store, item.key, item.bytes);
    resources.set(
      item.id,
      "data:" + item.mime + ";base64," + source.toString("base64"),
    );
    total += source.length;
  }
  const state = await rpc("book_asset", scope);
  const prior = string(state.key);
  let before: Buffer | null = null;
  if (prior) {
    const file = await store.download(prior);
    if (file.data) before = Buffer.from(await file.data.arrayBuffer());
  }
  const theme: string = string(job.template);
  if (!["violet", "emerald", "navy"].includes(theme))
    throw new JobProblem("Nieznany szablon podręcznika.");
  const output = before
    ? { bytes: before, pages: (await PDFDocument.load(before)).getPageCount() }
    : await renderBook(
        data,
        theme as PressStyle,
        obj(job.report).includeSolutions !== false,
        resources,
      );
  await upload(scope, "handbook", "pdf", output.bytes);
  await rpc("done", { ...scope, pages: output.pages });
}
const labels: Record<string, string> = {
  studio_stale_package:
    "Docelowa wersja lub pliki zmieniły się po walidacji. Przygotuj nowy raport próbny.",
  studio_missing_asset: "Plik jest niedostępny albo nie ma potwierdzonej sumy.",
  studio_missing_archive: "Nie znaleziono zatwierdzonego archiwum.",
  admin_create_version:
    "To wydanie stało się opublikowane. Utwórz wersję roboczą.",
  admin_invalid_data: "Dane wejściowe nie spełniają warunków zapisu.",
  studio_job_lease: "Zadanie zostało przejęte po wygaśnięciu dzierżawy.",
};
async function clearExpiredFiles() {
  try {
    const garbage = await rpc("cleanup");
    for (const [key, bucket] of [
      ["archives", inbox],
      ["assets", store],
    ] as const) {
      const paths = garbage[key];
      if (
        Array.isArray(paths) &&
        paths.every((path) => typeof path === "string") &&
        paths.length
      )
        await bucket.remove(paths);
    }
  } catch {
    console.warn("Nie udało się sprawdzić materiałów po terminie retencji.");
  }
}
async function work() {
  if (getMachineToken) {
    await getMachineToken();
  } else {
    if (
      !["127.0.0.1", "localhost", "[::1]"].includes(
        new URL(endpoint!.url).hostname,
      )
    )
      throw new Error(
        "Logowanie hasłem jest dostępne wyłącznie w lokalnym laboratorium.",
      );
    const session = await db.auth.signInWithPassword({
      email: setting("KURSAVIO_STUDIO_WORKER_EMAIL"),
      password: setting("KURSAVIO_STUDIO_WORKER_PASSWORD"),
    });
    if (session.error)
      throw new Error("Uwierzytelnienie workera nie powiodło się.");
  }
  let count = 0;
  let nextCleanup = 0;
  try {
    while (running) {
      const job = await rpc("claim");
      if (!once && Date.now() >= nextCleanup) {
        nextCleanup = Date.now() + 10 * 60_000;
        await clearExpiredFiles();
      }
      if (!job.id) {
        if (once) break;
        await new Promise((resolve) => setTimeout(resolve, 3000));
        continue;
      }
      const scope = { job: job.id, lease: job.lease };
      const heart = setInterval(() => {
        void rpc("heartbeat", scope).catch(() => undefined);
      }, 30_000);
      try {
        if (job.kind === "import") await runImport(job, scope);
        else if (job.kind === "handbook") await runBook(job, scope);
        else throw new JobProblem("Nierozpoznany rodzaj pracy.");
        console.log("Zakończono zadanie " + job.id + ".");
      } catch (error) {
        const known =
          error instanceof JobProblem
            ? (labels[error.message] ??
              (error.message.startsWith("Nie udało") ||
              error.message.startsWith("Zadanie przerwano") ||
              error.message.startsWith("Archiwum")
                ? error.message
                : undefined))
            : undefined;
        await rpc("fail", {
          ...scope,
          error:
            known ??
            "Nie ukończono przetwarzania. Sprawdź dostępność plików, konfigurację i wersję kursu.",
        }).catch(() => undefined);
        console.log("Zadanie " + job.id + " wymaga ponowienia.");
        if (once) process.exitCode = 1;
      } finally {
        clearInterval(heart);
      }
      count += 1;
      if (once || (max > 0 && count >= max)) break;
    }
  } finally {
    if (!getMachineToken) await db.auth.signOut({ scope: "local" });
  }
}
work().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "";
  console.error(
    message === "admin_forbidden"
      ? "Konto nie jest aktywnym workerem."
      : "Worker nie wystartował lub utracił dostęp do kolejki.",
  );
  process.exitCode = 1;
});
