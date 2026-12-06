import Link from "next/link";
import { need, list, obj, num, str, param, type Query } from "@/lib/admin/data";
import { gross } from "@/lib/commerce/model";
import { analyticsConfig } from "@/lib/marketing/analytics-server";
import { Card, PageTitle, ReadProblem, Table } from "./ui";

const activity = [
  ["page_view", "Wyświetlenia publicznych stron"],
  ["view_item_list", "Otwarcia katalogu"],
  ["view_item", "Otwarcia programów kursów"],
  ["view_cart", "Otwarcia koszyka"],
  ["add_to_cart", "Dodania do koszyka"],
  ["remove_from_cart", "Usunięcia z koszyka"],
  ["begin_checkout", "Otwarcia formularza zamówienia"],
] as const;

export async function AnalyticsCenter({ query }: { query: Query }) {
  const { db, mfa } = await need("pricing");
  const requested = Number(param(query, "dni", "30"));
  const days = [7, 30, 90].includes(requested) ? requested : 30;
  const report = mfa ? await db.rpc("analytics_local_report", { days }) : null;
  const result = obj(report?.data);
  const current = obj(result.current);
  const previous = obj(result.previous);
  const counts = obj(current.activity);
  const past = obj(previous.activity);
  const orders = num(current.orders);
  return (
    <>
      <PageTitle
        title="Analityka"
        kicker="Marketing i sprzedaż"
        description="Aktywność po zgodzie oraz potwierdzona sprzedaż w laboratorium."
      />
      <div className="adm-stack">
        <Card title="Stan pomiaru">
          <p>
            Wewnętrzny odbiornik testowy:{" "}
            {analyticsConfig() ? "skonfigurowany" : "wyłączony"}.
          </p>
          <p>
            Google Analytics, Google Ads i Meta są wyłączone. Raport obejmuje
            wyłącznie dane lokalne.
          </p>
          <p>
            <Link href="/administracja/marketing/raporty">
              Raporty kampanii i udokumentowanych kosztów
            </Link>
          </p>
        </Card>
        {!mfa ? (
          <Card title="Dostęp do raportu">
            <p>
              Potwierdź dostęp kodem uwierzytelniającym.{" "}
              <Link href="/administracja/mfa">Potwierdź dostęp</Link>
            </p>
          </Card>
        ) : report?.error || !report?.data ? (
          <ReadProblem />
        ) : (
          <>
            <Card title="Okres">
              <nav className="pill-row" aria-label="Okres analityki">
                {[7, 30, 90].map((period) => (
                  <Link
                    className="pill"
                    aria-current={period === days ? "page" : undefined}
                    key={period}
                    href={`/administracja/analityka?dni=${period}`}
                  >
                    {period} dni
                  </Link>
                ))}
              </nav>
              <p>
                Porównanie z bezpośrednio poprzedzającym okresem o tej samej
                długości.
              </p>
            </Card>
            <Card title="Etapy ścieżki do zakupu">
              <p>
                Liczby oznaczają zdarzenia. W tym raporcie ruch po zgodzie i
                zamówienia testowe mają odrębne populacje.
              </p>
              {Object.keys(counts).length || Object.keys(past).length ? (
                <Table
                  caption="Zdarzenia po zgodzie"
                  rows={activity.map(([event, title]) => ({ event, title }))}
                  keyOf={(row) => str(row.event)}
                  columns={[
                    { title: "Działanie", cell: (row) => str(row.title) },
                    {
                      title: "Bieżący okres",
                      cell: (row) => num(counts[str(row.event)]),
                    },
                    {
                      title: "Poprzedni okres",
                      cell: (row) => num(past[str(row.event)]),
                    },
                  ]}
                />
              ) : (
                <p>Brak zebranych zdarzeń w wybranych okresach.</p>
              )}
            </Card>
            <Card title="Popularne strony">
              <Table
                caption="Strony według wyświetleń"
                rows={list(current.pages)}
                keyOf={(row) => str(row.path)}
                columns={[
                  { title: "Strona", cell: (row) => str(row.path) },
                  { title: "Wyświetlenia", cell: (row) => num(row.total) },
                ]}
              />
            </Card>
            <Card title="Potwierdzona sprzedaż testowa">
              <p>
                Zamówienia: {orders}. Poprzedni okres: {num(previous.orders)}.
              </p>
              <p>
                Wartość brutto zamówień po rabatach: {gross(num(current.gross))}
                . Średnie zamówienie:{" "}
                {orders ? gross(Math.round(num(current.gross) / orders)) : "—"}.
              </p>
              <p>
                <Link href="/administracja/finanse">
                  Zwroty, korekty i rozrachunki
                </Link>
              </p>
              <Table
                caption="Produkty w potwierdzonych zamówieniach"
                rows={list(current.products)}
                keyOf={(row) => str(row.product)}
                columns={[
                  { title: "Produkt", cell: (row) => str(row.product) },
                  { title: "Zamówienia", cell: (row) => num(row.total) },
                ]}
              />
            </Card>
          </>
        )}
      </div>
    </>
  );
}
