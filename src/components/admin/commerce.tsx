import Link from "next/link";
import {
  ArrowUpRight,
  Boxes,
  CircleDollarSign,
  ExternalLink,
} from "lucide-react";
import { categories as originalCategories } from "@/data/categories";
import { priceLabel } from "@/domain/course";
import { adminHref } from "@/lib/admin/access";
import {
  adminDate,
  list,
  need,
  num,
  obj,
  param,
  queryFilters,
  readAdmin,
  str,
  strings,
  type Query,
  type RecordData,
} from "@/lib/admin/data";
import { AdminForm, Area, Check, Drawer, Field, Hidden, Select } from "./forms";
import {
  Badge,
  Card,
  Empty,
  Filters,
  LinkButton,
  PageNav,
  PageTitle,
  ReadProblem,
  Table,
  withQuery,
} from "./ui";

const icons = originalCategories.map((row) => [row.icon, row.short] as const);
function CategoryForm({ row }: { row: RecordData }) {
  const present = typeof row.id === "string";
  const seo = obj(row.seo);
  return (
    <AdminForm
      mode="category"
      label={present ? "Zapisz kategorię" : "Dodaj kategorię"}
    >
      <Hidden
        values={{
          revision: num(row.admin_revision),
          ...(present ? { id: str(row.id) } : {}),
        }}
      />
      {!present && <Field name="id" label="Slug" required />}
      <Field name="title" label="Nazwa" value={str(row.name)} required />
      <Field
        name="short"
        label="Krótka nazwa"
        value={str(row.short)}
        required
      />
      <Field
        name="position"
        label="Pozycja"
        type="number"
        min={0}
        value={num(row.position)}
        required
      />
      <Select
        name="icon"
        label="Ikona"
        options={icons}
        value={str(row.icon, "sparkles")}
      />
      <Field
        name="color"
        label="Kolor akcentu"
        type="color"
        value={str(row.color, "#6550d6")}
      />
      <Field
        name="tint"
        label="Kolor tła"
        type="color"
        value={str(row.tint, "#eeebff")}
      />
      <Field
        name="image"
        label="Grafika w /images/"
        value={str(row.image)}
        placeholder="/images/hero.webp"
        maxLength={300}
      />
      <Area
        name="description"
        label="Opis"
        value={str(row.description)}
        maxLength={1600}
      />
      <Area
        name="subjects"
        label="Podkategorie"
        value={strings(row.subjects).join("\n")}
        hint="Po jednej w wierszu. Używane nazwy zostają w katalogu do czasu przeniesienia kursów."
      />
      <Field name="seo_title" label="Meta title" value={str(seo.title)} />
      <Field
        name="seo_description"
        label="Meta description"
        value={str(seo.description)}
        maxLength={400}
      />
      <Hidden values={{ visible: "false" }} />
      <Check
        name="visible"
        label="Pokaż w publicznym katalogu"
        checked={row.visible === true}
      />
      {present && (
        <Field
          name="reason"
          label="Powód ukrycia kategorii"
          hint="Wymagany przy wycofaniu widocznej kategorii."
          maxLength={600}
        />
      )}
    </AdminForm>
  );
}
export async function Categories() {
  await need("academy");
  const result = await readAdmin("admin_catalog", "categories");
  return (
    <>
      <PageTitle
        title="Kategorie"
        kicker="Akademia"
        description="Grupy tematyczne i kolejność nawigacji."
        action={
          <Drawer title="Nowa kategoria" button="Dodaj kategorię">
            <CategoryForm row={{}} />
          </Drawer>
        }
      />
      <Card>
        {result.failed ? (
          <ReadProblem />
        ) : (
          <Table
            caption="Kategorie kursów"
            rows={list(result.data)}
            keyOf={(row) => str(row.id)}
            columns={[
              {
                title: "Kategoria",
                cell: (row) => (
                  <div className="adm-inline">
                    <i
                      className="adm-category-dot"
                      style={{ background: str(row.color, "#6550d6") }}
                    />
                    <div>
                      <b>{str(row.name)}</b>
                      <small>{str(row.id)}</small>
                    </div>
                  </div>
                ),
              },
              {
                title: "Podkategorie",
                cell: (row) => strings(row.subjects).join(", "),
              },
              { title: "Kursy", cell: (row) => num(row.courses) },
              { title: "Pozycja", cell: (row) => num(row.position) },
              {
                title: "Widoczność",
                cell: (row) => (
                  <Badge status={row.visible ? "published" : "draft"}>
                    {row.visible ? "Widoczna" : "Ukryta"}
                  </Badge>
                ),
              },
              {
                title: "Operacje",
                cell: (row) => (
                  <Drawer title={str(row.name)} button="Edytuj">
                    <CategoryForm row={row} />
                  </Drawer>
                ),
              },
            ]}
          />
        )}
      </Card>
    </>
  );
}

export async function Pricing({ query }: { query: Query }) {
  const { mfa } = await need("pricing");
  const result = await readAdmin(
    "admin_catalog",
    "pricing",
    queryFilters(query, ["q"]),
  );
  const page = obj(result.data),
    path = adminHref("cennik"),
    product = param(query, "produkt");
  const history = product
    ? (await readAdmin("admin_catalog", "price_history", { id: product })).data
    : null;
  return (
    <>
      <PageTitle
        title="Cennik"
        kicker="Handel"
        description="Ceny kursów, pakietów, ścieżek i Premium w PLN. Zmiana cennika zachowuje historię okresów obowiązywania."
      />
      <div className="adm-stack">
        <Card>
          <Filters path={path} query={query} search="Szukaj produktu" />
          {result.failed ? (
            <ReadProblem />
          ) : (
            <Table
              caption="Cennik produktów"
              rows={list(page.rows)}
              keyOf={(row) => str(row.id)}
              columns={[
                {
                  title: "Produkt",
                  cell: (row) => (
                    <>
                      <b>{str(row.title)}</b>
                      <small>{str(row.id)}</small>
                    </>
                  ),
                },
                {
                  title: "Aktualna cena",
                  cell: (row) =>
                    typeof row.amount_grosze === "number"
                      ? priceLabel(row.amount_grosze)
                      : "Brak ceny",
                },
                {
                  title: "Najniższa z 30 dni",
                  cell: (row) =>
                    typeof row.minimum_30d === "number"
                      ? priceLabel(row.minimum_30d)
                      : "Brak historii",
                },
                {
                  title: "Obowiązuje od",
                  cell: (row) => adminDate(row.starts_at, true),
                },
                {
                  title: "Operacje",
                  cell: (row) => (
                    <div className="adm-inline">
                      <Link
                        className="adm-text-link"
                        href={withQuery(path, query, { produkt: str(row.id) })}
                      >
                        Historia
                      </Link>
                      <Drawer
                        title={`Cena · ${str(row.title)}`}
                        button="Zmień cenę"
                      >
                        <AdminForm
                          mode="price"
                          label="Zapisz nową cenę"
                          critical
                          mfa={mfa}
                        >
                          <Hidden
                            values={{
                              id: str(row.id),
                              price_id: num(row.price_id),
                            }}
                          />
                          <Field
                            name="amount"
                            label="Kwota w złotych"
                            value={
                              typeof row.amount_grosze === "number"
                                ? (row.amount_grosze / 100)
                                    .toFixed(2)
                                    .replace(".", ",")
                                : ""
                            }
                            required
                          />
                          <Area
                            name="reason"
                            label="Uzasadnienie zmiany"
                            required
                            maxLength={600}
                          />
                        </AdminForm>
                      </Drawer>
                    </div>
                  ),
                },
              ]}
            />
          )}
          <PageNav data={page} query={query} path={path} />
        </Card>
        {product && (
          <Card title={`Historia ceny · ${product}`}>
            <Table
              rows={list(history)}
              caption="Historia obowiązywania cen"
              keyOf={(row) => num(row.id)}
              columns={[
                {
                  title: "Kwota",
                  cell: (row) => priceLabel(num(row.amount_grosze)),
                },
                { title: "Od", cell: (row) => adminDate(row.starts_at, true) },
                {
                  title: "Do",
                  cell: (row) =>
                    row.ends_at ? adminDate(row.ends_at, true) : "Obowiązuje",
                },
              ]}
            />
          </Card>
        )}
      </div>
    </>
  );
}

export async function Offers({ kind }: { kind: "pakiety" | "sciezki" }) {
  const { mfa } = await need("pricing");
  const result = await readAdmin("admin_catalog", "offers", { kind });
  return (
    <>
      <PageTitle
        title={kind === "pakiety" ? "Pakiety" : "Ścieżki zawodowe"}
        kicker="Handel"
        description="Zarządzaj ofertą i kolejnością kursów. Gotowość wynika ze stanu wszystkich składowych."
      />
      {result.failed ? (
        <ReadProblem />
      ) : (
        <div className="adm-offers">
          {list(result.data).length ? (
            list(result.data).map((row) => {
              const courses = list(row.courses),
                published = courses.filter(
                  (course) => course.status === "published",
                ).length;
              const seo = obj(row.seo);
              return (
                <Card
                  key={str(row.slug)}
                  title={str(row.title)}
                  action={<Boxes size={18} />}
                  description={str(row.slug)}
                >
                  <div className="adm-card-body adm-stack">
                    <div className="adm-inline">
                      <Badge
                        status={
                          published > 0 && published === courses.length
                            ? "ready"
                            : "planned"
                        }
                      >
                        {published}/{courses.length} opublikowanych
                      </Badge>
                      <b>
                        {typeof row.price === "number"
                          ? priceLabel(row.price)
                          : "Brak ceny"}
                      </b>
                    </div>
                    <div className="adm-progress">
                      <span
                        style={{
                          width: `${(published * 100) / Math.max(1, courses.length)}%`,
                        }}
                      />
                    </div>
                    <ul className="adm-offer-course">
                      {courses.map((course) => (
                        <li key={str(course.id)}>
                          <Link
                            className="adm-text-link"
                            href={adminHref(`kursy/${str(course.id)}`)}
                          >
                            {str(course.title)}
                          </Link>
                          <Badge status={course.status} />
                        </li>
                      ))}
                    </ul>
                    <div className="adm-inline">
                      <Drawer button="Edytuj ofertę" title={str(row.title)}>
                        <AdminForm
                          mode="offer"
                          label="Zapisz ofertę"
                          critical
                          mfa={mfa}
                        >
                          <Hidden
                            values={{
                              id: str(row.slug),
                              kind,
                              revision: num(row.admin_revision),
                            }}
                          />
                          <Field
                            name="title"
                            label="Nazwa"
                            value={str(row.title)}
                            required
                          />
                          <Field
                            name="image"
                            label="Grafika w /images/"
                            value={str(row.image)}
                            maxLength={300}
                          />
                          <Area
                            name="description"
                            label="Opis"
                            value={str(row.description)}
                            maxLength={6000}
                          />
                          <Area
                            name="skills"
                            label="Cele edukacyjne"
                            value={strings(row.skills).join("\n")}
                          />
                          <Area
                            name="courses"
                            label="Kursy w kolejności programu"
                            hint="Wpisz identyfikatory SN, po jednym w wierszu."
                            value={courses
                              .map((course) => str(course.id))
                              .join("\n")}
                          />
                          <Field
                            name="seo_title"
                            label="Meta title"
                            value={str(seo.title)}
                          />
                          <Field
                            name="seo_description"
                            label="Meta description"
                            value={str(seo.description)}
                            maxLength={400}
                          />
                          <Field
                            name="reason"
                            label="Uzasadnienie"
                            required
                            maxLength={600}
                          />
                        </AdminForm>
                      </Drawer>
                      <LinkButton
                        href={withQuery(
                          adminHref("cennik"),
                          {},
                          { q: str(row.product) },
                        )}
                        secondary
                      >
                        <CircleDollarSign size={16} /> Cena
                      </LinkButton>
                      <LinkButton href={`/${kind}/${str(row.slug)}`} secondary>
                        <ArrowUpRight size={15} /> Podgląd
                      </LinkButton>
                    </div>
                  </div>
                </Card>
              );
            })
          ) : (
            <Empty />
          )}
        </div>
      )}
    </>
  );
}

export async function Sales() {
  await need("pricing");
  return (
    <>
      <PageTitle
        title="Sprzedaż"
        kicker="Handel"
        description="Zamówienia i płatności będą dostępne po wdrożeniu integracji operatora."
      />
      <Card
        title="Przygotowanie do sprzedaży"
        description="Konfiguracja oferty jest dostępna w katalogu, cenniku i pakietach."
      >
        <div className="adm-card-body adm-stack">
          <div className="adm-inline">
            <Badge status="planned">HotPay i Autopay · planowane</Badge>
          </div>
          <p>
            Raporty finansowe, zamówienia, płatności, abonamenty i promocje
            pojawią się po uruchomieniu właściwych funkcji sprzedaży.
          </p>
          <div>
            <LinkButton href={adminHref("cennik")} secondary>
              <ExternalLink size={16} /> Otwórz cennik
            </LinkButton>
          </div>
        </div>
      </Card>
    </>
  );
}
