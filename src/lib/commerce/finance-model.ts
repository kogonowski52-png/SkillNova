import { z } from "zod";

export const claimKinds = {
  complaint: "Reklamacja treści lub usługi",
  withdrawal: "Oświadczenie o odstąpieniu",
  payment: "Problem z płatnością",
  duplicate: "Podwójna wpłata",
  document: "Wniosek o dokument",
  refund: "Wniosek o zwrot",
};

export const expenseCategories = {
  hosting: "Hosting",
  domain: "Domena",
  marketing: "Reklama",
  fee: "Prowizja",
  software: "Oprogramowanie",
  materials: "Materiały",
  license: "Licencja",
  review: "Recenzja",
  other: "Pozostałe",
};

export const financeLabels: Record<string, string> = {
  requested: "Wniosek do oceny",
  review: "W ocenie",
  approved: "Zatwierdzony",
  queued: "Zakolejkowany",
  sent: "Przekazany do realizacji",
  pending: "Oczekuje na potwierdzenie",
  uncertain: "Wynik niejednoznaczny",
  needs_review: "Wymaga wyjaśnienia",
  completed: "Zrealizowany testowo",
  rejected: "Odrzucony",
  failed: "Nieudany",
  open: "Otwarta",
  answered: "Odpowiedziano",
  closed: "Zamknięta",
  received: "Treść zgłoszenia",
  message: "Wiadomość klienta",
  reply: "Odpowiedź obsługi",
  draft: "Szkic wewnętrzny",
  assignment: "Przypisanie",
  applied: "Wpłata główna",
  late_payment: "Spóźniona wpłata",
  duplicate_payment: "Nadpłata",
  different_payment: "Odrębna wpłata",
  matched: "Dopasowano",
  missing: "Brak transakcji",
  amount: "Rozbieżność kwoty",
  manual: "Do ręcznego wyjaśnienia",
  duplicate: "Powtórzony wpis",
  payment: "Wpłata",
  refund: "Zwrot",
  fee: "Prowizja",
  payout: "Wypłata",
  correction: "Korekta",
  accrued: "Przychód należny",
  outside: "Inne źródło",
  portal: "Panel klienta",
  email: "E-mail",
  phone: "Telefon",
  letter: "List",
  other: "Inny kanał",
};

export const documentKinds = {
  order: "Potwierdzenie złożenia zamówienia",
  contract: "Potwierdzenie zawarcia umowy",
  payment: "Potwierdzenie płatności",
  refund: "Potwierdzenie zwrotu",
  bill_sample: "Wzór rachunku",
  invoice_sample: "Wzór faktury",
  correction: "Dokument korygujący",
};

export function financeLabel(value: unknown) {
  return typeof value === "string" ? (financeLabels[value] ?? value) : "—";
}

export function financeCents(raw: string) {
  const part = /^(-?)([0-9]{1,9})(?:[,.]([0-9]{1,2}))?$/.exec(raw.trim());
  if (!part) return null;
  const amount =
    (BigInt(part[2]) * 100n + BigInt((part[3] ?? "").padEnd(2, "0"))) *
    (part[1] ? -1n : 1n);
  return amount >= -25769803764n && amount <= 25769803764n
    ? Number(amount)
    : null;
}

const settlementKind = z.enum([
  "payment",
  "refund",
  "fee",
  "payout",
  "correction",
]);
const csvDate = /^\d{4}-\d{2}-\d{2}$/;

export function parseTestSettlement(csv: string) {
  const [header, ...lines] = csv
    .trim()
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/);
  if (
    header !== "rodzaj;referencja;kwota_grosze;data" ||
    !lines.length ||
    lines.length > 200
  )
    return null;
  const keys = new Set<string>();
  const result = [];
  for (const raw of lines) {
    const [kindField, reference, cents, date, ...extra] = raw.trim().split(";");
    const kind = settlementKind.safeParse(kindField).data;
    if (
      extra.length ||
      !kind ||
      !/^[A-Za-z0-9._:/-]{1,128}$/.test(reference ?? "") ||
      !/^-?\d{1,11}$/.test(cents ?? "") ||
      !csvDate.test(date ?? "")
    )
      return null;
    const amount = Number(cents);
    const day = new Date(date + "T00:00:00Z");
    if (
      !Number.isFinite(day.valueOf()) ||
      day.toISOString().slice(0, 10) !== date ||
      date < "2020-01-01" ||
      date > "2100-12-31"
    )
      return null;
    if (
      !amount ||
      Math.abs(amount) > 25769803764 ||
      (kind !== "correction" && amount < 0)
    )
      return null;
    const key = kind + ":" + reference;
    if (keys.has(key)) return null;
    keys.add(key);
    result.push({ kind, reference, amount, date });
  }
  return result;
}

export const financialDocument = z.object({
  id: z.uuid(),
  number: z.number().int().positive(),
  kind: z.enum([
    "order",
    "contract",
    "payment",
    "refund",
    "bill_sample",
    "invoice_sample",
    "correction",
  ]),
  version: z.literal(1),
  issued_at: z.iso.datetime({ offset: true }),
  snapshot: z.object({
    order: z.string(),
    total: z.number().int(),
    currency: z.literal("PLN"),
    seller: z.string(),
    buyer: z.string().nullable(),
    sellerNote: z.string().nullable(),
    customerType: z.enum(["consumer", "business"]),
    items: z.array(z.object({ title: z.string(), amount: z.number().int() })),
    terms: z.array(
      z.object({
        title: z.string(),
        version: z.string(),
        body: z.string(),
        accepted: z.boolean(),
      }),
    ),
    original: z.number().int().nullable(),
    reason: z.string().nullable(),
  }),
});

export type FinancialDocument = z.infer<typeof financialDocument>;
export const testDocumentMark =
  "DOKUMENT TESTOWY – NIE STANOWI DOWODU KSIĘGOWEGO";
