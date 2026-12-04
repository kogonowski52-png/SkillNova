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
      accessPolicy(item.accessDays),
      ...item.courses.map(
        (course) => `  ${course.title} · wersja ${course.version}`,
      ),
    ]),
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
