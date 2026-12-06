import { spawnSync } from "node:child_process";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statfsSync,
  writeFileSync,
} from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";
import { setTimeout } from "node:timers/promises";
import { createClient } from "@supabase/supabase-js";

const [selection, directory, option] = process.argv.slice(2);
if (
  !["all", "gateway", "hotpay", "finance"].includes(selection) ||
  !directory ||
  (option && option !== "--check-config")
)
  throw new Error(
    "Użycie: node scripts/lab/payment.mjs all|gateway|hotpay|finance PRYWATNY_KATALOG [--check-config]",
  );
const checkout = realpathSync(".");
const root = realpathSync(directory);
const inCheckout = relative(checkout, root);
if (!inCheckout || (!inCheckout.startsWith("..") && !isAbsolute(inCheckout)))
  throw new Error("Katalog laboratorium musi znajdować się poza repozytorium.");
if (process.platform !== "linux") throw new Error("Uruchom w Linux lub WSL2.");
if (!option && statfsSync(root).bavail * statfsSync(root).bsize < 6 * 1024 ** 3)
  throw new Error(
    "Za mało wolnego miejsca w katalogu laboratorium. Zapewnij 6 GiB zapasu na warstwy Dockera i wyniki.",
  );

process.umask(0o077);
const work = mkdtempSync(join(root, "platnosci-"));
const hostEnv = Object.fromEntries(
  Object.entries(process.env).filter(
    ([key]) =>
      !/^(?:KURSAVIO_|LAB_|PLAYWRIGHT_|SITE_|COMPOSE_|DOCKER_(?:HOST|CONTEXT|TLS|TLS_VERIFY|CERT_PATH)$)/.test(
        key,
      ),
  ),
);
const docker = ["--host=unix:///var/run/docker.sock"];
const plan = {
  gateway: {
    api: 54335,
    mail: 54336,
    app: 3130,
    database: "kursavio_8b_laboratory",
  },
  hotpay: {
    api: 54345,
    mail: 54346,
    app: 3135,
    database: "kursavio_8b1_hotpay_offline",
  },
};

function command(program, args, settings = {}) {
  const result = spawnSync(program, args, {
    env: hostEnv,
    stdio:
      settings.input === undefined ? "inherit" : ["pipe", "ignore", "inherit"],
    ...settings,
  });
  if (result.error || result.status !== 0)
    throw new Error(
      `Polecenie ${program} zakończyło się błędem (${result.status ?? "start"}).`,
    );
}
const key = () => randomBytes(32).toString("hex");
const jwt = (secret, role) => {
  const encode = (value) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const input =
    encode({ alg: "HS256", typ: "JWT" }) +
    "." +
    encode({
      role,
      iss: "supabase",
      exp: Math.floor(Date.now() / 1000) + 7 * 86400,
    });
  return (
    input + "." + createHmac("sha256", secret).update(input).digest("base64url")
  );
};
const writeEnv = (file, values) =>
  writeFileSync(
    file,
    Object.entries(values)
      .map(([name, value]) => `${name}=${value}\n`)
      .join(""),
    { mode: 0o600, flag: "wx" },
  );
async function waitReady(run) {
  let last;
  for (let attempt = 0; attempt < 30; attempt++) {
    try {
      return await run();
    } catch (error) {
      last = error;
      await setTimeout(1000);
    }
  }
  throw last;
}

async function laboratory(group, projects) {
  const { api, mail, app, database } = plan[group];
  const origin = (port) => `http://127.0.0.1:${port}`;
  const secret = key();
  const machine = key();
  const simulatorCallback = key();
  const providerMachine = key();
  const account = randomUUID();
  const anon = jwt(secret, "anon");
  const service = jwt(secret, "service_role");
  const instance = `kursavio-${group}-${randomBytes(4).toString("hex")}`;
  const stackFile = join(work, `${group}-docker.env`);
  writeEnv(stackFile, {
    LAB_DATABASE: database,
    LAB_DB_PASSWORD: key(),
    LAB_JWT_SECRET: secret,
    LAB_ANON_KEY: anon,
    LAB_SERVICE_KEY: service,
    LAB_API_PORT: api,
    LAB_MAIL_PORT: mail,
    LAB_APP_ORIGIN: origin(app),
  });
  const compose = (...args) =>
    command("docker", [
      ...docker,
      "compose",
      "-p",
      instance,
      "--env-file",
      stackFile,
      "-f",
      "scripts/lab/payment/compose.yaml",
      ...args,
    ]);
  compose("config", "--quiet");
  if (option) return;
  const sql = (input, db = database, user = "postgres", atomic = false) =>
    command(
      "docker",
      [
        ...docker,
        "exec",
        "-i",
        "kursavio-e2e-db",
        "psql",
        "-Xq",
        "-U",
        user,
        "-d",
        db,
        "-v",
        "ON_ERROR_STOP=1",
        ...(atomic ? ["--single-transaction"] : []),
      ],
      { input },
    );
  const offlineCredentials = {
    KURSAVIO_HOTPAY_OFFLINE_SERVICE_SECRET: key(),
    KURSAVIO_HOTPAY_OFFLINE_NOTIFICATION_PASSWORD: key(),
    KURSAVIO_HOTPAY_OFFLINE_API_KEY: key(),
  };
  const runProject = (project) => {
    const appOrigin = origin(project === "finance" ? 3141 : app);
    const localEnv = join(work, `${project}.env`);
    writeEnv(localEnv, {
      KURSAVIO_LAB_WORKDIR: work,
      KURSAVIO_DEPLOYMENT_ENV: "isolated-test",
      KURSAVIO_SALES_MODE: "simulator",
      KURSAVIO_CATALOG_MODE: "supabase",
      SITE_INDEXABLE: "false",
      KURSAVIO_SUPABASE_URL: origin(api),
      KURSAVIO_SUPABASE_PUBLISHABLE_KEY: anon,
      KURSAVIO_AUTH_ORIGIN: appOrigin,
      PLAYWRIGHT_BASE_URL: appOrigin,
      ...(process.env.PLAYWRIGHT_CHROMIUM
        ? { PLAYWRIGHT_CHROMIUM: process.env.PLAYWRIGHT_CHROMIUM }
        : {}),
      KURSAVIO_TEST_AUTH: "true",
      KURSAVIO_TEST_ADMIN: "true",
      KURSAVIO_TEST_COMMERCE: "true",
      KURSAVIO_TEST_LMS_DATABASE_CONTAINER: "kursavio-e2e-db",
      KURSAVIO_TEST_SERVICE_KEY: service,
      KURSAVIO_SALES_DOCUMENT_STORAGE_KEY: service,
      KURSAVIO_COMMERCE_MAILPIT_URL: origin(mail),
      KURSAVIO_TEST_MAILPIT_URL: origin(mail),
      KURSAVIO_COMMERCE_MACHINE_KEY: machine,
      KURSAVIO_COMMERCE_WEBHOOK_KEY: simulatorCallback,
      [`KURSAVIO_TEST_${project.toUpperCase()}`]: "true",
      ...(group === "gateway"
        ? {
            KURSAVIO_COMMERCE_TEST_PROVIDER: "local-gateway",
            KURSAVIO_GATEWAY_TEST_CONTROLS: "true",
            KURSAVIO_GATEWAY_LAB_DATABASE: join(gatewayDir, "gateway.sqlite"),
            KURSAVIO_COMMERCE_GATEWAY_ORIGIN: origin(3131),
            KURSAVIO_COMMERCE_GATEWAY_ACCOUNT: account,
            KURSAVIO_COMMERCE_GATEWAY_MACHINE_KEY: providerMachine,
            KURSAVIO_COMMERCE_GATEWAY_READ_KEY: key(),
            KURSAVIO_COMMERCE_GATEWAY_API_KEY: key(),
            KURSAVIO_COMMERCE_GATEWAY_WEBHOOK_KEY: key(),
          }
        : {
            KURSAVIO_COMMERCE_TEST_PROVIDER: "hotpay-offline",
            KURSAVIO_HOTPAY_OFFLINE_ORIGIN: origin(3136),
            KURSAVIO_HOTPAY_OFFLINE_ACCOUNT: account,
            KURSAVIO_HOTPAY_OFFLINE_MACHINE_KEY: providerMachine,
            ...offlineCredentials,
          }),
    });
    command(process.execPath, [
      `--env-file=${localEnv}`,
      "--import",
      "tsx",
      "scripts/lab/regression.mjs",
      project,
      join(work, "wyniki"),
      "--start-app",
    ]);
  };
  const gatewayDir =
    group === "gateway" ? mkdtempSync("/tmp/kursavio-gateway-") : null;
  let failed = false;
  try {
    compose("up", "-d", "--wait", "--wait-timeout", "120", "db");
    sql(
      `create database "${database}" with template postgres owner postgres;\n`,
      "template1",
      "supabase_admin",
    );
    compose("up", "-d", "--wait", "--wait-timeout", "120");
    const migrations = "supabase/migrations";
    for (const file of readdirSync(migrations).sort()) {
      if (file.endsWith(".sql"))
        sql(readFileSync(join(migrations, file)), database, "postgres", true);
    }
    const seed = spawnSync("npm", ["run", "--silent", "catalog:seed"], {
      env: hostEnv,
      encoding: "utf8",
    });
    if (seed.status !== 0 || !seed.stdout)
      throw new Error("Brak danych katalogu testowego.");
    sql(seed.stdout + "\nnotify pgrst, 'reload schema';\n");
    const anonymous = createClient(origin(api), anon, {
      auth: { persistSession: false },
    });
    const admin = createClient(origin(api), service, {
      auth: { persistSession: false },
    });
    const documents = await waitReady(async () => {
      const result = await anonymous.rpc("get_legal_documents");
      if (result.error || !result.data?.length)
        throw new Error("RPC lokalnego Supabase jest niedostępne.");
      return result.data;
    });
    const reviewer = await admin.auth.admin.createUser({
      email: `reviewer-${randomBytes(5).toString("hex")}@example.test`,
      password: "Aa9!" + key(),
      email_confirm: true,
      user_metadata: {
        first_name: "Kontrola lokalna",
        terms_version: documents.find((doc) => doc.kind === "terms")?.version,
        privacy_version: documents.find((doc) => doc.kind === "privacy")
          ?.version,
      },
    });
    const id = reviewer.data.user?.id;
    if (reviewer.error || !/^[0-9a-f-]{36}$/.test(id ?? ""))
      throw new Error("Nie utworzono syntetycznego recenzenta.");
    for (const number of [89001, 89002, 89003, 89004]) {
      const result = await admin.storage
        .from("kursavio-private-materials")
        .upload(
          `commerce-fixture/SN-${number}/cwiczenie.csv`,
          readFileSync("scripts/commerce/fixture.csv"),
          { contentType: "text/csv" },
        );
      if (result.error)
        throw new Error("Zapis pliku w testowym Storage nie powiódł się.");
    }
    sql(
      `\\set isolated_test 1\n\\set fixture_reviewer ${id}\n\\set machine_key ${machine}\n` +
        readFileSync("scripts/commerce/fixtures.sql", "utf8"),
    );
    const fixture = group === "gateway" ? "gateway-fixtures" : "hotpay-fixture";
    sql(
      `\\set isolated_database ${database}\n\\set account_id ${account}\n\\set gateway_machine_key ${providerMachine}\n` +
        readFileSync(`scripts/commerce/${fixture}.sql`, "utf8"),
    );
    for (const project of projects) {
      try {
        runProject(project);
      } catch (error) {
        console.error(`${project} · ${error.message}`);
        failed = true;
      }
    }
  } finally {
    compose("down", "--timeout", "10");
    console.log(`Zachowano wolumeny laboratorium ${instance}.`);
  }
  if (failed)
    throw new Error(`Co najmniej jeden zestaw ${group} wymaga sprawdzenia.`);
}

let status = 0;
const execution =
  selection === "all"
    ? [
        ["gateway", ["gateway"]],
        ["hotpay", ["hotpay", "finance"]],
      ]
    : [[selection === "gateway" ? "gateway" : "hotpay", [selection]]];
for (const [group, projects] of execution) {
  try {
    await laboratory(group, projects);
  } catch (error) {
    console.error(`${group} · ${error.message}`);
    status = 1;
  }
}
console.log(`Prywatny katalog wyników i konfiguracji · ${resolve(work)}`);
process.exitCode = status;
