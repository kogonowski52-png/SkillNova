import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Activity,
  ArrowRight,
  BadgeCheck,
  CircleAlert,
  Clock3,
  Download,
  FlaskConical,
  Layers3,
  RotateCw,
  Search,
  ShoppingBag,
  WalletCards,
} from "lucide-react";
import { Badge, Card, Empty, PageTitle } from "@/components/admin/ui";
import { adminDate, list, num, obj, str, type Query } from "@/lib/admin/data";
import { can } from "@/lib/admin/access";
import { currentPage, salesData, salesFilters } from "@/lib/commerce/admin";
import { retryFulfillment } from "@/lib/commerce/admin-actions";
import {
  fulfillmentLabels,
  gross,
  methodLabels,
  orderSchema,
  statusLabels,
  uuid,
} from "@/lib/commerce/model";
import { SalesStatus } from "./views";

type Filters = ReturnType<typeof salesFilters>;
const reviewLabels: Record<string, string> = {
  payment_mismatch: "Rozbieżność kwoty lub waluty",
  late_payment: "Wpłata po zamknięciu zamówienia",
  duplicate_payment: "Druga potwierdzona wpłata",
  fulfillment_error: "Nie udało się przyznać dostępu",
};
const stateChoices = {
  ...statusLabels,
  review: "Wymaga wyjaśnienia",
  fulfilled: "Zrealizowane",
};
function filterParams(filters: Filters, page?: number) {
  const params = new URLSearchParams(
    Object.entries({ ...filters, page: page ?? filters.page })
      .filter(([, value]) => value !== "")
      .map(([key, value]) => [key, String(value)]),
  );
  return `?${params}`;
}
function SalesNav() {
  return (
    <nav className="sale-nav" aria-label="Nawigacja sprzedaży">
      <Link href="/administracja/sprzedaz">Podsumowanie</Link>
      <Link href="/administracja/zamowienia">Zamówienia</Link>
      <Link href="/administracja/platnosci">Próby płatności</Link>
      <Link href="/administracja/sprzedaz#gotowosc">Gotowość produktów</Link>
    </nav>
  );
}
function TestBanner() {
  return (
    <div className="sale-banner">
      <FlaskConical size={21} />
      <div>
        <strong>Wyłącznie środowisko testowe</strong>
        <p>Kwoty pochodzą z symulatora. Sprzedaż produkcyjna jest wyłączona.</p>
      </div>
    </div>
  );
}
function FiltersForm({
  filters,
  products,
  simple,
}: {
  filters: Filters;
  products?: ReturnType<typeof list>;
  simple?: boolean;
}) {
  return (
    <form className="sale-filters">
      {!simple && (
        <>
          <label>
            Numer lub ID zamówienia
            <input
              name="q"
              defaultValue={filters.q}
              type="search"
              placeholder="TEST-KV-…"
            />
          </label>
          <label>
            Status
            <select name="status" defaultValue={filters.status}>
              <option value="">Wszystkie</option>
              {Object.entries(stateChoices).map(([v, label]) => (
                <option value={v} key={v}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      <label>
        Od
        <input type="date" name="from" defaultValue={filters.from} />
      </label>
      <label>
        Do
        <input type="date" name="to" defaultValue={filters.to} />
      </label>
      {!simple && (
        <label>
          Produkt
          {products?.length ? (
            <select name="product" defaultValue={filters.product}>
              <option value="">Wszystkie</option>
              {products.map((p) => (
                <option key={str(p.product_id)} value={str(p.product_id)}>
                  {str(p.title)}
                </option>
              ))}
            </select>
          ) : (
            <input name="product" defaultValue={filters.product} />
          )}
        </label>
      )}
      <button className="adm-button adm-secondary" type="submit">
        <Search size={16} /> Zastosuj
      </button>
    </form>
  );
}
function Pagination({ filters, total }: { filters: Filters; total: number }) {
  return (
    <nav aria-label="Strony wyników" className="sale-page-nav">
      {filters.page > 1 && (
        <Link href={filterParams(filters, filters.page - 1)}>Poprzednia</Link>
      )}
      <span>
        Strona {filters.page} · Wyniki {total}
      </span>
      {filters.page * 20 < total && (
        <Link href={filterParams(filters, filters.page + 1)}>Następna</Link>
      )}
    </nav>
  );
}

export async function SalesDashboard({ query }: { query: Query }) {
  const [report, readiness] = await Promise.all([
    salesData("report", query),
    salesData("readiness"),
  ]);
  const result = obj(report.data);
  const metrics = [
    ["Utworzone zamówienia", num(result.count), ShoppingBag],
    ["Opłacone zamówienia", num(result.paid), BadgeCheck],
    ["Oczekujące zamówienia", num(result.pending), Clock3],
    ["Nieudane próby", num(result.failed_attempts), Activity],
    ["Pozycje w opłaconych zamówieniach", num(result.units), Layers3],
    ["Wymagają wyjaśnienia", num(result.review), CircleAlert],
  ] as const;
  const amounts = [
    ["Wartość zamówień", result.ordered],
    ["Potwierdzone wpłaty", result.received],
    ["Zrealizowane zamówienia", result.fulfilled],
    ["Średnie opłacone zamówienie", result.average],
    ["Wpłaty do rozliczenia", result.reconcile],
  ] as const;
  return (
    <div className="sale-stack">
      <PageTitle
        title="Sprzedaż"
        kicker="Handel"
        description="Zamówienia, przebieg płatności i gotowość oferty."
      />
      <SalesNav />
      <TestBanner />
      {report.failed ? (
        <Card>
          <Empty>Nie udało się pobrać raportu</Empty>
        </Card>
      ) : report.data ? (
        <>
          <FiltersForm filters={report.filters} simple />
          <div className="sale-metrics">
            {metrics.map(([label, value, Icon]) => (
              <div key={label} className="sale-metric">
                <Icon size={20} />
                <span>{label}</span>
                <strong>{value.toLocaleString("pl-PL")}</strong>
              </div>
            ))}
          </div>
          <Card
            title="Przepływ wartości"
            description="Kwoty symulowane w PLN, z uwzględnieniem powtórnych wpłat."
          >
            <div className="sale-amounts">
              {amounts.map(([label, value]) => (
                <div key={label}>
                  <span>{label}</span>
                  <strong>{gross(num(value))}</strong>
                </div>
              ))}
            </div>
          </Card>
          <div className="sale-double">
            <Card title="Najczęściej kupowane produkty">
              <div className="adm-card-body sale-rows">
                {list(result.products).length ? (
                  list(result.products).map((p) => (
                    <div key={str(p.product_id)}>
                      <span>{str(p.title)}</span>
                      <strong>
                        {num(p.units)} szt. · {gross(num(p.amount))}
                      </strong>
                    </div>
                  ))
                ) : (
                  <p>Brak opłaconych zamówień w tym okresie.</p>
                )}
              </div>
            </Card>
            <Card
              title="Zamówienia według dnia"
              description="Data złożenia w strefie Europe/Warsaw"
            >
              <div className="adm-card-body sale-rows">
                {list(result.periods).length ? (
                  list(result.periods).map((p) => (
                    <div key={str(p.day)}>
                      <span>
                        {str(p.day)} · {num(p.orders)} zam.
                      </span>
                      <strong>{gross(num(p.paid))} opłacone</strong>
                    </div>
                  ))
                ) : (
                  <p>Brak zamówień w tym okresie.</p>
                )}
              </div>
            </Card>
          </div>
        </>
      ) : (
        <Card title="Symulator wyłączony">
          <div className="adm-card-body">
            Pulpit zostanie zasilony po uruchomieniu izolowanego środowiska
            testowego.
          </div>
        </Card>
      )}
      <section id="gotowosc" className="sale-stack">
        <PageTitle
          title="Gotowość pierwszych ofert"
          description="Stan najnowszego wydania kandydatów do niezależnego odbioru."
        />
        <div className="sale-readiness">
          {list(readiness.data).map((p) => {
            const checks = obj(p.checks);
            const names: Record<string, string> = {
              catalog: "Opis oferty",
              cover: "Okładka",
              goals: "Cele",
              requirements: "Wymagania",
              program: "Program",
              lessons: "Lekcje",
              materials: "Materiały",
              handbook: "Podręcznik",
              quizzes: "Quizy",
              exam: "Egzamin",
              certificate: "Certyfikacja",
              seo: "Metadane",
              price: "Cena",
            };
            return (
              <Card
                key={str(p.id)}
                title={str(p.title)}
                description={`${str(p.id)} · wydanie ${str(p.version)}`}
              >
                <div className="adm-card-body sale-ready-body">
                  <div className="adm-inline">
                    <Badge status={p.status} />
                    <Badge status={p.enabled ? "ready" : "planned"}>
                      {p.enabled ? "Produkt aktywny" : "Produkt wyłączony"}
                    </Badge>
                  </div>
                  <dl className="sale-checks">
                    <div>
                      <dt>Wersja katalogu</dt>
                      <dd>{str(p.publishedVersion)}</dd>
                    </div>
                    <div>
                      <dt>Recenzja kursu</dt>
                      <dd>
                        {p.workflow === "approved"
                          ? "Zatwierdzona"
                          : "Oczekuje na niezależny odbiór"}
                      </dd>
                    </div>
                    <div>
                      <dt>Licencje i zgodność oferty</dt>
                      <dd>
                        {obj(p.review).rights === true &&
                        obj(p.review).substantive === true
                          ? "Zatwierdzone w recenzji"
                          : "Do potwierdzenia w recenzji"}
                      </dd>
                    </div>
                    <div>
                      <dt>Cena katalogowa</dt>
                      <dd>
                        {typeof p.price === "number"
                          ? gross(p.price)
                          : "Brak obowiązującej ceny"}
                      </dd>
                    </div>
                    <div>
                      <dt>Projekty</dt>
                      <dd>
                        Zatwierdzone {num(p.projects)} · oczekujące{" "}
                        {num(p.pendingProjects)}
                      </dd>
                    </div>
                    <div>
                      <dt>Materiały i wideo wydania</dt>
                      <dd>
                        {num(p.materials)} udostępnialnych materiałów, w tym{" "}
                        {num(p.videos)} nagrań
                        {!num(p.videos) && " · brak nagrań do udostępnienia"}
                      </dd>
                    </div>
                    <div>
                      <dt>Certyfikat</dt>
                      <dd>
                        {p.certificate
                          ? checks.certificate === true
                            ? "Aktywny program i egzamin do weryfikacji"
                            : "Brak gotowego programu lub egzaminu"
                          : "Poza zakresem programu"}
                      </dd>
                    </div>
                    <div>
                      <dt>Bramka publikacji</dt>
                      <dd>
                        {p.gate
                          ? "Warunki techniczne spełnione"
                          : "Publikacja zablokowana"}
                      </dd>
                    </div>
                  </dl>
                  <p>
                    <strong>Pozostałe warunki</strong>{" "}
                    {Object.entries(names)
                      .filter(([key]) => checks[key] !== true)
                      .map(([, value]) => value)
                      .join(" · ") || "Lista techniczna kompletna"}
                  </p>
                  <Link
                    href={`/administracja/kursy/${str(p.id)}`}
                    className="adm-text-link"
                  >
                    Sprawdź kurs <ArrowRight size={15} />
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export async function SalesOrders({ query }: { query: Query }) {
  const { data, filters, mfa, role } = await salesData("orders", query);
  const result = obj(data);
  return (
    <div className="sale-stack">
      <PageTitle
        title="Zamówienia"
        kicker="Handel"
        description="Wyszukaj zamówienie i sprawdź stan płatności oraz dostępu."
      />
      {can(role, "sales_ops") && <SalesNav />}
      <TestBanner />
      <FiltersForm filters={filters} products={list(result.products)} />
      {can(role, "sales_ops") &&
        (mfa ? (
          <form
            action={`/administracja/zamowienia/eksport${filterParams(filters)}`}
            method="post"
          >
            <button type="submit" className="adm-button adm-secondary">
              <Download size={16} /> Eksportuj do CSV
            </button>
          </form>
        ) : (
          <Link href="/administracja/mfa" className="adm-text-link">
            Potwierdź MFA, aby pobrać CSV
          </Link>
        ))}
      <div className="sale-records">
        {list(result.rows).map((row) => {
          const order = orderSchema.safeParse(row).data;
          if (!order) return null;
          return (
            <article className="sale-record" key={order.id}>
              <div>
                <small>{adminDate(order.createdAt, true)}</small>
                <h2>
                  <Link href={`/administracja/zamowienia/${order.id}`}>
                    {order.number}
                  </Link>
                </h2>
                <p>{order.items.map((item) => item.title).join(" · ")}</p>
              </div>
              <div>
                <SalesStatus order={order} />
                {order.review && <small>{reviewLabels[order.review]}</small>}
              </div>
              <strong>{gross(order.total)}</strong>
              <Link
                className="adm-text-link"
                href={`/administracja/zamowienia/${order.id}`}
              >
                Szczegóły <ArrowRight size={15} />
              </Link>
            </article>
          );
        })}
        {!list(result.rows).length && (
          <Card>
            <Empty>
              {data
                ? "Brak zamówień w tym widoku"
                : "Rejestr testowy jest niedostępny"}
            </Empty>
          </Card>
        )}
      </div>
      <Pagination filters={filters} total={currentPage(data)} />
    </div>
  );
}

export async function SalesPayments({ query }: { query: Query }) {
  const { data, filters } = await salesData("payments", query);
  return (
    <div className="sale-stack">
      <PageTitle
        title="Próby płatności"
        kicker="Handel"
        description="Rejestr prób symulatora, niezależny od statusów zamówień."
      />
      <SalesNav />
      <nav className="sale-nav" aria-label="Narzędzia operatora">
        <Link href="/administracja/platnosci/operator">Centrum operatora</Link>
        <Link href="/administracja/platnosci/limit">Limit działalności</Link>
        <Link href="/administracja/platnosci/gotowosc">Gotowość produkcji</Link>
      </nav>
      <TestBanner />
      <FiltersForm filters={filters} />
      <div className="sale-records">
        {list(obj(data).rows).map((row) => (
          <article className="sale-record" key={str(row.id)}>
            <div>
              <small>{adminDate(row.created_at, true)}</small>
              <h2>{str(row.number)}</h2>
              <p>
                {methodLabels[str(row.method) as keyof typeof methodLabels]} ·
                symulacja
              </p>
            </div>
            <Badge status={row.status}>{statusLabels[str(row.status)]}</Badge>
            <strong>{gross(num(row.amount_grosze))}</strong>
            <Link
              className="adm-text-link"
              href={`/administracja/zamowienia/${str(row.order_id)}#proby`}
            >
              Szczegóły płatności <ArrowRight size={15} />
            </Link>
          </article>
        ))}
        {!list(obj(data).rows).length && (
          <Card>
            <Empty>Brak prób w tym widoku</Empty>
          </Card>
        )}
      </div>
      <Pagination filters={filters} total={currentPage(data)} />
    </div>
  );
}

export async function SalesOrderDetail({ id }: { id: string }) {
  if (!uuid.safeParse(id).success) notFound();
  const { data, role, mfa } = await salesData("detail", {}, id);
  const order = orderSchema.safeParse(data).data;
  if (!order) notFound();
  const row = obj(data);
  const mayRetry =
    can(role, "sales_ops") &&
    order.fulfillment === "needs_review" &&
    list(row.fulfillmentEvents).some((event) => event.outcome === "failed");
  return (
    <div className="sale-stack">
      <PageTitle
        title={order.number}
        kicker="Zamówienie"
        description={`Złożono ${adminDate(order.createdAt, true)}`}
        action={
          <Link
            className="adm-button adm-secondary"
            href="/administracja/zamowienia"
          >
            Wszystkie zamówienia
          </Link>
        }
      />
      <TestBanner />
      <div className="sale-double">
        <Card title="Zamówienie">
          <div className="adm-card-body sale-ready-body">
            <SalesStatus order={order} />
            <strong>{gross(order.total)}</strong>
            {order.review && <p>{reviewLabels[order.review]}</p>}
            {row.email ? (
              <p>
                {str(row.email)}
                {row.buyerId ? (
                  <>
                    {" "}
                    ·{" "}
                    <Link
                      className="adm-text-link"
                      href={`/administracja/uzytkownicy/${str(row.buyerId)}`}
                    >
                      Profil klienta
                    </Link>
                  </>
                ) : null}
              </p>
            ) : null}
            {mayRetry &&
              (mfa ? (
                <form action={retryFulfillment}>
                  <input type="hidden" name="id" value={id} />
                  <button className="adm-button adm-secondary" type="submit">
                    <RotateCw size={16} /> Ponów realizację dostępu
                  </button>
                </form>
              ) : (
                <Link className="adm-text-link" href="/administracja/mfa">
                  Potwierdź MFA, aby ponowić realizację
                </Link>
              ))}
          </div>
        </Card>
        <Card title="Migawka produktów">
          <div className="adm-card-body sale-rows">
            {order.items.map((item) => (
              <div key={item.id}>
                <span>
                  {item.title}
                  <small>
                    {item.courses
                      .map((course) => `${course.id} · ${course.version}`)
                      .join(" / ")}
                  </small>
                </span>
                <strong>{gross(item.amount)}</strong>
              </div>
            ))}
          </div>
        </Card>
      </div>
      <section id="proby">
        <Card title="Próby płatności">
          <div className="adm-card-body sale-rows">
            {list(row.attempts).map((a, i) => (
              <div key={str(a.id) || i}>
                <span>
                  <WalletCards size={16} />{" "}
                  {methodLabels[str(a.method) as keyof typeof methodLabels]} ·{" "}
                  {adminDate(a.createdAt, true)}
                  <small>{str(a.providerSession)}</small>
                </span>
                <strong>
                  {statusLabels[str(a.status)]} · {gross(num(a.amount))}
                </strong>
              </div>
            ))}
            {!list(row.attempts).length && <p>Brak prób.</p>}
          </div>
        </Card>
      </section>
      <div className="sale-double">
        <Card title="Historia stanów">
          <div className="adm-card-body sale-rows">
            {list(row.history).map((h, i) => (
              <div key={i}>
                <span>{adminDate(h.created_at, true)}</span>
                <strong>
                  {statusLabels[str(h.status)]} ·{" "}
                  {fulfillmentLabels[str(h.fulfillment)]}
                </strong>
              </div>
            ))}
          </div>
        </Card>
        <Card title="Realizacja">
          <div className="adm-card-body sale-rows">
            {list(row.fulfillmentEvents).map((h, i) => (
              <div key={i}>
                <span>{adminDate(h.created_at, true)}</span>
                <strong>
                  {
                    (
                      {
                        queued: "Zakolejkowano",
                        granted: "Dostęp przyznany",
                        failed: "Błąd realizacji",
                        retry_requested: "Zlecono ponowienie",
                      } as Record<string, string>
                    )[str(h.outcome)]
                  }
                </strong>
              </div>
            ))}
            {!list(row.fulfillmentEvents).length && (
              <p>Brak zdarzeń realizacji.</p>
            )}
          </div>
        </Card>
      </div>
      {can(role, "sales_ops") && (
        <Card title="Powiadomienia operatora">
          <div className="adm-card-body sale-rows">
            {list(row.events).map((e) => (
              <div key={str(e.event_id)}>
                <span>
                  {adminDate(e.received_at, true)} ·{" "}
                  {statusLabels[str(e.event_type)]}
                  <small>{str(e.event_id)}</small>
                </span>
                <strong>
                  {
                    (
                      {
                        applied: "Przetworzone",
                        mismatch: "Odrzucone",
                        ignored: "Wcześniejszy stan zachowany",
                        late_payment: "Opóźniona wpłata",
                        duplicate_payment: "Nadpłata",
                      } as Record<string, string>
                    )[str(e.outcome)]
                  }
                </strong>
              </div>
            ))}
            {!list(row.events).length && <p>Brak powiadomień.</p>}
          </div>
        </Card>
      )}
    </div>
  );
}
