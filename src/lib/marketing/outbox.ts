import { z } from "zod";
import { gross } from "../commerce/model";
import {
  marketingBlocks,
  syntheticAddress,
  tokenSchema,
  type MarketingBlock,
} from "./model";
import { marketingConfig, marketingMachine, mailpitHasTag } from "./transport";
import { renderMarketingEmail } from "./email";
import { marketingTemplates } from "../../data/marketing-templates";

const jobSchema = z.object({
  id: z.uuid(),
  lease: z.uuid(),
  email: syntheticAddress,
  kind: z.string(),
  preference: tokenSchema,
  confirmation: tokenSchema.nullable(),
  context: z.object({ course: z.string().nullish() }).optional(),
  subject: z.string().nullable(),
  preheader: z.string().nullable(),
  blocks: marketingBlocks.nullable(),
});
const cardSchema = z.object({
  slug: z.string(),
  title: z.string(),
  id: z.string().optional(),
  price: z.int().nonnegative(),
});
async function withCatalogCards(
  blocks: MarketingBlock[],
  courseId?: string | null,
): Promise<MarketingBlock[]> {
  if (
    !blocks.some((block) =>
      ["course", "bundle", "premium"].includes(block.type),
    )
  )
    return blocks;
  const cfg = marketingConfig();
  if (!cfg) return blocks;
  const response = await fetch(
    new URL("/rest/v1/rpc/get_public_catalog", cfg.database),
    {
      method: "POST",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(6000),
      headers: {
        apikey: cfg.key,
        "content-type": "application/json",
        ...(!cfg.key.startsWith("sb_publishable_") && {
          Authorization: "Bearer " + cfg.key,
        }),
      },
      body: "{}",
    },
  );
  if (!response.ok) throw new Error("marketing_catalog_unavailable");
  const content = z
    .object({
      courses: z.array(cardSchema),
      bundles: z.array(cardSchema),
      premium: z.record(z.string(), z.int().nonnegative()),
    })
    .parse(await response.json());
  return blocks.flatMap((block) => {
    if (block.type === "premium") {
      const costs = [30, 365].flatMap((days) =>
        content.premium[String(days)] === undefined
          ? []
          : [`${days} dni ${gross(content.premium[String(days)])}`],
      );
      return [
        block,
        {
          type: "text",
          text: costs.length
            ? "Planowane ceny jednorazowe · " + costs.join(" · ")
            : "Sprawdź aktualne warianty na stronie Kursavio.",
        },
      ];
    }
    if (block.type === "course" || block.type === "bundle") {
      const slug = block.href?.split("/").at(-1);
      const selected =
        block.type === "course"
          ? (content.courses.find((x) => x.id === courseId) ??
            content.courses.find((x) => x.slug === slug))
          : content.bundles.find((x) => x.slug === slug);
      return selected
        ? [
            {
              ...block,
              text: selected.title,
              href: `/${block.type === "course" ? "kursy" : "pakiety"}/${selected.slug}`,
            },
            {
              type: "text",
              text: `Cena katalogowa ${gross(selected.price)}. Aktualny stan oferty znajdziesz na stronie.`,
            },
          ]
        : [
            {
              type: "text",
              text: "Szczegóły oferty zostaną udostępnione po zakończeniu przygotowań.",
            },
          ];
    }
    return [block];
  });
}
async function deliver() {
  const cfg = marketingConfig();
  if (!cfg) return false;
  const candidate = await marketingMachine("claim", {});
  if (!candidate) return false;
  const job = jobSchema.parse(candidate);
  const lease = { id: job.id, lease: job.lease };
  const template =
    marketingTemplates.find((t) => t.id === job.kind) ?? marketingTemplates[0];
  const subject =
    job.kind === "confirm"
      ? "Potwierdź zgodę w Kursavio"
      : (job.subject ?? template.title);
  const blocks = job.confirmation
    ? marketingBlocks.parse([
        { type: "logo" },
        { type: "heading", text: "Potwierdź swój wybór" },
        {
          type: "text",
          text: "Otwórz stronę i zatwierdź wybraną zgodę. Link jest ważny 48 godzin.",
        },
      ])
    : (job.blocks ?? template.blocks);
  let sent = false;
  try {
    const tag = "kursavio-marketing-" + job.id;
    if (await mailpitHasTag(cfg.mailpit, tag)) sent = true;
    else {
      const body = renderMarketingEmail({
        origin: cfg.origin,
        preheader: job.preheader ?? subject,
        blocks: await withCatalogCards(blocks, job.context?.course),
        unsubscribe: new URL(
          `/newsletter/wypisz?token=${job.preference}`,
          cfg.origin,
        ).href,
      });
      if (job.confirmation) {
        const confirm = new URL(
          `/newsletter/potwierdzenie?token=${job.confirmation}`,
          cfg.origin,
        ).href;
        body.text += `\n\nPotwierdź zgodę: ${confirm}`;
        body.html = body.html.replace(
          "</small></td>",
          `</small><p><a href="${confirm}">Potwierdź zgodę</a></p></td>`,
        );
      }
      const current = (await marketingMachine("send_check", lease)) as {
        ok?: boolean;
      } | null;
      if (current?.ok) {
        const response = await fetch(new URL("/api/v1/send", cfg.mailpit), {
          method: "POST",
          redirect: "error",
          signal: AbortSignal.timeout(6000),
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            From: {
              Email: "marketing@kursavio.test",
              Name: "Kursavio · Akademia Kompetencji Online",
            },
            To: [{ Email: job.email }],
            Subject: "[Test Kursavio] " + subject,
            Tags: [tag],
            Headers: {
              "Message-ID": `<${job.id}@kursavio.test>`,
              "List-Unsubscribe": `<${new URL(`/newsletter/wypisz?token=${job.preference}`, cfg.origin)}>`,
            },
            Text: body.text,
            HTML: body.html,
          }),
        });
        sent = response.ok;
      }
    }
  } catch {
    // The durable lease is acknowledged below. No recipients, links or bodies are logged.
  }
  await marketingMachine("ack", { ...lease, sent });
  return true;
}
export async function marketingCycle() {
  if (!marketingConfig()) return;
  await marketingMachine("tick", {});
  for (let count = 0; count < 10 && (await deliver()); count++) {
    /* bounded drain */
  }
}
