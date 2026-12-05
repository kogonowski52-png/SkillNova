import {
  accessPolicy,
  fulfillmentLabels,
  gross,
  statusLabels,
  type OrderDetail,
} from "./model";

export function receiptText(order: OrderDetail) {
  return [
    "KURSAVIO · Akademia Kompetencji Online",
    "Potwierdzenie testowe · dokument nieksięgowy",
    "",
    order.number,
    `Data złożenia: ${new Date(order.createdAt).toLocaleString("pl-PL", { timeZone: "Europe/Warsaw" })}`,
    `Płatność: ${statusLabels[order.status]}`,
    `Realizacja: ${fulfillmentLabels[order.fulfillment]}`,
    "",
    ...order.items.flatMap((item) => [
      `${item.title} · ${gross(item.amount)}`,
      (item.discountAmount ?? 0) > 0
        ? `Cena przed rabatem ${gross(item.listAmount ?? item.amount)} · rabat ${gross(item.discountAmount ?? 0)}`
        : "",
      accessPolicy(item.accessDays),
      ...item.courses.map(
        (course) => `  ${course.title} · wersja ${course.version}`,
      ),
    ]),
    ...((order.discountAmount ?? 0) > 0
      ? [`Rabat łącznie ${gross(order.discountAmount ?? 0)}`]
      : []),
    `Razem: ${gross(order.total)} (PLN)`,
    "",
    ...order.documents.flatMap((document) => [
      `${document.title} · ${document.version} · ${document.accepted ? "potwierdzono" : "bez zgody"}`,
      document.body,
      "",
    ]),
    "Symulacja. Żadne środki nie zostały pobrane.",
  ].join("\n");
}
