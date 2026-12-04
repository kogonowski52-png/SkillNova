import { gross } from "./model";
import type { PaymentRefundRequest } from "@/domain/providers";

export const limitSource =
  "https://biznes.gov.pl/pl/firma/zakladanie-firmy/chce-wiedziec-jak-zalozyc-wlasna-firme/dzialalnosc-nierejestrowa-oraz-inne-sytuacje-w-ktorych-nie-trzeba-rejestrowac-firmy";
export function recordedLimitSource(source: unknown) {
  return source ===
    "https://podatki.gov.pl/poradniki-i-informatory/dzialalnosc-nierejestrowana" ||
    source ===
      "https://www.podatki.gov.pl/poradniki-i-informatory/dzialalnosc-nierejestrowana"
    ? source
    : limitSource;
}
export const reportingLabels = {
  accrued: "Przychód należny z Kursavio",
  other_accrued: "Przychód należny z innego źródła",
  accrued_correction: "Korekta przychodu należnego",
  fee: "Prowizja",
  refund: "Zwrot testowy",
  payout: "Wypłata testowa",
};
export function enteredGrosze(input: unknown) {
  const match =
    typeof input === "string" &&
    /^([0-9]{1,7})(?:[,.]([0-9]{1,2}))?$/.exec(input.trim());
  if (!match) return null;
  const value = Number(
    BigInt(match[1]) * 100n + BigInt((match[2] ?? "").padEnd(2, "0")),
  );
  return value > 0 && value <= 100000000 ? value : null;
}
export function signedGross(value: number) {
  return value < 0 ? `−${gross(-value)}` : gross(value);
}

export function refundCapacity(
  payment: { paid: number; completed: number; pending: number },
  proposal: PaymentRefundRequest,
) {
  const numbers = [
    payment.paid,
    payment.completed,
    payment.pending,
    proposal.amount,
  ];
  if (
    !numbers.every((value) => Number.isSafeInteger(value) && value >= 0) ||
    proposal.amount === 0 ||
    proposal.currency !== "PLN"
  )
    return null;
  const reserved = payment.completed + payment.pending;
  if (!Number.isSafeInteger(reserved) || reserved > payment.paid) return null;
  const remaining = payment.paid - reserved;
  return proposal.amount <= remaining
    ? { remaining, afterProposal: remaining - proposal.amount }
    : null;
}
