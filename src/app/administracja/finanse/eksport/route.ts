import { csvCell } from "@/lib/admin/csv";
import { list } from "@/lib/admin/data";
import { sameOrigin } from "@/lib/auth/guards";
import { financeRead } from "@/lib/commerce/finance";
import { financeLabel } from "@/lib/commerce/finance-model";

export async function POST() {
  if (!(await sameOrigin())) return new Response(null, { status: 403 });
  const data = await financeRead("export");
  if (!Array.isArray(data)) return new Response(null, { status: 403 });
  const rows = [
    [
      "Data",
      "Pozycja",
      "Zamówienie",
      "Rodzaj",
      "Grosze",
      "Narastająco",
      "Źródło testowe",
    ],
    ...list(data).map((row) => [
      row.effective_on,
      row.id,
      row.order_number,
      financeLabel(row.kind),
      row.amount_grosze,
      row.accumulated,
      row.evidence,
    ]),
  ];
  return new Response(
    "\uFEFF" +
      rows.map((row) => row.map(csvCell).join(";")).join("\r\n") +
      "\r\n",
    {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "cache-control": "private, no-store",
        "content-disposition":
          'attachment; filename="kursavio-test-ewidencja.csv"',
        "x-content-type-options": "nosniff",
      },
    },
  );
}
