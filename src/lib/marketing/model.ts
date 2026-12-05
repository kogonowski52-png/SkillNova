import { z } from "zod";

export const consentVersion = "10-test-1";
export const consentPurposes = {
  newsletter: [
    "Newsletter Kursavio",
    "Chcę otrzymywać newsletter Kursavio z poradami i wiadomościami o Akademii.",
  ],
  interest: [
    "Premiera kursu",
    "Chcę otrzymać wiadomość o udostępnieniu wskazanego kursu. Zapis dotyczy tylko tej zapowiedzi.",
  ],
  offers: [
    "Oferty i dalsza nauka",
    "Chcę otrzymywać osobne wiadomości o ofertach Kursavio i propozycjach dalszej nauki.",
  ],
  cart: [
    "Przypomnienia o koszyku",
    "Chcę otrzymać do dwóch przypomnień o zawartości mojego koszyka.",
  ],
  attribution: [
    "Źródło kampanii",
    "Zgadzam się na zapis oznaczeń źródła kampanii przy moim testowym zamówieniu.",
  ],
} as const;
export type Purpose = keyof typeof consentPurposes;
export const purposeSchema = z.enum([
  "newsletter",
  "interest",
  "offers",
  "cart",
  "attribution",
]);
export const tokenSchema = z
  .string()
  .regex(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.[0-9a-f]{64}$/);
export const syntheticAddress = z
  .string()
  .max(180)
  .regex(/^[a-z0-9._+%-]+@(example|kursavio)\.test$/i);
export const trackingKeys = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "landing",
] as const;
export const trackingValue = z
  .string()
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,59}$/);
export const coin = z.int().nonnegative();
export const marketingBlock = z
  .object({
    type: z.enum([
      "logo",
      "heading",
      "text",
      "image",
      "button",
      "course",
      "bundle",
      "premium",
      "divider",
      "benefits",
      "footer",
      "legal",
      "unsubscribe",
    ]),
    text: z.string().max(1600).optional(),
    href: z
      .string()
      .regex(/^\/[a-zA-Z0-9][a-zA-Z0-9/_-]{0,150}$/)
      .optional(),
    src: z
      .string()
      .regex(/^\/images\/[a-zA-Z0-9/_-]+\.(?:png|webp|jpe?g|avif)$/)
      .optional(),
    alt: z.string().max(180).optional(),
  })
  .superRefine((item, ctx) => {
    const require = (ok: boolean, path: string) => {
      if (!ok)
        ctx.addIssue({
          code: "custom",
          message: "Uzupełnij pole bloku.",
          path: [path],
        });
    };
    if (["heading", "text", "button", "benefits", "legal"].includes(item.type))
      require((item.text?.trim().length ?? 0) >= 2, "text");
    if (item.type === "image") require(!!item.src, "src");
    if (item.type === "button") require(!!item.href, "href");
    if (["course", "bundle", "premium"].includes(item.type))
      require(/^\/premium$|^\/(kursy|pakiety|sciezki)\/[a-z0-9-]{2,100}$/.test(
        item.href ?? "",
      ), "href");
  });
export const marketingBlocks = z.array(marketingBlock).min(1).max(24);
export type MarketingBlock = z.infer<typeof marketingBlock>;
export const preferencesSchema = z.array(
  z.object({
    id: z.uuid(),
    purpose: purposeSchema,
    scope: z.string(),
    confirmed: z.string().nullable(),
    withdrawn: z.string().nullable(),
  }),
);
