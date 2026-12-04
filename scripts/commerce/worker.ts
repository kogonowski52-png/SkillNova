import { setTimeout as pause } from "node:timers/promises";
import { z } from "zod";
import { commerceConfig, localOrigin } from "../../src/lib/commerce/config";
import { reconcileGateway } from "../../src/lib/commerce/gateway-service";
import { machine } from "../../src/lib/commerce/machine";
import {
  orderDetailSchema,
  orderSchema,
  uuid,
} from "../../src/lib/commerce/model";
import { receiptText } from "../../src/lib/commerce/receipt";

const config = commerceConfig();
const mailpit = localOrigin(process.env.KURSAVIO_COMMERCE_MAILPIT_URL);
if (!config || !mailpit)
  throw new Error(
    "Worker wymaga odseparowanego środowiska i lokalnego Mailpit.",
  );

const subjects = {
  received: [
    "Przyjęliśmy zamówienie",
    "Zamówienie jest zapisane. Płatność testową możesz rozpocząć w szczegółach zamówienia.",
  ],
  paid: [
    "Potwierdziliśmy płatność testową",
    "Zarejestrowaliśmy potwierdzenie w środowisku testowym. Stan udostępnienia kursów znajdziesz w szczegółach zamówienia.",
  ],
  access: [
    "Możesz już rozpocząć naukę",
    "Kursy z zamówienia są dostępne w zakładce Moje kursy. Otwórz panel i rozpocznij naukę.",
  ],
  failed: [
    "Próba płatności testowej nie powiodła się",
    "Sprawdź aktualny status. Jeśli zamówienie jest nadal ważne, możesz wykonać nową próbę.",
  ],
  fulfillment_issue: [
    "Sprawdzamy realizację zamówienia",
    "Płatność testowa jest zarejestrowana, a realizacja wymaga sprawdzenia. Status możesz śledzić na koncie.",
  ],
} as const;
const messageSchema = z.object({
  id: uuid,
  lease: uuid,
  email: z.string().regex(/^[a-z0-9._+%-]+@(example|kursavio)\.test$/i),
  kind: z.enum(["received", "paid", "access", "failed", "fulfillment_issue"]),
  order: orderSchema,
});
const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ] ?? char,
  );

async function deliver() {
  const { data } = await machine("mail_claim", {});
  if (!data) return false;
  const message = messageSchema.parse(data);
  const [title, description] = subjects[message.kind];
  const tag = `kursavio-${message.id}`;
  const find = new URL("/api/v1/search", mailpit!);
  find.searchParams.set("query", `tag:${tag}`);
  let sent = false;
  try {
    const prior = await fetch(find, {
      redirect: "error",
      signal: AbortSignal.timeout(6000),
    });
    if (!prior.ok) throw new Error("mail_search_failed");
    const result = z.object({ count: z.number() }).parse(await prior.json());
    if (result.count > 0) {
      sent = true;
    } else {
      const href = new URL(
        `/panel/zamowienia/${message.order.id}`,
        config!.origin,
      ).href;
      const source = orderDetailSchema.safeParse(
        (data as { order: unknown }).order,
      ).data;
      const subject = `[Test Kursavio] ${title} · ${message.order.number}`;
      const response = await fetch(new URL("/api/v1/send", mailpit!), {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(6000),
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          From: {
            Email: "potwierdzenia@kursavio.test",
            Name: "Kursavio · Akademia Kompetencji Online",
          },
          To: [{ Email: message.email }],
          Subject: subject,
          Tags: [tag],
          Headers: { "Message-ID": `<${message.id}@kursavio.test>` },
          Text: `${title}\n\n${description}\n\n${message.order.number}\nSzczegóły: ${href}\n\nSymulacja. Żadne środki nie zostały pobrane.`,
          HTML: `<div style="font:16px/1.6 system-ui;color:#171d33;max-width:36rem;margin:auto"><div style="background:#211b3c;color:#fff;padding:22px;border-radius:12px"><strong>Kursavio</strong><br>Akademia Kompetencji Online</div><h1>${escapeHtml(title)}</h1><p>${escapeHtml(description)}</p><p><strong>${escapeHtml(message.order.number)}</strong></p><p><a style="color:#4936c4" href="${escapeHtml(href)}">Otwórz szczegóły zamówienia</a></p><p>Symulacja. Żadne środki nie zostały pobrane.</p></div>`,
          Attachments: source
            ? [
                {
                  Filename: `${message.order.number}-potwierdzenie.txt`,
                  ContentType: "text/plain; charset=utf-8",
                  Content: Buffer.from(receiptText(source)).toString("base64"),
                },
              ]
            : [],
        }),
      });
      sent = response.ok;
    }
  } catch {
    /* Retry through the outbox. Responses and recipients are kept out of logs. */
  }
  await machine("mail_ack", { id: message.id, lease: message.lease, sent });
  return true;
}

let stopping = false;
for (const signal of ["SIGTERM", "SIGINT"] as const)
  process.once(signal, () => {
    stopping = true;
  });
async function main() {
  do {
    try {
      try {
        await reconcileGateway();
      } catch {
        process.stderr.write("Kursavio commerce: odłożono uzgadnianie.\n");
      }
      await machine("tick", {});
      for (let count = 0; count < 10 && (await deliver()); count++) {
        /* Drain a bounded batch. */
      }
    } catch {
      process.stderr.write("Kursavio commerce: odłożono cykl workera.\n");
    }
    if (process.argv.includes("--once")) return;
    if (!stopping) await pause(1500);
  } while (!stopping);
}
void main();
