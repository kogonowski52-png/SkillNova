import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { isAbsolute } from "node:path";
import { z } from "zod";
import { gatewayConfig } from "../../src/lib/commerce/config";
import {
  gatewayMethod,
  labSignature,
  type LabFields,
} from "../../src/lib/commerce/gateway";

const config = gatewayConfig();
const file = process.env.KURSAVIO_GATEWAY_LAB_DATABASE ?? "";
if (
  !config ||
  !isAbsolute(file) ||
  !file.startsWith("/tmp/") ||
  !/^http:\/\/127\.0\.0\.1:[0-9]+$/.test(config.origin)
) {
  throw new Error(
    "Laboratorium wymaga 127.0.0.1, jawnego trybu lokalnego i bazy SQLite w /tmp.",
  );
}
const db = new DatabaseSync(file);
db.exec(`pragma journal_mode=WAL;
  create table if not exists sessions(reference text primary key, payment text unique, session text unique,
  order_id text not null, total text not null, method text not null, status text not null default 'pending');
  create table if not exists metrics(kind text primary key, total integer not null default 0);`);
const selectReference = db.prepare("select * from sessions where reference=?");
const selectSession = db.prepare("select * from sessions where session=?");
const insert = db.prepare(
  "insert into sessions(reference,payment,session,order_id,total,method) values(?,?,?,?,?,?)",
);
const update = db.prepare("update sessions set status=? where session=?");
const increment = db.prepare(
  "insert into metrics(kind,total) values(?,1) on conflict(kind) do update set total=total+1",
);
const sessionSchema = z.object({
  reference: z.uuid(),
  payment: z.uuid(),
  session: z.uuid(),
  order_id: z.uuid(),
  total: z.string(),
  method: gatewayMethod,
  status: z.enum(["pending", "paid", "failed", "cancelled", "expired"]),
});
type Session = z.infer<typeof sessionSchema>;
const initiation = z.strictObject({
  account: z.uuid(),
  reference: z.uuid(),
  order: z.uuid(),
  total: z
    .string()
    .regex(/^(0|[1-9][0-9]{0,8})\.[0-9]{2}$/)
    .refine((x) => x !== "0.00"),
  method: gatewayMethod,
  currency: z.literal("PLN"),
});
const nextFault = z.enum([
  "lost",
  "early",
  "redirect",
  "malformed",
  "outage",
  "declined",
]);
let fault: z.infer<typeof nextFault> | undefined;
const statusSchema = sessionSchema.shape.status;

function json(response: ServerResponse, status: number, value: unknown) {
  response
    .writeHead(status, {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    })
    .end(JSON.stringify(value));
}
function keyed(request: IncomingMessage, name: string, key: string) {
  const value = request.headers[name];
  return (
    typeof value === "string" &&
    /^[a-f0-9]{64}$/.test(value) &&
    timingSafeEqual(Buffer.from(value, "hex"), Buffer.from(key, "hex"))
  );
}
async function requestBody(request: IncomingMessage) {
  const chunks: Buffer[] = [];
  let length = 0;
  for await (const chunk of request) {
    length += chunk.byteLength;
    if (length > 4096) throw new Error("body_limit");
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString("utf8");
}
function present(s: Session) {
  return {
    account: config!.accountId,
    reference: s.reference,
    payment: s.payment,
    session: s.session,
    total: s.total,
    currency: "PLN",
    status: s.status,
    checkoutUrl: new URL(`/bramka/${s.session}`, config!.origin).href,
  };
}
async function notify(session: Session, status: Session["status"]) {
  const body: LabFields = {
    account: config!.accountId,
    reference: session.reference,
    payment: session.payment,
    total: session.total,
    currency: "PLN",
    status,
    sentAt: String(Math.floor(Date.now() / 1000)),
  };
  const form = new FormData();
  for (const [key, value] of Object.entries(body)) form.append(key, value);
  form.append("signature", labSignature(config!.callbackKey, body));
  increment.run("notification_requests");
  const received = await fetch(
    new URL("/api/platnosci/laboratorium/notyfikacje", config!.base.origin),
    {
      method: "POST",
      body: form,
      redirect: "error",
      signal: AbortSignal.timeout(3000),
    },
  );
  if (received.ok) increment.run("notification_accepted");
  return received.ok;
}
function renderSession(s: Session) {
  const method = s.method === "blik" ? "BLIK" : "Szybki przelew";
  const returnUrl = new URL(
    `/panel/zamowienia/${s.order_id}`,
    config!.base.origin,
  );
  return `<!doctype html><html lang="pl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Lokalna bramka demonstracyjna</title>
  <style>body{margin:0;background:#f8f6fc;color:#171d33;font:16px/1.6 system-ui}main{max-width:640px;margin:auto;padding:36px 20px}h1{font-size:clamp(29px,6vw,48px);line-height:1.04;letter-spacing:-.05em}header{background:#211b3c;color:white;border-radius:20px;padding:26px}header b{color:#e9ddff}section{margin-top:20px;background:#fff;border:1px solid #e8e4ed;border-radius:18px;padding:23px}form{display:flex;flex-wrap:wrap;gap:8px}button{background:#4f3bc8;color:#fff;border:0;border-radius:9px;padding:11px 15px;font-weight:700;cursor:pointer}button.secondary{color:#472e90;background:#f0e9ff}a{color:#4633af}button:focus-visible,a:focus-visible{outline:2px solid #462de0;outline-offset:3px}</style>
  <main><header><b>Laboratorium Kursavio</b><h1>Lokalna bramka demonstracyjna</h1><p>Proces korzysta wyłącznie z syntetycznych danych i własnego protokołu testowego.</p></header>
  <section><h2>${method} · ${s.total.replace(".", ",")} zł</h2><p>Wybierz wynik lokalnej próby. Kod BLIK i dane bankowe są zbędne.</p>
  <form method="post"><button name="status" value="paid">Potwierdź płatność testową</button><button class="secondary" name="status" value="failed">Zasymuluj odmowę</button><button class="secondary" name="status" value="cancelled">Anuluj próbę</button></form>
  <p><a href="${returnUrl.href}">Wróć do szczegółów zamówienia</a></p></section></main></html>`;
}

async function handle(request: IncomingMessage, response: ServerResponse) {
  const path = request.url ?? "";
  if (request.method === "POST" && path === "/v1/sessions") {
    if (!keyed(request, "x-kursavio-gateway-api", config!.apiKey))
      return json(response, 401, {});
    increment.run("init_requests");
    const payload = initiation.parse(JSON.parse(await requestBody(request)));
    if (payload.account !== config!.accountId) return json(response, 403, {});
    if (selectReference.get(payload.reference)) return json(response, 409, {});
    const scenario = fault;
    fault = undefined;
    if (scenario === "declined") return json(response, 422, {});
    if (scenario === "outage") return json(response, 503, {});
    insert.run(
      payload.reference,
      randomUUID(),
      randomUUID(),
      payload.order,
      payload.total,
      payload.method,
    );
    increment.run("sessions_created");
    let entry = sessionSchema.parse(selectReference.get(payload.reference));
    if (scenario === "lost") {
      response.destroy();
      return;
    }
    if (scenario === "early") {
      update.run("paid", entry.session);
      entry = sessionSchema.parse(selectReference.get(payload.reference));
      await notify(entry, "paid");
    }
    if (scenario === "redirect")
      return json(response, 200, {
        ...present(entry),
        checkoutUrl: "https://example.test/forbidden",
      });
    if (scenario === "malformed") return json(response, 200, { status: true });
    return json(response, 201, present(entry));
  }
  if (request.method === "GET" && path.startsWith("/v1/payments/")) {
    if (!keyed(request, "x-kursavio-gateway-read", config!.readKey))
      return json(response, 401, {});
    increment.run("read_requests");
    const id = z.uuid().parse(path.slice("/v1/payments/".length));
    const row = sessionSchema.safeParse(selectReference.get(id)).data;
    return row ? json(response, 200, present(row)) : json(response, 404, {});
  }
  if (
    process.env.KURSAVIO_GATEWAY_TEST_CONTROLS === "true" &&
    path.startsWith("/fixture/")
  ) {
    if (!keyed(request, "x-kursavio-gateway-read", config!.readKey))
      return json(response, 401, {});
    if (request.method === "GET" && path === "/fixture/metrics")
      return json(response, 200, db.prepare("select * from metrics").all());
    if (request.method === "POST" && path === "/fixture/fault") {
      fault = nextFault.parse(JSON.parse(await requestBody(request)).fault);
      return json(response, 200, {});
    }
    if (request.method === "POST" && path === "/fixture/status") {
      const input = z
        .strictObject({
          reference: z.uuid(),
          status: statusSchema,
          notification: z.boolean().default(true),
        })
        .parse(JSON.parse(await requestBody(request)));
      const entry = sessionSchema.parse(selectReference.get(input.reference));
      update.run(input.status, entry.session);
      return json(
        response,
        !input.notification || (await notify(entry, input.status)) ? 200 : 503,
        {},
      );
    }
  }
  const match = /^\/bramka\/([a-f0-9-]{36})$/.exec(path);
  if (!match) return json(response, 404, {});
  const row = sessionSchema.safeParse(selectSession.get(match[1])).data;
  if (!row) return json(response, 404, {});
  if (request.method === "GET") {
    response
      .writeHead(200, {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
        "content-security-policy": `default-src 'none'; style-src 'unsafe-inline'; form-action 'self' ${config!.base.origin}; frame-ancestors 'none'`,
        "referrer-policy": "same-origin",
      })
      .end(renderSession(row));
    return;
  }
  if (request.method !== "POST" || request.headers.origin !== config!.origin)
    return json(response, 403, {});
  const status = z
    .enum(["paid", "failed", "cancelled"])
    .parse(new URLSearchParams(await requestBody(request)).get("status"));
  if (row.status === "pending") update.run(status, row.session);
  // Replaying the same browser action is safe. A later choice cannot undo a paid transaction.
  await notify(row, row.status === "pending" ? status : row.status);
  response
    .writeHead(303, {
      location: new URL(
        `/panel/zamowienia/${row.order_id}`,
        config!.base.origin,
      ).href,
      "cache-control": "no-store",
    })
    .end();
}

const server = createServer((request, response) => {
  void handle(request, response).catch(() => {
    if (!response.headersSent) json(response, 400, {});
    else response.destroy();
  });
});
server.listen(Number(new URL(config.origin).port), "127.0.0.1");
