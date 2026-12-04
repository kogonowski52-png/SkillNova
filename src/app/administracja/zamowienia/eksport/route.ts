import { csvCell } from "@/lib/admin/csv";
import { getAdmin } from "@/lib/admin/data";
import { can } from "@/lib/admin/access";
import { sameOrigin } from "@/lib/auth/guards";
import { salesFilters } from "@/lib/commerce/admin";
import { commerceConfig } from "@/lib/commerce/config";
import { fulfillmentLabels, statusLabels } from "@/lib/commerce/model";

export async function POST(request: Request) {
  if (!commerceConfig()) return new Response(null, { status: 404 });
  if (!(await sameOrigin())) return new Response(null, { status: 403 });
  const { db, mfa, account } = await getAdmin();
  if (!mfa || !can(account.role, "sales_ops"))
    return new Response(null, { status: 403 });
  const filters = salesFilters(
    Object.fromEntries(new URL(request.url).searchParams),
  );
  const { data } = await db.rpc("commerce_admin", {
    section: "export",
    filters,
  });
  if (!Array.isArray(data)) return new Response(null, { status: 429 });
  const columns = [
    "Numer",
    "Data (UTC)",
    "Kwota w groszach",
    "Waluta",
    "Płatność",
    "Realizacja",
    "Kod wyjaśnienia",
    "Środowisko",
  ];
  const rows = data.filter(Array.isArray).map((row) => {
    const [
      number,
      date,
      total,
      currency,
      status,
      fulfillment,
      review,
      environment,
    ] = row;
    return [
      number,
      date,
      total,
      currency,
      statusLabels[String(status)] ?? status,
      fulfillmentLabels[String(fulfillment)] ?? fulfillment,
      review,
      environment,
    ];
  });
  const csv = [columns, ...rows]
    .map((row) => row.map(csvCell).join(";"))
    .join("\r\n");
  return new Response(`\uFEFF${csv}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition":
        'attachment; filename="kursavio-test-zamowienia.csv"',
    },
  });
}
