import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, realpathSync } from "node:fs";
import { once } from "node:events";
import { createConnection } from "node:net";
import { isAbsolute, join, relative, resolve } from "node:path";
import { setTimeout } from "node:timers/promises";
import {
  commerceConfig,
  gatewayConfig,
  hotPayOfflineConfig,
} from "../../src/lib/commerce/config.ts";

const env = process.env;
const [lane, destination, ...options] = process.argv.slice(2);
const checking = options.includes("--check");
const starting = options.includes("--start-app");
const groups = {
  base: {
    port: 54321,
    container: "supabase_db_kursavio-local",
    database: "postgres",
    projects: ["commerce", "supabase", "offers", "marketing", "analytics"],
    flags: [
      "AUTH",
      "ADMIN",
      "COMMERCE",
      "OFFERS",
      "MARKETING",
      "LMS",
      "ASSESSMENTS",
      "STORAGE",
    ],
  },
  gateway: {
    port: 54335,
    container: "kursavio-e2e-db",
    database: "kursavio_8b_laboratory",
    projects: ["gateway"],
    flags: ["GATEWAY"],
  },
  hotpay: {
    port: 54345,
    appPort: 3135,
    container: "kursavio-e2e-db",
    database: "kursavio_8b1_hotpay_offline",
    projects: ["hotpay"],
    flags: ["HOTPAY"],
  },
  finance: {
    port: 54345,
    appPort: 3141,
    container: "kursavio-e2e-db",
    database: "kursavio_8b1_hotpay_offline",
    projects: ["finance"],
    flags: ["FINANCE"],
  },
};
function requireTest(condition, message) {
  if (!condition) throw new Error(message);
}
function loopback(value, port) {
  try {
    const url = new URL(value);
    return (
      url.hostname === "127.0.0.1" &&
      url.protocol === "http:" &&
      url.origin === value &&
      (!port || url.port === String(port))
    );
  } catch {
    return false;
  }
}
async function checkHttp(origin, path, headers) {
  const response = await fetch(new URL(path, origin), {
    signal: AbortSignal.timeout(8000),
    redirect: "error",
    headers,
  });
  requireTest(
    response.ok,
    `Lokalna usługa zwróciła HTTP ${response.status} dla ${path}`,
  );
}
async function waitHttp(service, origin, path, headers) {
  for (let attempt = 0; attempt < 30; attempt++) {
    if (service.exitCode !== null || service.signalCode !== null)
      throw new Error("Lokalny proces zakończył się przed uruchomieniem.");
    try {
      await checkHttp(origin, path, headers);
      return;
    } catch (error) {
      if (attempt === 29) throw error;
      await setTimeout(1000);
    }
  }
}
async function requireFreePort(origin) {
  const { hostname, port } = new URL(origin);
  const connection = createConnection({ host: hostname, port: Number(port) });
  try {
    await once(connection, "connect");
  } catch (error) {
    if (error.code === "ECONNREFUSED") return;
    throw error;
  } finally {
    connection.destroy();
  }
  throw new Error(
    `Port ${port} jest już używany. Użyj działającej usługi bez --start-app.`,
  );
}
const group = groups[lane];
const output = resolve(destination ?? "");
const sandbox = resolve(
  lane === "base"
    ? "/workspace/scratch"
    : (env.KURSAVIO_LAB_WORKDIR ?? "/workspace/scratch"),
);
const relativeOutput = relative(sandbox, output);
requireTest(
  group &&
    relativeOutput &&
    !relativeOutput.startsWith("..") &&
    !isAbsolute(relativeOutput) &&
    realpathSync(sandbox) === sandbox,
  "Wskaż zestaw i katalog wyników w prywatnym katalogu laboratorium.",
);
requireTest(
  options.every((option) => ["--check", "--start-app"].includes(option)),
  "Nieznana opcja laboratorium.",
);
requireTest(
  !!commerceConfig(),
  "Wymagana jest konfiguracja izolowanego handlu.",
);
requireTest(
  loopback(env.KURSAVIO_SUPABASE_URL, group.port),
  "Nieprawidłowy port Supabase dla zestawu.",
);
requireTest(
  loopback(env.PLAYWRIGHT_BASE_URL, group.appPort) &&
    env.KURSAVIO_AUTH_ORIGIN === env.PLAYWRIGHT_BASE_URL,
  "Origin aplikacji musi odpowiadać zestawowi.",
);
requireTest(
  loopback(env.KURSAVIO_COMMERCE_MAILPIT_URL),
  "Wymagany jest odseparowany lokalny Mailpit.",
);
requireTest(
  env.KURSAVIO_TEST_MAILPIT_URL === env.KURSAVIO_COMMERCE_MAILPIT_URL,
  "Fixture Auth i worker muszą korzystać z tego samego lokalnego Mailpit.",
);
requireTest(
  env.SITE_INDEXABLE === "false",
  "Laboratorium wymaga SITE_INDEXABLE=false.",
);
requireTest(
  group.flags.every((flag) => env[`KURSAVIO_TEST_${flag}`] === "true"),
  "Brakuje wymaganej flagi fixture.",
);
requireTest(
  env.KURSAVIO_TEST_SERVICE_KEY && env.KURSAVIO_SUPABASE_PUBLISHABLE_KEY,
  "Brak kluczy lokalnego Supabase.",
);
if (lane === "base") {
  requireTest(
    env.KURSAVIO_ANALYTICS_MODE === "local" &&
      env.KURSAVIO_MARKETING_MODE === "mailpit",
    "Włącz wyłącznie lokalny odbiornik i testowy Mailpit.",
  );
  requireTest(
    !env.KURSAVIO_COMMERCE_TEST_PROVIDER ||
      env.KURSAVIO_COMMERCE_TEST_PROVIDER === "simulator",
    "Laboratorium bazowe wymaga symulatora.",
  );
  requireTest(
    env.KURSAVIO_TEST_LMS_DATABASE_CONTAINER === group.container,
    "Nieprawidłowy kontener LMS.",
  );
  requireTest(
    env.KURSAVIO_ADMIN_MEDIA_ATTESTATION &&
      env.KURSAVIO_CERTIFICATE_STORAGE_KEY,
    "Brak atestacji lub klucza certyfikatów.",
  );
  requireTest(
    env.KURSAVIO_STUDIO_WORKER_EMAIL && env.KURSAVIO_STUDIO_WORKER_PASSWORD,
    "Brak poświadczeń lokalnego workera.",
  );
  const qa = env.KURSAVIO_STUDIO_PRIVATE_QA_DIR;
  requireTest(
    qa &&
      ["Excel-od-podstaw.zip", "ChatGPT-od-podstaw.zip"].every((name) =>
        existsSync(join(qa, name)),
      ),
    "Brak dwóch zatwierdzonych prywatnych paczek QA Studia.",
  );
}
const gateway = lane === "gateway" ? gatewayConfig() : null;
if (lane === "gateway") {
  requireTest(
    gateway &&
      loopback(gateway.origin) &&
      env.KURSAVIO_GATEWAY_TEST_CONTROLS === "true",
    "Wymagana odrębna bramka z lokalnymi kontrolami fixture.",
  );
} else if (lane === "hotpay" || lane === "finance") {
  const hotpay = hotPayOfflineConfig();
  const fixtureOrigin =
    lane === "hotpay"
      ? env.KURSAVIO_TEST_HOTPAY_APP_ORIGIN
      : env.KURSAVIO_TEST_FINANCE_ORIGIN;
  requireTest(
    hotpay &&
      loopback(hotpay.origin, 3136) &&
      (!fixtureOrigin || fixtureOrigin === env.PLAYWRIGHT_BASE_URL),
    "Wymagany lokalny transport HotPay 3136 i właściwy origin fixture.",
  );
}
await Promise.all([
  checkHttp(env.KURSAVIO_SUPABASE_URL, "/auth/v1/health"),
  checkHttp(env.KURSAVIO_COMMERCE_MAILPIT_URL, "/api/v1/info"),
]);
const db = spawnSync(
  "docker",
  [
    "--host=unix:///var/run/docker.sock",
    "exec",
    "-i",
    group.container,
    "psql",
    "-XAtq",
    "-v",
    "ON_ERROR_STOP=1",
    "-U",
    "postgres",
    "-d",
    group.database,
  ],
  {
    encoding: "utf8",
    input: `select app_private.commerce_enabled()
    and not exists(select 1 from app_private.orders where environment<>'test')
    and to_regprocedure('public.analytics_local_funnel(integer)') is not null
    and exists(select 1 from app_private.commerce_test_products)
    ${
      lane === "base"
        ? `and exists(select 1 from app_private.certificate_issuers where active and test_only)
      and exists(select 1 from app_private.studio_workers where enabled and last_seen>now()-interval '90 seconds')
      and not exists(select 1 from app_private.notification_outbox where sent_at is null and next_at<=now())`
        : `and exists(select 1 from app_private.commerce_gateway_accounts where provider='${lane === "gateway" ? "local_gateway" : "hotpay"}')`
    };`,
  },
);
requireTest(
  db.status === 0 && db.stdout.trim() === "t",
  "Sprawdź bazę, migracje, syntetyczne dane, Studio i wymagalną kolejkę wiadomości.",
);
let requiredSkipped = 0;
function verify(suites) {
  for (const suite of suites) {
    for (const spec of suite.specs) {
      if (
        [
          "rzeczywiste zrzuty centrum finansowego i panelu klienta",
          "galeria administracji korzysta z uprawnień i rzeczywistych danych",
        ].includes(spec.title)
      )
        continue;
      for (const test of spec.tests) {
        if (test.results.at(-1)?.status === "skipped" || !test.results.length) {
          requiredSkipped++;
          console.error(
            `Wymagana próba niewykonana: ${test.projectName} · ${spec.title}`,
          );
        }
      }
    }
    verify(suite.suites ?? []);
  }
}
async function runProjects() {
  mkdirSync(output, { recursive: true, mode: 0o700 });
  let failed = false;
  for (const project of group.projects) {
    const resultFile = join(output, `${project}.json`);
    const result = spawn(
      process.execPath,
      [
        "node_modules/@playwright/test/cli.js",
        "test",
        `--project=${project}`,
        "--workers=1",
        "--reporter=list,json",
        `--output=${join(output, project)}`,
      ],
      {
        stdio: "inherit",
        env: { ...env, PLAYWRIGHT_JSON_OUTPUT_FILE: resultFile },
      },
    );
    const [code] = await once(result, "exit");
    requireTest(
      Number.isInteger(code),
      "Proces Playwright zakończył się sygnałem.",
    );
    verify(JSON.parse(readFileSync(resultFile, "utf8")).suites);
    failed ||= code !== 0;
  }
  process.exitCode = failed || requiredSkipped > 0 ? 1 : 0;
}

const services = [];
function start(args, extraEnv) {
  const processHandle = spawn(process.execPath, args, {
    stdio: "inherit",
    env: { ...env, ...extraEnv },
  });
  services.push(processHandle);
  return processHandle;
}
const stop = () => services.forEach((service) => service.kill());
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
try {
  if (starting) {
    await requireFreePort(env.PLAYWRIGHT_BASE_URL);
    if (gateway) {
      await requireFreePort(gateway.origin);
      const transport = start(
        ["--import", "tsx", "scripts/commerce/gateway-lab.ts"],
        {},
      );
      await waitHttp(transport, gateway.origin, "/fixture/metrics", {
        "x-kursavio-gateway-read": gateway.readKey,
      });
    }
    const app = start(["scripts/start-standalone.mjs"], {
      PORT: new URL(env.PLAYWRIGHT_BASE_URL).port,
      KURSAVIO_BIND: "127.0.0.1",
    });
    await waitHttp(app, env.PLAYWRIGHT_BASE_URL, "/api/readiness");
  } else {
    await checkHttp(env.PLAYWRIGHT_BASE_URL, "/api/readiness");
    if (gateway)
      await checkHttp(gateway.origin, "/fixture/metrics", {
        "x-kursavio-gateway-read": gateway.readKey,
      });
  }
  const catalog = await fetch(new URL("/kursy", env.PLAYWRIGHT_BASE_URL), {
    signal: AbortSignal.timeout(8000),
    redirect: "error",
  });
  requireTest(
    catalog.ok && /noindex/.test(catalog.headers.get("x-robots-tag") ?? ""),
    "Aplikacja nie potwierdziła izolacji indeksowania.",
  );
  if (checking) console.log("Laboratorium przeszło kontrolę gotowości.");
  else await runProjects();
} finally {
  stop();
}
