import { csvCell } from "@/lib/admin/csv";
import { getAdmin, list } from "@/lib/admin/data";
import { sameOrigin } from "@/lib/auth/guards";
import { marketingConfig } from "@/lib/marketing/transport";
export async function POST(request: Request) {
  if (!marketingConfig() || !(await sameOrigin()))
    return new Response(null, { status: 403 });
  const admin = await getAdmin();
  if (admin.account.role !== "superadmin" || !admin.mfa)
    return new Response(null, { status: 403 });
  const page = Number((await request.formData()).get("page"));
  const { data, error } = await admin.db.rpc("marketing_admin_write", {
    operation: "export",
    data: {
      page: Number.isSafeInteger(page) ? Math.max(1, Math.min(10000, page)) : 1,
      reason: "Eksport odbiorców do pliku CSV",
    },
  });
  if (error) return new Response(null, { status: 403 });
  const rows = [
    ["Adres testowy", "Status", "Data zapisu"],
    ...list(data).map((row) => [row.email, row.status, row.created_at]),
  ];
  return new Response(
    "\uFEFF" + rows.map((row) => row.map(csvCell).join(";")).join("\r\n"),
    {
      headers: {
        "cache-control": "private, no-store",
        "content-type": "text/csv; charset=utf-8",
        "content-disposition":
          'attachment; filename="kursavio-odbiorcy-testowi.csv"',
        "x-content-type-options": "nosniff",
      },
    },
  );
}
