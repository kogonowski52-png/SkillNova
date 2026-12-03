import { csvCell } from "@/lib/admin/csv";
import { can } from "@/lib/admin/access";
import { getAccount } from "@/lib/auth/session";
import { allowAttempt } from "@/lib/auth/guards";
import { list, num, obj } from "@/lib/admin/data";
import { authDatabase } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const [account, db] = await Promise.all([getAccount(), authDatabase()]);
  if (!account || !db || !can(account.role, "pricing"))
    return new Response(null, { status: 404 });
  if (!(await allowAttempt("admin-csv", account.id, 6)))
    return new Response(null, { status: 429 });
  const search = new URL(request.url).searchParams;
  const filters = Object.fromEntries(
    ["q", "category", "level", "status", "workflow", "sort"].map((key) => [
      key,
      search.get(key)?.slice(0, 120) ?? "",
    ]),
  );
  const size = 500;
  const first = await db.rpc("admin_catalog", {
    section: "courses",
    filters: { ...filters, size, page: 1 },
  });
  if (first.error)
    return new Response("Nie udało się przygotować eksportu.", { status: 503 });
  const result = obj(first.data);
  const pages = Math.ceil(num(result.total) / size);
  if (pages > 25)
    return new Response(
      "Zawęź kryteria eksportu do maksymalnie 12 500 kursów.",
      { status: 400 },
    );
  const names = [
    "id",
    "title",
    "slug",
    "category_name",
    "level",
    "price",
    "version",
    "module_count",
    "real_lessons",
    "publication",
    "workflow",
    "updated_at",
  ];
  const cols = [
    "ID",
    "Tytuł",
    "Slug",
    "Kategoria",
    "Poziom",
    "Cena w groszach",
    "Wersja",
    "Moduły",
    "Rzeczywiste lekcje",
    "Publikacja",
    "Recenzja",
    "Aktualizacja",
  ];
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        controller.enqueue(
          encoder.encode("\uFEFF" + cols.map(csvCell).join(";") + "\r\n"),
        );
        let current = list(result.rows);
        for (let page = 1; page <= Math.max(1, pages); page++) {
          if (page > 1) {
            const next = await db.rpc("admin_catalog", {
              section: "courses",
              filters: { ...filters, size, page },
            });
            if (next.error) throw new Error("Export failed");
            current = list(obj(next.data).rows);
          }
          if (current.length)
            controller.enqueue(
              encoder.encode(
                current
                  .map((row) => names.map((key) => csvCell(row[key])).join(";"))
                  .join("\r\n") + "\r\n",
              ),
            );
        }
        controller.close();
      } catch (error) {
        controller.error(error);
      }
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="kursavio-katalog.csv"',
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
