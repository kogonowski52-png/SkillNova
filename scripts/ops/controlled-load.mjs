import { execFileSync } from "node:child_process";
import {
  closeSync,
  constants,
  fstatSync,
  openSync,
  readFileSync,
  statfsSync,
} from "node:fs";
import { setTimeout as pause } from "node:timers/promises";

const [port, pid, seconds = "6"] = process.argv.slice(2);
if (
  !/^\d{4,5}$/.test(port ?? "") ||
  Number(port) < 3000 ||
  Number(port) > 65535 ||
  !/^\d+$/.test(pid ?? "") ||
  !/^\d+$/.test(seconds) ||
  Number(seconds) < 3 ||
  Number(seconds) > 30
)
  throw new Error(
    "Użycie: node scripts/ops/controlled-load.mjs PORT_LOOPBACK PID_APLIKACJI [3–30 sekund]",
  );
if (
  !/next-server|standalone\/server\.js/.test(
    readFileSync(`/proc/${pid}/cmdline`, "utf8"),
  )
)
  throw new Error("PID musi wskazywać lokalny proces aplikacji.");

const https = process.env.KURSAVIO_LOAD_HTTPS === "true";
const credentials = process.env.KURSAVIO_LOAD_BASIC_FILE;
const headers = {};
if (credentials) {
  if (!https) throw new Error("Poświadczenia stagingu wymagają HTTPS.");
  const file = openSync(
    credentials,
    constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
  );
  let value;
  try {
    const stat = fstatSync(file);
    if (
      !stat.isFile() ||
      (stat.mode & 0o777) !== 0o600 ||
      stat.uid !== process.getuid?.() ||
      stat.size > 1024
    )
      throw new Error(
        "Poświadczenia muszą należeć do procesu i mieć tryb 0600.",
      );
    value = readFileSync(file, "utf8").trim();
  } finally {
    closeSync(file);
  }
  if (!/^[^:\r\n]+:[^\r\n]+$/.test(value) || value.length > 1024)
    throw new Error("Wymagany jest prywatny plik z danymi Basic Auth.");
  headers.authorization = "Basic " + Buffer.from(value).toString("base64");
}
const origin = `${https ? "https" : "http"}://127.0.0.1:${port}`;
const paths = ["/", "/kursy", "/kursy?q=Excel"];
const ticks = Number(
  execFileSync("getconf", ["CLK_TCK"], { encoding: "utf8" }),
);
const probe = await fetch(origin + "/kursy", {
  redirect: "error",
  headers,
  signal: AbortSignal.timeout(5000),
});
const html = await probe.text();
if (
  !probe.ok ||
  !probe.headers.get("x-robots-tag")?.includes("noindex") ||
  !html.includes("Kursavio")
)
  throw new Error("Próba wymaga działającego izolowanego Kursavio z noindex.");

function usage() {
  const stat = readFileSync(`/proc/${pid}/stat`, "utf8")
    .split(") ")
    .at(-1)
    .split(" ");
  const rss = /^VmRSS:\s+(\d+)/m.exec(
    readFileSync(`/proc/${pid}/status`, "utf8"),
  );
  let io;
  try {
    io = readFileSync(`/proc/${pid}/io`, "utf8");
  } catch (error) {
    if (error.code !== "EACCES" && error.code !== "EPERM") throw error;
  }
  const disk = statfsSync(".");
  return {
    cpu: (Number(stat[11]) + Number(stat[12])) / ticks,
    rssMiB: Number(rss?.[1] ?? 0) / 1024,
    reads:
      io === undefined
        ? null
        : Number(/^read_bytes:\s+(\d+)/m.exec(io)?.[1] ?? 0),
    writes:
      io === undefined
        ? null
        : Number(/^write_bytes:\s+(\d+)/m.exec(io)?.[1] ?? 0),
    free: disk.bavail * disk.bsize,
  };
}
const round = (n) => Math.round(n * 10) / 10;
const percentile = (values, pct) =>
  values.length ? round(values[Math.ceil(values.length * pct) - 1]) : null;

for (const concurrency of [10, 25, 50, 100]) {
  const before = usage();
  let peak = before.rssMiB;
  const samples = paths.map((path) => ({ path, success: [], errors: {} }));
  function recordFailure(sample, code) {
    sample.errors[code] = (sample.errors[code] ?? 0) + 1;
  }
  const start = performance.now();
  const end = start + Number(seconds) * 1000;
  const sampling = setInterval(() => {
    peak = Math.max(peak, usage().rssMiB);
  }, 200);
  try {
    await Promise.all(
      Array.from({ length: concurrency }, async (_, index) => {
        while (performance.now() < end) {
          const sample = samples[index++ % samples.length];
          const from = performance.now();
          let limited = false;
          try {
            const response = await fetch(origin + sample.path, {
              redirect: "manual",
              headers,
              signal: AbortSignal.timeout(5000),
            });
            await response.arrayBuffer();
            limited = response.status === 429;
            if (!response.ok) recordFailure(sample, `HTTP_${response.status}`);
            else sample.success.push(performance.now() - from);
          } catch (error) {
            const code = error?.cause?.code;
            recordFailure(
              sample,
              error?.name === "TimeoutError"
                ? "TIMEOUT"
                : typeof code === "string" && /^[A-Z0-9_]{2,40}$/.test(code)
                  ? code
                  : "CLIENT_ERROR",
            );
          }
          if (https) await pause(limited ? 1500 : 1000);
        }
      }),
    );
  } finally {
    clearInterval(sampling);
  }
  const elapsed = (performance.now() - start) / 1000;
  const after = usage();
  const results = samples.map(({ path, success, errors }) => {
    success.sort((a, b) => a - b);
    return {
      path,
      ok: success.length,
      errors: Object.values(errors).reduce((sum, count) => sum + count, 0),
      errorCodes: errors,
      p50Ms: percentile(success, 0.5),
      p95Ms: percentile(success, 0.95),
    };
  });
  const errors = results.reduce((sum, item) => sum + item.errors, 0);
  const hits = results.reduce((sum, item) => sum + item.ok + item.errors, 0);
  console.log(
    JSON.stringify({
      concurrency,
      transport: https ? "https" : "http",
      clientPauseMs: https ? 1000 : 0,
      seconds: round(elapsed),
      hits,
      errors,
      errorPercent: round((100 * errors) / hits),
      hitsPerSecond: round(hits / elapsed),
      appCpuCores: round((after.cpu - before.cpu) / elapsed),
      appPeakRssMiB: round(Math.max(peak, after.rssMiB)),
      appReadBytes:
        after.reads === null || before.reads === null
          ? null
          : after.reads - before.reads,
      appWriteBytes:
        after.writes === null || before.writes === null
          ? null
          : after.writes - before.writes,
      filesystemFreeDeltaBytes: after.free - before.free,
      results,
    }),
  );
  await pause(1000);
}
