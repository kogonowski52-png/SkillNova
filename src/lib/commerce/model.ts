import { z } from "zod";

export const productId = z.string().regex(/^test-commerce-[a-z0-9-]{1,60}$/);
export const uuid = z.uuid();
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const money = z.int().nonnegative();
const method = z.enum(["blik", "transfer", "card"]);
const paymentStatus = z.enum([
  "pending",
  "paid",
  "failed",
  "cancelled",
  "expired",
]);
const fulfillmentStatus = z.enum([
  "not_started",
  "pending",
  "fulfilled",
  "needs_review",
]);
const review = z.enum([
  "payment_mismatch",
  "late_payment",
  "duplicate_payment",
  "fulfillment_error",
]);
const access = z.object({
  source: z.string(),
  expiresAt: z.string().nullable(),
});
const materials = z.array(
  z.object({ name: z.string().nullable(), kind: z.string() }),
);
const course = z.object({
  id: z.string(),
  slug,
  version: z.string(),
  title: z.string(),
  materials,
  access: z.array(access).optional(),
});
export const productKind = z.enum([
  "course",
  "bundle",
  "path",
  "premium30",
  "premium365",
]);
export const productNames = {
  course: "Kurs",
  bundle: "Pakiet",
  path: "Ścieżka zawodowa",
  premium30: "Premium 30 dni",
  premium365: "Premium 365 dni",
} as const;
const period = z.object({
  startsAt: z.string(),
  endsAt: z.string(),
  renewed: z.boolean(),
  revokedAt: z.string().nullable(),
});
const snapshot = z.object({
  edition: z.int().positive(),
  accessTerms: z.string(),
  completionTerms: z.string(),
  goals: z.array(z.string()),
  certificate: z.boolean(),
  project: z.boolean(),
});
const item = z.object({
  kind: productKind.optional(),
  snapshot: snapshot.nullish(),
  period: period.nullish(),
  id: productId,
  priceId: z.string(),
  listAmount: money.optional(),
  discountAmount: money.optional(),
  title: z.string(),
  category: z.string(),
  amount: money,
  accessDays: z.int().positive().nullable(),
  updatePolicy: z.literal("current_release"),
  courses: z.array(course),
});
export const productSchema = item.extend({
  slug,
  cover: slug.nullable(),
  kind: productKind,
  plannedStart: z.string().nullish(),
  allOwned: z.boolean().optional(),
  owned: z.boolean(),
});
const cartLine = z.discriminatedUnion("available", [
  productSchema.extend({
    available: z.literal(true),
    seenPrice: money.nullable(),
  }),
  z.object({ id: productId, available: z.literal(false) }),
]);
export const linesSchema = z.array(cartLine);
export const documentSchema = z.object({
  kind: z.enum([
    "terms",
    "delivery",
    "commencement",
    "withdrawal",
    "marketing",
  ]),
  version: z.string(),
  title: z.string(),
  body: z.string(),
  accepted: z.boolean().optional(),
  recordedAt: z.string().optional(),
});
export const cartSchema = z.object({
  items: linesSchema,
  subtotal: money,
  total: money.optional(),
  discountCode: z.string().nullish(),
  attribution: z.record(z.string(), z.string()).nullish(),
  discount: z
    .object({
      code: z.string(),
      amount: money,
      revision: z.int(),
      allocations: z.record(z.string(), money),
    })
    .nullish(),
  ready: z.boolean(),
  overlap: z.boolean(),
  pending: z.boolean(),
  quote: z.string(),
  documents: z.array(documentSchema),
});
export const orderSchema = z.object({
  id: uuid,
  number: z.string(),
  environment: z.literal("test"),
  createdAt: z.string(),
  expiresAt: z.string(),
  status: paymentStatus,
  fulfillment: fulfillmentStatus,
  review: review.nullable(),
  subtotal: money.optional(),
  discountAmount: money.optional(),
  total: money,
  paidAt: z.string().nullable(),
  fulfilledAt: z.string().nullable(),
  latestAttempt: paymentStatus.nullable(),
  items: z.array(item),
});
export const attemptSchema = z.object({
  id: uuid,
  providerSession: uuid.nullable(),
  provider: z.enum(["simulator", "local_gateway", "hotpay"]).optional(),
  initiation: z
    .enum(["reserved", "sent", "ready", "uncertain", "rejected"])
    .optional(),
  status: paymentStatus,
  method,
  amount: money,
  currency: z.literal("PLN"),
  scheduled: z.boolean(),
});
export const checkoutAttempt = attemptSchema.extend({
  number: z.string(),
  orderId: uuid,
  orderStatus: paymentStatus,
});
export const orderDetailSchema = orderSchema.extend({
  email: z.string().nullable(),
  documents: z.array(documentSchema),
  attempts: z.array(attemptSchema),
});
export const orderPageSchema = z.object({
  rows: z.array(orderSchema),
  total: z.int().nonnegative(),
});
export const storedCart = z
  .array(
    z.object({ id: productId, seenPrice: money.positive().max(2147483647) }),
  )
  .max(12);
export const cartMutation = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("merge") }),
  z.object({ operation: z.literal("remove"), productId }),
  z.object({ operation: z.literal("add"), productId }),
]);
export const paymentInput = z.object({ id: uuid, key: uuid, method });
export const scenario = z.enum([
  "paid",
  "failed",
  "cancelled",
  "expired",
  "delay",
  "duplicate",
  "amount",
  "currency",
  "signature",
  "offline",
]);
export const normalizedSimulatorEvent = z.strictObject({
  provider: z.literal("simulator"),
  environment: z.literal("test"),
  orderId: uuid,
  attemptId: uuid,
  sessionId: uuid,
  eventId: uuid,
  amount: money.positive(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  type: z.enum(["paid", "failed", "cancelled", "expired"]),
});

export type Product = z.infer<typeof productSchema>;
export type Lines = z.infer<typeof linesSchema>;
export type Cart = z.infer<typeof cartSchema>;
export type Order = z.infer<typeof orderSchema>;
export type OrderDetail = z.infer<typeof orderDetailSchema>;
export type Attempt = z.infer<typeof checkoutAttempt>;
export type LegalDocument = z.infer<typeof documentSchema>;
export type GuestCart = z.infer<typeof storedCart>;

export function gross(amount: number) {
  const grosze = BigInt(amount);
  const whole = (grosze / 100n).toLocaleString("pl-PL");
  return `${whole},${String(grosze % 100n).padStart(2, "0")}\u00a0zł`;
}
export function accessPolicy(days: number | null) {
  return days === null
    ? "Dostęp bez ustalonej daty końcowej w teście"
    : `Dostęp przez ${days} dni od udostępnienia`;
}
export const statusLabels: Record<string, string> = {
  pending: "Oczekuje na płatność",
  paid: "Płatność potwierdzona",
  failed: "Płatność nieudana",
  cancelled: "Anulowane",
  expired: "Wygasło",
};
export const fulfillmentLabels: Record<string, string> = {
  not_started: "Dostęp po potwierdzeniu",
  pending: "Przyznawanie dostępu",
  fulfilled: "Dostęp przyznany",
  needs_review: "Wymaga wyjaśnienia",
};
export const methodLabels = {
  blik: "BLIK",
  transfer: "Szybki przelew",
  card: "Karta",
};
export const accessLabels: Record<string, string> = {
  purchase: "Zakup kursu",
  bundle: "Pakiet",
  admin: "Nadany przez administrację",
  free_enrollment: "Bezpłatny",
  subscription: "Kursavio Premium",
  path: "Ścieżka zawodowa",
};
export const errors: Record<string, string> = {
  input: "Sprawdź dane i spróbuj ponownie.",
  rate: "Zbyt wiele prób. Odczekaj chwilę i spróbuj ponownie.",
  unavailable:
    "Co najmniej jedna pozycja jest teraz niedostępna. Sprawdź koszyk.",
  owned: "Masz już dostęp do tego kursu.",
  discount: "Kod nie jest dostępny dla tego zamówienia. Sprawdź koszyk.",
  full: "Koszyk mieści maksymalnie 12 produktów.",
  changed:
    "Cena, zawartość koszyka lub warunki się zmieniły. Sprawdź podsumowanie i ponownie potwierdź oświadczenia.",
  acceptances: "Potwierdź każde wymagane oświadczenie.",
  idempotency:
    "To żądanie zostało już użyte z innymi danymi. Wczytaj stronę ponownie.",
  inactive: "Tego zamówienia nie można już opłacić.",
  attempts: "Wykorzystano limit prób płatności dla tego zamówienia.",
  test_account:
    "Użyj konta testowego z adresem w domenie example.test lub kursavio.test.",
  offline:
    "Symulator jest chwilowo niedostępny. Zamówienie pozostaje w historii.",
};
