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
  const [report, funnel] = mfa
    ? await Promise.all([
        db.rpc("analytics_local_report", { days }),
        db.rpc("analytics_local_funnel", { days }),
      ])
    : [null, null];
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
        <Card
          title="Stan pomiaru"
          description="Raport wykorzystuje dane z odseparowanego środowiska."
        >
          <div className="adm-card-body">
            <dl className="adm-details">
              <div>
                <dt>Odbiornik wewnętrzny</dt>
                <dd>
                  {analyticsConfig()
                    ? "Skonfigurowany w laboratorium"
                    : "Wyłączony"}
                </dd>
              </div>
              <div>
                <dt>Google Analytics, Google Ads i Meta</dt>
                <dd>Wyłączone</dd>
              </div>
            </dl>
            <Link className="text-link" href="/administracja/marketing/raporty">
              Raporty kampanii i udokumentowanych kosztów
            </Link>
          </div>
        </Card>
        {!mfa ? (
          <Card title="Dostęp do raportu">
            <p className="adm-card-body">
              Potwierdź dostęp kodem uwierzytelniającym.{" "}
              <Link className="text-link" href="/administracja/mfa">
                Potwierdź dostęp
              </Link>
            </p>
          </Card>
        ) : report?.error || !report?.data ? (
          <ReadProblem />
        ) : (
          <>
            <Card
              title="Okres"
              description="Porównanie z bezpośrednio poprzedzającym okresem o tej samej długości."
            >
              <nav
                className="adm-card-body pill-row"
                aria-label="Okres analityki"
              >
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
            </Card>
            <Card
              title="Etapy ścieżki do zakupu"
              description="Liczby oznaczają zdarzenia. Ruch po zgodzie i zamówienia testowe mają odrębne populacje."
            >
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
                <p className="adm-card-body">
                  Brak zebranych zdarzeń w wybranych okresach.
                </p>
              )}
            </Card>
            <Card
              title="Lejek wizyt ze zgodą"
              description="Wizyta jest liczona raz na etap, gdy zdarzenia nastąpią w kolejności w ciągu tej samej wizyty."
            >
              {funnel?.error || !funnel?.data ? (
                <ReadProblem />
              ) : (
                <dl className="adm-card-body adm-details">
                  {[
                    ["visits", "Wizyty"],
                    ["catalog", "Katalog"],
                    ["item", "Szczegóły kursu"],
                    ["cart", "Koszyk"],
                    ["checkout", "Zamówienie"],
                    ["payment", "Dane płatności"],
                  ].map(([stage, label]) => (
                    <div key={stage}>
                      <dt>{label}</dt>
                      <dd>{num(obj(funnel.data)[stage])}</dd>
                    </div>
                  ))}
                </dl>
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
              <div className="adm-card-body">
                <dl className="adm-details">
                  <div>
                    <dt>Zamówienia bieżące</dt>
                    <dd>{orders}</dd>
                  </div>
                  <div>
                    <dt>Zamówienia w poprzednim okresie</dt>
                    <dd>{num(previous.orders)}</dd>
                  </div>
                  <div>
                    <dt>Wartość brutto po rabatach</dt>
                    <dd>{gross(num(current.gross))}</dd>
                  </div>
                  <div>
                    <dt>Średnie zamówienie</dt>
                    <dd>
                      {orders
                        ? gross(Math.round(num(current.gross) / orders))
                        : "—"}
                    </dd>
                  </div>
                </dl>
                <Link className="text-link" href="/administracja/finanse">
                  Zwroty, korekty i rozrachunki
                </Link>
              </div>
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
