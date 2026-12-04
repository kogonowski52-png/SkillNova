import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  ChartNoAxesColumn,
  Clock3,
  Layers3,
} from "lucide-react";
import { Badge, Card, Empty, PageTitle } from "@/components/admin/ui";
import {
  list,
  num,
  obj,
  param,
  str,
  strings,
  need,
  type Query,
  type RecordData,
} from "@/lib/admin/data";
import {
  approveProject,
  searchOfferCourses,
  writeOffer,
} from "@/lib/commerce/offer-actions";
import { commerceConfig } from "@/lib/commerce/config";
import { gross, productKind, productNames } from "@/lib/commerce/model";
import { offerDate, periodStates } from "./account-offers";
import { CoursePicker } from "./course-picker";
import "./admin-offers.css";

type Section = "pakiety" | "sciezki" | "premium";
const headings = {
  pakiety: "Pakiety",
  sciezki: "Ścieżki zawodowe",
  premium: "Biblioteka Premium",
};
const adminPath = (section: Section) =>
  section === "premium"
    ? "/administracja/premium/biblioteka"
    : `/administracja/${section}`;
const pageNumber = (query: Query) =>
  Math.max(1, Math.min(10000, Math.trunc(Number(param(query, "page")) || 1)));
const price = (value: unknown) =>
  typeof value === "number" ? gross(value) : "Brak ceny";
const answers: Record<string, string> = {
  ok: "Zmiana została zapisana w historii.",
  mfa: "Potwierdź drugi składnik przed zmianą.",
  input: "Sprawdź dane, uzasadnienie i aktualną wersję.",
  gate: "Bramka sprzedaży zablokowała zatwierdzenie. Sprawdź kursy, aktualną cenę, konfigurację testową i niezależną recenzję.",
};
function Notice({ query }: { query: Query }) {
  const result = answers[param(query, "wynik")];
  return result ? (
    <p className="adm-banner" role="status">
      {result}
    </p>
  ) : null;
}
function PremiumNav() {
  const pages = [
    ["Biblioteka", "biblioteka", BookOpen],
    ["Okresy dostępu", "dostepy", Clock3],
    ["Raport sprzedaży", "raporty", ChartNoAxesColumn],
  ] as const;
  return (
    <nav className="adm-offer-nav9" aria-label="Kursavio Premium">
      {pages.map(([label, route, Icon]) => (
        <Link
          className="adm-button"
          key={route}
          href={`/administracja/premium/${route}`}
        >
          <Icon size={16} />
          {label}
        </Link>
      ))}
    </nav>
  );
}
function Paged({
  path,
  page,
  total,
  q,
  status,
}: {
  path: string;
  page: number;
  total: number;
  q: string;
  status: string;
}) {
  const href = (index: number) =>
    `${path}?${new URLSearchParams({ page: String(index), q, status })}`;
  if (page === 1 && total <= 12) return null;
  return (
    <nav className="offer-pagination9" aria-label="Strony wyników">
      {page > 1 && (
        <Link className="adm-button" href={href(page - 1)}>
          Poprzednia
        </Link>
      )}
      {page * 12 < total && (
        <Link className="adm-button" href={href(page + 1)}>
          Następna
        </Link>
      )}
    </nav>
  );
}

export async function AdminOffers({
  section,
  query,
}: {
  section: Section;
  query: Query;
}) {
  const { db, mfa } = await need("pricing");
  const q = param(query, "q"),
    status = param(query, "status"),
    page = pageNumber(query);
  const path = adminPath(section);
  const { data, error } = await db.rpc("offer_admin_list", {
    section,
    search: q,
    page_no: page,
    status_filter: status,
  });
  return (
    <>
      <PageTitle
        title={headings[section]}
        kicker="Oferty edukacyjne"
        description="Ceny i gotowość wynikają z PostgreSQL. Każda wersja zachowuje kolejność i warunki programu."
      />
      {section === "premium" && <PremiumNav />}
      <Notice query={query} />
      <Card title="Oferty" description={`${num(obj(data).total)} wyników`}>
        <form className="adm-offer-filter9" action={path}>
          <label className="offer-field9">
            Szukaj{" "}
            <input
              name="q"
              defaultValue={q}
              placeholder="Tytuł lub identyfikator"
            />
          </label>
          <label className="offer-field9">
            Status{" "}
            <select name="status" defaultValue={status}>
              <option value="">Wszystkie</option>
              <option value="draft">Szkice</option>
              <option value="approved">Zatwierdzone</option>
              <option value="archived">Zarchiwizowane</option>
              <option value="unversioned">Bez wersji</option>
            </select>
          </label>
          <button className="adm-button adm-primary" type="submit">
            Pokaż
          </button>
        </form>
        {list(obj(data).rows).map((row) => {
          const versions = list(row.versions),
            latest = versions[0];
          return (
            <article key={str(row.id)} className="adm-offer-row9">
              <div>
                <h3>{str(row.title)}</h3>
                <span>
                  {str(row.id)} · {versions.length} wersji
                </span>
              </div>
              <div>
                <Badge status={latest?.status}>
                  {!latest ? "Brak wersji" : undefined}
                </Badge>
                <p>{latest?.ready ? "Kursy gotowe" : "Wymagany odbiór"}</p>
              </div>
              <div>
                <strong>{price(row.amount)}</strong>
                <p>
                  {row.enabled
                    ? "Produkt aktywny w bazie"
                    : "Produkt wyłączony"}
                </p>
              </div>
              <Link
                className="adm-button"
                href={`${path}/${encodeURIComponent(str(row.id))}`}
              >
                Edytuj ofertę <ArrowRight size={16} />
              </Link>
            </article>
          );
        })}
        {!list(obj(data).rows).length && (
          <Empty>
            {error ? "Odczyt nie powiódł się" : "Brak pasujących ofert"}
          </Empty>
        )}
        <Paged
          path={path}
          page={page}
          total={num(obj(data).total)}
          q={q}
          status={status}
        />
      </Card>
      {section === "sciezki" && commerceConfig() && mfa && (
        <Card
          title="Odbiór projektu uczestnika"
          description="Podaj identyfikator pozycji programu z historii zamówienia i zapisz wynik sprawdzenia."
        >
          <form action={approveProject} className="adm-card-body adm-stack">
            <label className="offer-field9">
              Identyfikator pozycji <input name="item" required />
            </label>
            <label className="offer-field9">
              Uzasadnienie{" "}
              <textarea name="note" minLength={10} required maxLength={1500} />
            </label>
            <button className="adm-button adm-primary" type="submit">
              Potwierdź realizację projektu
            </button>
          </form>
        </Card>
      )}
    </>
  );
}

function PriceSummary({
  entry,
  edition,
}: {
  entry: RecordData;
  edition: RecordData;
}) {
  const valid =
    typeof edition.individualTotal === "number" &&
    num(edition.missingPrices) === 0 &&
    list(edition.members).length > 0;
  const proposed =
    typeof edition.proposed_amount === "number"
      ? edition.proposed_amount
      : null;
  return (
    <dl className="adm-offer-metrics9">
      <div>
        <dt>Cena w cenniku</dt>
        <dd>{price(entry.amount)}</dd>
      </div>
      <div>
        <dt>Kursy kupione osobno</dt>
        <dd>{valid ? price(edition.individualTotal) : "Brak kompletu cen"}</dd>
      </div>
      <div>
        <dt>Proponowana cena robocza</dt>
        <dd>{price(proposed)}</dd>
      </div>
      <div>
        <dt>Osobno minus cena proponowana</dt>
        <dd>
          {valid && proposed !== null
            ? gross(num(edition.individualTotal) - proposed)
            : "—"}
        </dd>
      </div>
    </dl>
  );
}

export async function AdminOfferEditor({
  section,
  id,
  query,
}: {
  section: Section;
  id: string;
  query: Query;
}) {
  const { db, mfa } = await need("pricing");
  const { data } = await db.rpc("offer_admin_product", { target: id });
  const entry = obj(data);
  if (!entry.id || entry.kind !== section) notFound();
  const versions = list(entry.versions);
  const selected =
    versions.find((version) => version.id === param(query, "wydanie")) ??
    versions.find((version) => version.status !== "archived") ??
    versions[0] ??
    {};
  const courses = await searchOfferCourses("", 1);
  const save = writeOffer.bind(null, section, id);
  const seed = list(selected.members).map((item) => ({
    id: str(item.id),
    title: str(item.title),
    assessment: str(item.assessment),
  }));
  const fields = [
    ["title", "Nazwa", str(selected.title, str(entry.title)), 180, 5],
    ["description", "Opis", str(selected.description), 4000, 10],
    ["audience", "Grupa docelowa", str(selected.audience), 600, 3],
    [
      "goals",
      "Cele i kompetencje · jeden na wiersz",
      strings(selected.goals).join("\n"),
      4100,
      3,
    ],
    ["requirements", "Wymagania", str(selected.requirements), 1200, 3],
    ["access", "Warunki dostępu", str(selected.access_terms), 1200, 8],
    [
      "completion",
      "Warunki ukończenia",
      str(selected.completion_terms),
      1200,
      8,
    ],
  ] as const;
  return (
    <>
      <PageTitle
        title={str(entry.title)}
        kicker={headings[section]}
        description="Każdy zapis tworzy następny szkic. Wcześniejsze zamówienia zachowują swój program."
        action={
          <Link className="adm-button" href={adminPath(section)}>
            Wróć do ofert
          </Link>
        }
      />
      <Notice query={query} />
      <Card title="Gotowość i cena" action={<Badge status={selected.status} />}>
        <div className="adm-card-body">
          <PriceSummary entry={entry} edition={selected} />
          <p>
            {selected.ready
              ? "Kursy spełniają bramkę programu."
              : "Co najmniej jeden wymagany kurs czeka na odbiór lub przygotowanie."}
          </p>
          <p>
            {entry.enabled
              ? "Produkt jest aktywny w bazie."
              : "Produkt jest wyłączony w cenniku."}
          </p>
          {!!seed.length && (
            <details>
              <summary>Podgląd programu i warunki</summary>
              <p>{str(selected.description)}</p>
              <p>{str(selected.access_terms)}</p>
              <ol>
                {list(selected.members).map((course) => (
                  <li key={str(course.id)}>
                    {str(course.title)} ·{" "}
                    {course.ready
                      ? "Gotowy"
                      : "Recenzja, licencje lub materiały do sprawdzenia"}{" "}
                    · {price(course.amount)}
                  </li>
                ))}
              </ol>
            </details>
          )}
          {str(entry.slug) && !id.startsWith("draft-offer:") && (
            <Link
              className="adm-text-link"
              href={`/${section}/${str(entry.slug)}`}
            >
              Otwórz publiczną stronę oferty
            </Link>
          )}
        </div>
      </Card>
      <Card
        title="Edytor programu"
        description="Ustaw kolejność i warunki. Brakująca recenzja pozostaje blockerem sprzedaży."
      >
        <form action={save} className="adm-card-body adm-stack">
          <input type="hidden" name="operation" value="draft" />
          <div className="adm-offer-fields9">
            {fields.map(([name, label, value, max, min]) => (
              <label key={name} className="offer-field9">
                {label}
                {name === "title" ? (
                  <input
                    name={name}
                    defaultValue={value}
                    required
                    maxLength={max}
                    minLength={min}
                  />
                ) : (
                  <textarea
                    name={name}
                    defaultValue={value}
                    rows={2}
                    required
                    maxLength={max}
                    minLength={min}
                  />
                )}
              </label>
            ))}
            <label className="offer-field9">
              Proponowana kwota w groszach{" "}
              <input
                name="amount"
                inputMode="numeric"
                pattern="[0-9]{1,8}"
                defaultValue={
                  typeof selected.proposed_amount === "number"
                    ? String(selected.proposed_amount)
                    : ""
                }
              />
            </label>
          </div>
          {section === "sciezki" && (
            <div className="adm-stack">
              <label>
                <input
                  name="certificate"
                  type="checkbox"
                  value="yes"
                  defaultChecked={selected.certificate_program === true}
                />{" "}
                Program certyfikacji ścieżki
              </label>
              <label>
                <input
                  name="project"
                  type="checkbox"
                  value="yes"
                  defaultChecked={selected.project_required === true}
                />{" "}
                Potwierdzenie projektu przez prowadzącego
              </label>
            </div>
          )}
          <CoursePicker
            initial={seed}
            seed={courses}
            path={section === "sciezki"}
          />
          <label className="offer-field9">
            Opis zmian{" "}
            <textarea name="note" required minLength={8} maxLength={1000} />
          </label>
          {mfa ? (
            <button className="adm-button adm-primary" type="submit">
              Zapisz nową wersję roboczą
            </button>
          ) : (
            <Link className="adm-button" href="/administracja/mfa">
              Potwierdź drugi składnik
            </Link>
          )}
        </form>
      </Card>
      <Card title="Historia wersji">
        {versions.map((version) => (
          <div className="adm-offer-row9" key={str(version.id)}>
            <div>
              <Link
                className="adm-text-link"
                href={`?wydanie=${str(version.id)}`}
              >
                Wersja {num(version.edition)}
              </Link>
              <p>{str(version.note)}</p>
            </div>
            <div>
              <Badge status={version.status} />
              <p>
                {offerDate(str(version.approved_at) || str(version.created_at))}
              </p>
            </div>
            {mfa && version.status !== "archived" && (
              <form action={save} className="adm-stack">
                <input type="hidden" name="edition" value={str(version.id)} />
                <label className="offer-field9">
                  Uzasadnienie{" "}
                  <input name="note" required minLength={8} maxLength={1000} />
                </label>
                {commerceConfig() &&
                  id.startsWith("test-commerce-") &&
                  version.status === "draft" && (
                    <button
                      className="adm-button adm-primary"
                      name="operation"
                      value="approve"
                    >
                      Zatwierdź do testu
                    </button>
                  )}
                <button className="adm-button" name="operation" value="archive">
                  Archiwizuj tę wersję
                </button>
              </form>
            )}
          </div>
        ))}
        {!versions.length && <Empty>Brak zapisanych wersji</Empty>}
      </Card>
    </>
  );
}
export async function AdminPremiumPeriods({ query }: { query: Query }) {
  const { db } = await need("access");
  const path = "/administracja/premium/dostepy";
  const page = pageNumber(query),
    q = param(query, "q"),
    status = param(query, "status");
  const result = commerceConfig()
    ? await db.rpc("offer_admin_list", {
        section: "periods",
        search: q,
        status_filter: status,
        page_no: page,
      })
    : null;
  const data = obj(result?.data);
  return (
    <>
      <PageTitle
        title="Okresy Premium"
        kicker="Kursavio Premium"
        description="Sprawdź terminy, źródła dostępu i okresy zakończone po zwrocie."
      />
      <PremiumNav />
      <Card title="Historia i nadchodzące wygaśnięcia">
        <form className="adm-offer-filter9" action={path}>
          <label className="offer-field9">
            Nr zamówienia <input name="q" defaultValue={q} />
          </label>
          <label className="offer-field9">
            Stan{" "}
            <select name="status" defaultValue={status}>
              <option value="">Wszystkie</option>
              {Object.entries(periodStates).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button className="adm-button adm-primary">Pokaż</button>
        </form>
        {list(data.rows).map((row) => (
          <article className="adm-offer-row9" key={str(row.item_id)}>
            <div>
              <h3>Premium {num(row.days)} dni</h3>
              <span>
                {row.renewed ? "Ręczne przedłużenie" : "Pierwszy okres"}
              </span>
            </div>
            <div>
              <Badge status={row.state}>{periodStates[str(row.state)]}</Badge>
              <p>{num(row.sources)} źródeł kursów</p>
            </div>
            <div>
              <strong>{offerDate(str(row.starts_at))}</strong>
              <p>do {offerDate(str(row.ends_at))}</p>
            </div>
            <Link
              className="adm-text-link"
              href={`/administracja/zamowienia/${str(row.order_id)}`}
            >
              {str(row.number)}
            </Link>
          </article>
        ))}
        {!list(data.rows).length && <Empty>Brak okresów w tym widoku</Empty>}
        <Paged
          path={path}
          page={page}
          total={num(data.total)}
          q={q}
          status={status}
        />
      </Card>
    </>
  );
}
export async function OfferSales() {
  const { db, mfa } = await need("pricing");
  const result = commerceConfig() ? await db.rpc("offer_sales_report") : null;
  const data = obj(result?.data),
    periods = obj(data.periods),
    items = list(data.items);
  const max = Math.max(1, ...items.map((item) => num(item.amount)));
  return (
    <>
      <PageTitle
        title="Sprzedaż według rodzaju produktu"
        kicker="Rozliczenia testowe"
        description="Zestawienie jednorazowych zakupów i potwierdzonych rozliczeń w PostgreSQL."
      />
      <PremiumNav />
      {items.length ? (
        <>
          <Card title="Wpłaty i rozliczenia">
            <dl className="adm-card-body adm-offer-metrics9">
              {[
                ["Potwierdzone wpłaty", "payments"],
                ["Zwroty", "refunds"],
                ["Nadpłaty", "overpayments"],
                ["Wypłaty operatora", "settlements"],
                ["Średnie opłacone zamówienie", "average"],
              ].map(([label, key]) => (
                <div key={key}>
                  <dt>{label}</dt>
                  <dd>{gross(num(data[key]))}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <Card
            title="Sprzedane pozycje i zwroty"
            action={
              mfa && (
                <form
                  action="/administracja/premium/raporty/eksport"
                  method="post"
                >
                  <button className="adm-button">Pobierz CSV</button>
                </form>
              )
            }
          >
            {items.map((item) => {
              const kind = productKind.safeParse(item.kind);
              if (!kind.success) return null;
              return (
                <div
                  className="adm-offer-row9 adm-offer-chart9"
                  key={kind.data}
                >
                  <strong>{productNames[kind.data]}</strong>
                  <meter
                    min={0}
                    max={max}
                    value={num(item.amount)}
                    aria-label={productNames[kind.data]}
                  />
                  <span>
                    {num(item.count)} pozycji · {gross(num(item.amount))}
                  </span>
                  <span>Zwroty pozycji {gross(num(item.refunds))}</span>
                </div>
              );
            })}
          </Card>
          <Card title="Premium w czasie">
            <dl className="adm-card-body adm-offer-metrics9">
              {[
                ["Aktywne", "active"],
                ["Zaplanowane", "scheduled"],
                ["Wygasłe", "expired"],
                ["Po zwrocie", "revoked"],
                ["Ręczne przedłużenia", "renewals"],
              ].map(([label, key]) => (
                <div key={key}>
                  <dt>{label}</dt>
                  <dd>{num(periods[key])}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </>
      ) : (
        <Card>
          <Empty>Raport dostępny w izolowanym środowisku testowym</Empty>
        </Card>
      )}
    </>
  );
}
export async function PremiumAdminHome() {
  await need("pricing");
  return (
    <>
      <PageTitle
        title="Kursavio Premium"
        kicker="Oferty edukacyjne"
        description="Zatwierdzone wersje biblioteki, okresy 30 i 365 dni oraz sprzedaż testowa."
      />
      <PremiumNav />
      <Card title="Zasady realizacji">
        <div className="adm-card-body">
          <Layers3 size={24} />
          <p>
            Każdy okres wynika z oddzielnego opłaconego zamówienia. Ceny
            zmienisz w istniejącym cenniku.
          </p>
          <Link className="adm-text-link" href="/administracja/cennik">
            Otwórz cennik
          </Link>
        </div>
      </Card>
    </>
  );
}
