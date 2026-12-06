import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";

const env = process.env;
const output = resolve(process.argv[2] ?? "");
const container = env.KURSAVIO_TEST_LMS_DATABASE_CONTAINER;
const key = env.KURSAVIO_TEST_SERVICE_KEY;
if (
  !output.startsWith("/workspace/scratch/") ||
  !realpathSync(dirname(output)).startsWith("/workspace/scratch/") ||
  existsSync(output) ||
  env.KURSAVIO_SUPABASE_URL !== "http://127.0.0.1:54321" ||
  !/^http:\/\/127\.0\.0\.1:\d+$/.test(env.KURSAVIO_AUTH_ORIGIN ?? "") ||
  env.KURSAVIO_DEPLOYMENT_ENV !== "isolated-test" ||
  env.KURSAVIO_TEST_AUTH !== "true" ||
  container !== "supabase_db_kursavio-local" ||
  !key
) {
  throw new Error(
    "Wymagany jest odseparowany lokalny Supabase i plik roboczy poza repozytorium.",
  );
}

const db = createClient(env.KURSAVIO_SUPABASE_URL, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const { data: documents, error } = await db.rpc("get_legal_documents");
if (error || !documents?.length)
  throw new Error("Wymagane są dokumenty testowe.");
async function createUser(kind) {
  const email = `qa-${kind}-${randomBytes(8).toString("hex")}@example.test`;
  const password = `Qa!${randomBytes(25).toString("hex")}`;
  const { data, error } = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      first_name: "Konto testowe",
      terms_version: documents.find((doc) => doc.kind === "terms")?.version,
      privacy_version: documents.find((doc) => doc.kind === "privacy")?.version,
    },
  });
  const id = data?.user?.id;
  if (error || !/^[a-f0-9-]{36}$/.test(id ?? ""))
    throw new Error("Auth odmówił utworzenia lokalnego konta.");
  return { id, email, password };
}

const attestation =
  env.KURSAVIO_ADMIN_MEDIA_ATTESTATION ?? randomBytes(32).toString("hex");
if (!/^[0-9a-f]{64}$/.test(attestation))
  throw new Error("Nieprawidłowa atestacja testowa.");
const owner = await createUser("owner");
const worker = await createUser("worker");
const { error: uploadError } = await db.storage
  .from("kursavio-private-materials")
  .upload("qa/paid-sample.txt", "QA wyłącznie\n", {
    contentType: "text/plain",
    upsert: true,
  });
if (uploadError) throw new Error("Prywatny Storage odmówił zapisu próbki.");
try {
  execFileSync(
    "docker",
    [
      "exec",
      "-i",
      container,
      "psql",
      "-X",
      "-U",
      "postgres",
      "-v",
      "ON_ERROR_STOP=1",
    ],
    {
      input: `
    begin;
    insert into app_private.media_attestation(singleton,hmac_key)
    values(true,'${attestation}') on conflict(singleton) do nothing;
    do $$ begin
      if not exists(select 1 from app_private.media_attestation
                    where singleton and hmac_key='${attestation}') then
        raise exception 'Fixture requires the existing attestation key';
      end if;
    end $$;
    update public.user_roles set role='superadmin' where user_id='${owner.id}';
    insert into app_private.studio_workers(user_id,enabled) values('${worker.id}',true);
    commit;
  `,
      stdio: ["pipe", "ignore", "pipe"],
    },
  );
} catch {
  throw new Error(
    "PostgreSQL odrzucił rejestrację lokalnego workera lub atestacji.",
  );
}
const data = {
  KURSAVIO_TEST_LMS: "true",
  KURSAVIO_TEST_ASSESSMENTS: "true",
  KURSAVIO_TEST_STORAGE: "true",
  KURSAVIO_TEST_OWNER_EMAIL: owner.email,
  KURSAVIO_TEST_OWNER_PASSWORD: owner.password,
  KURSAVIO_STUDIO_WORKER_EMAIL: worker.email,
  KURSAVIO_STUDIO_WORKER_PASSWORD: worker.password,
  KURSAVIO_ADMIN_MEDIA_ATTESTATION: attestation,
  KURSAVIO_CERTIFICATE_STORAGE_KEY: key,
  KURSAVIO_SALES_DOCUMENT_STORAGE_KEY: key,
};
writeFileSync(
  output,
  Object.entries(data)
    .map(([name, value]) => `${name}=${value}\n`)
    .join(""),
  { mode: 0o600, flag: "wx" },
);
console.log(
  "Utworzono lokalnego operatora, workera i prywatną próbkę Storage.",
);
