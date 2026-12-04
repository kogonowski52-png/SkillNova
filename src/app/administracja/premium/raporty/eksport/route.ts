import { csvCell } from "@/lib/admin/csv";
import { need, list, obj } from "@/lib/admin/data";
import { sameOrigin } from "@/lib/auth/guards";
import { commerceConfig } from "@/lib/commerce/config";
import { productKind, productNames } from "@/lib/commerce/model";

export async function POST() {
  if (!commerceConfig() || !(await sameOrigin()))
    return new Response(null, { status: 403 });
  const { db, mfa } = await need("pricing");
  if (!mfa) return new Response(null, { status: 403 });
  const { data, error } = await db.rpc("offer_sales_report");
  if (!data || error) return new Response(null, { status: 503 });
  const rows = [
    [
      "Rodzaj testowego produktu",
      "Opłacone pozycje",
      "Kwota w groszach",
      "Zwroty pozycji w groszach",
    ],
    ...list(obj(data).items).flatMap((row) => {
      const kind = productKind.safeParse(row.kind);
      return kind.success
        ? [[productNames[kind.data], row.count, row.amount, row.refunds]]
        : [];
    }),
  ];
  return new Response(
    "\uFEFF" +
      rows.map((row) => row.map(csvCell).join(";")).join("\r\n") +
      "\r\n",
    {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition":
          'attachment; filename="kursavio-test-sprzedaz.csv"',
        "cache-control": "private, no-store",
        "x-content-type-options": "nosniff",
      },
    },
  );
}
