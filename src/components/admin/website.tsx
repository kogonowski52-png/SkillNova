import { indexingEnabled, searchConsoleVerification, siteUrl } from "@/lib/seo";
import { createHash } from "node:crypto";
import Link from "next/link";
import { notFound } from "next/navigation";
import { articles as initialArticles } from "@/data/editorial";
import { adminHref, can } from "@/lib/admin/access";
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
import {
  AdminForm,
  Area,
  Check,
  Drawer,
  Field,
  Hidden,
  Select,
  type Option,
} from "./forms";
import {
  Badge,
  Card,
  Filters,
  LinkButton,
  PageNav,
  PageTitle,
  ReadProblem,
  Table,
  withQuery,
} from "./ui";

function pairLines(value: unknown) {
  return Array.isArray(value)
    ? value
        .filter(Array.isArray)
        .map((parts) => parts.map(String).join(" | "))
        .join("\n")
    : "";
}
const lines = (value: unknown) => strings(value).join("\n");
function ContentForm({
  kind,
  slug,
  row,
  fallback = {},
}: {
  kind: string;
  slug?: string;
  row: RecordData;
  fallback?: RecordData;
}) {
  const data = { ...fallback, ...obj(row.data) };
  return (
    <AdminForm
      mode="website_save"
      label="Zapisz wersję roboczą"
      key={num(row.revision)}
    >
      <Hidden
        values={{
          kind,
          ...(slug ? { slug } : {}),
          revision: num(row.revision),
        }}
      />
      {!slug && (
        <Field name="slug" label="Identyfikator strony (slug)" required />
      )}
      {kind === "home" && (
        <>
          <Field
            name="headline"
            label="Nagłówek sekcji głównej"
            value={str(data.headline)}
          />
          <Field
            name="image"
            label="Grafika sekcji otwierającej"
            value={str(data.image)}
            placeholder="/images/hero.webp"
            maxLength={300}
          />
          <Area
            name="description"
            label="Opis otwierający"
            value={str(data.description)}
            maxLength={1000}
          />
          <Field
            name="primary_label"
            label="Tekst pierwszego przycisku"
            value={str(data.primary_label)}
          />
          <Field
            name="primary_href"
            label="Adres pierwszego przycisku"
            value={str(data.primary_href)}
            placeholder="/kursy"
          />
          <Field
            name="secondary_label"
            label="Tekst drugiego przycisku"
            value={str(data.secondary_label)}
          />
          <Field
            name="secondary_href"
            label="Adres drugiego przycisku"
            value={str(data.secondary_href)}
            placeholder="/kursy/pierwsze-polecenie-dla-ai/lekcja"
          />
          <Area
            name="courses"
            label="Polecane kursy"
            value={lines(data.courses)}
            hint="Identyfikatory SN, po jednym w wierszu."
            rows={2}
          />
          <Area
            name="categories"
            label="Polecane kategorie"
            value={lines(data.categories)}
            hint="Identyfikatory kategorii w osobnych wierszach."
            rows={2}
          />
          <Area
            name="bundles"
            label="Polecane pakiety"
            value={lines(data.bundles)}
            hint="Slug w osobnych wierszach."
            rows={2}
          />
          <Area
            name="paths"
            label="Polecane ścieżki"
            value={lines(data.paths)}
            hint="Slug w osobnych wierszach."
            rows={2}
          />
          <Area
            name="benefits"
            label="Korzyści"
            value={pairLines(data.benefits)}
            hint="Każdy wiersz w formacie tytuł | opis."
          />
          <Area
            name="faq"
            label="FAQ"
            value={pairLines(data.faq)}
            hint="Każdy wiersz w formacie pytanie | odpowiedź."
          />
          <Area
            name="notice"
            label="Komunikat informacyjny"
            value={str(data.notice)}
            maxLength={1000}
          />
          <Field
            name="email"
            label="Publiczny e-mail kontaktowy"
            value={str(data.email)}
            type="email"
          />
          <Area
            name="footer"
            label="Opis w stopce"
            value={str(data.footer)}
            maxLength={1000}
          />
        </>
      )}
      {kind === "blog" && (
        <>
          <Field
            name="title"
            label="Tytuł artykułu"
            value={str(data.title)}
            required
          />
          <Field
            name="category"
            label="Kategoria"
            value={str(data.category)}
            required
          />
          <Field
            name="image"
            label="Grafika w /images/"
            value={str(data.image)}
            maxLength={300}
          />
          <Field
            name="minutes"
            label="Czas czytania"
            type="number"
            min={1}
            max={120}
            value={num(data.minutes, 5)}
            required
          />
          <Hidden values={{ art: num(data.art) }} />
          <Area
            name="description"
            label="Zajawka"
            value={str(data.description)}
            maxLength={600}
            required
          />
          <Area
            name="sections"
            label="Sekcje artykułu"
            value={pairLines(data.sections)}
            hint="Każda sekcja w osobnym wierszu jako nagłówek | akapit."
            rows={8}
            required
            maxLength={80000}
          />
          <Area name="tags" label="Tagi" value={lines(data.tags)} rows={2} />
          <Field
            name="updated"
            label="Data istotnej aktualizacji"
            type="date"
            value={str(data.updated)}
          />
          <Area
            name="sources"
            label="Źródła"
            value={pairLines(data.sources)}
            rows={3}
            hint="Każde źródło w osobnym wierszu jako nazwa | adres HTTPS."
          />
          <Area
            name="related_courses"
            label="Powiązane kursy"
            value={lines(data.related_courses)}
            rows={3}
            hint="Wpisz identyfikator adresu kursu, po jednym w wierszu."
          />
          <Field
            name="seo_title"
            label="Meta title"
            value={str(data.seo_title)}
          />
          <Field
            name="seo_description"
            label="Meta description"
            value={str(data.seo_description)}
            maxLength={400}
          />
        </>
      )}
      {kind === "seo" && (
        <>
          <Field
            name="path"
            label="Ścieżka strony"
            placeholder="/blog"
            value={str(data.path)}
            required
          />
          <Field
            name="canonical"
            label="Ścieżka kanoniczna"
            value={str(data.canonical)}
          />
          <Field
            name="title"
            label="Meta title"
            value={str(data.title)}
            required
          />
          <Field
            name="image"
            label="Grafika Open Graph w /images/"
            value={str(data.image)}
            maxLength={300}
          />
          <Area
            name="description"
            label="Meta description"
            value={str(data.description)}
            required
            maxLength={400}
          />
          <Check
            name="index"
            label="Zezwól na indeksowanie po globalnym włączeniu"
            checked={data.index !== false}
          />
        </>
      )}
      {kind === "policy" && (
        <>
          <Field name="title" label="Tytuł" value={str(data.title)} required />
          <Area
            name="body"
            label="Treść dokumentu"
            value={str(data.body)}
            required
            rows={10}
            maxLength={80000}
          />
        </>
      )}
    </AdminForm>
  );
}
function Release({
  row,
  kind,
  slug,
  mfa,
  isPublisher,
}: {
  row: RecordData;
  kind: string;
  slug: string;
  mfa: boolean;
  isPublisher: boolean;
}) {
  const versions = list(row.history);
  return (
    <div className="adm-stack">
      <Card
        title="Publikacja"
        description="Zmiany wejdą w życie po zatwierdzeniu bieżącej wersji."
      >
        <div className="adm-card-body adm-stack">
          {isPublisher && row.current_edition ? (
            <AdminForm
              mode="website_publish"
              label="Zatwierdź publikację"
              critical
              mfa={mfa}
            >
              <Hidden values={{ kind, slug, revision: num(row.revision) }} />
              {kind === "blog" && (
                <Field
                  name="scheduled"
                  label="Planowana publikacja (Warszawa)"
                  type="datetime-local"
                  hint="Pole puste oznacza publikację od razu."
                />
              )}
              <Area
                name="reason"
                label="Uzasadnienie publikacji"
                maxLength={600}
                required
              />
              <Check
                name="confirmed"
                label="Zatwierdzam treść do publikacji"
                required
              />
            </AdminForm>
          ) : (
            <p>Zapisz wersję roboczą i przekaż treść do zatwierdzenia.</p>
          )}
          {kind === "blog" && isPublisher && (
            <Drawer title="Archiwizacja artykułu" button="Archiwizuj artykuł">
              <AdminForm
                mode="website_archive"
                label="Archiwizuj"
                critical
                mfa={mfa}
              >
                <Hidden values={{ kind, slug, revision: num(row.revision) }} />
                <Area
                  name="reason"
                  label="Powód archiwizacji"
                  required
                  maxLength={600}
                />
                <Check
                  label="Potwierdzam archiwizację"
                  name="confirmed"
                  required
                />
              </AdminForm>
            </Drawer>
          )}
        </div>
      </Card>
      <Card title="Historia wersji">
        <Table
          caption="Historia publikacji"
          rows={versions}
          keyOf={(item) => num(item.edition)}
          columns={[
            { title: "Wersja", cell: (item) => num(item.edition) },
            { title: "Zapis", cell: (item) => adminDate(item.saved_at, true) },
            {
              title: "Wejście w życie",
              cell: (item) =>
                item.effective_at
                  ? adminDate(item.effective_at, true)
                  : "Szkic",
            },
          ]}
        />
        {isPublisher && versions.length > 0 && (
          <div className="adm-card-body">
            <AdminForm
              mode="website_restore"
              label="Przywróć wersję"
              critical
              mfa={mfa}
            >
              <Hidden values={{ kind, slug, revision: num(row.revision) }} />
              <Select
                name="edition"
                label="Wersja do przywrócenia"
                options={versions.map((item) => [
                  String(num(item.edition)),
                  "Wersja " + num(item.edition),
                ])}
              />
              <Area
                name="reason"
                label="Uzasadnienie przywrócenia"
                required
                maxLength={600}
              />
              <Check
                name="confirmed"
                label="Zatwierdzam przywrócenie publicznej wersji"
                required
              />
            </AdminForm>
          </div>
        )}
      </Card>
    </div>
  );
}

export async function Cms({ query }: { query: Query }) {
  const { account, mfa } = await need("website");
  const response = await readAdmin("admin_content", "entry", {
    kind: "home",
    slug: "home",
  });
  const row = obj(response.data),
    draft = obj(row.data),
    preview = param(query, "podglad") === "tak";
  return (
    <>
      <PageTitle
        title="Strona główna i CMS"
        kicker="Strona internetowa"
        description="Treści sekcji, polecane kursy, komunikaty i stopka."
        action={
          <>
            <LinkButton href="/" secondary>
              Strona publiczna
            </LinkButton>
            <LinkButton
              href={withQuery(
                adminHref("cms"),
                {},
                { podglad: preview ? null : "tak" },
              )}
              secondary
            >
              {preview ? "Wróć do edycji" : "Podgląd szkicu"}
            </LinkButton>
          </>
        }
      />
      {response.failed ? (
        <ReadProblem />
      ) : (
        <div className="adm-columns">
          <Card
            title={
              preview ? "Podgląd wersji roboczej" : "Ustawienia strony głównej"
            }
            description="Puste pola korzystają z obecnej treści strony."
          >
            <div className="adm-card-body">
              {preview ? (
                <HomeDraft data={draft} />
              ) : (
                <ContentForm kind="home" slug="home" row={row} />
              )}
            </div>
          </Card>
          <Release
            row={row}
            kind="home"
            slug="home"
            mfa={mfa}
            isPublisher={can(account.role, "publish")}
          />
        </div>
      )}
    </>
  );
}
function HomeDraft({ data }: { data: RecordData }) {
  return (
    <div className="adm-home-draft">
      <span>Kursavio · Akademia Kompetencji Online</span>
      <h2>{str(data.headline, "Wiedza, która otwiera możliwości.")}</h2>
      <p>
        {str(
          data.description,
          "Rozwijaj praktyczne umiejętności w pracy i poza nią.",
        )}
      </p>
      <div className="adm-inline">
        <LinkButton href={str(data.primary_href, "/kursy")}>
          {str(data.primary_label, "Przeglądaj kursy")}
        </LinkButton>
        <LinkButton
          href={str(
            data.secondary_href,
            "/kursy/pierwsze-polecenie-dla-ai/lekcja",
          )}
          secondary
        >
          {str(data.secondary_label, "Darmowa lekcja")}
        </LinkButton>
      </div>
      {str(data.notice) && (
        <p className="adm-message adm-info">{str(data.notice)}</p>
      )}
      {Array.isArray(data.faq) && (
        <div className="adm-stack">
          {data.faq.map((entry) => (
            <details key={entry[0]}>
              <summary>{entry[0]}</summary>
              <p>{entry[1]}</p>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}
export async function BlogAdmin() {
  await need("website");
  const response = await readAdmin("admin_content", "entries", {
    kind: "blog",
  });
  const found = list(response.data);
  const rows = new Map<string, RecordData>(
    initialArticles.map((article) => [
      article.slug,
      { slug: article.slug, title: article.title, initial: true },
    ]),
  );
  for (const row of found)
    rows.set(str(row.slug), {
      ...rows.get(str(row.slug)),
      ...row,
      title: str(row.title, str(rows.get(str(row.slug))?.title, str(row.slug))),
    });
  return (
    <>
      <PageTitle
        title="Blog edukacyjny"
        kicker="Strona internetowa"
        description="Artykuły, szkice, daty publikacji i archiwum."
        action={
          <Drawer title="Nowy artykuł" button="Dodaj artykuł">
            <ContentForm kind="blog" row={{}} />
          </Drawer>
        }
      />
      <Card>
        {response.failed ? (
          <ReadProblem />
        ) : (
          <Table
            caption="Artykuły bloga"
            rows={[...rows.values()]}
            keyOf={(row) => str(row.slug)}
            columns={[
              {
                title: "Artykuł",
                cell: (row) => (
                  <>
                    <Link href={adminHref("blog/" + str(row.slug))}>
                      {str(row.title)}
                    </Link>
                    <small>/blog/{str(row.slug)}</small>
                  </>
                ),
              },
              { title: "Wersja", cell: (row) => num(row.current_edition, 1) },
              {
                title: "Status",
                cell: (row) => (
                  <Badge
                    status={
                      row.archived
                        ? "archived"
                        : row.effective_at &&
                            Date.parse(str(row.effective_at)) > Date.now()
                          ? "planned"
                          : row.effective_at || row.initial
                            ? "published"
                            : "draft"
                    }
                  />
                ),
              },
              {
                title: "Publikacja wersji",
                cell: (row) => adminDate(row.effective_at, true),
              },
            ]}
          />
        )}
      </Card>
    </>
  );
}
export async function BlogEntry({ id, query }: { id: string; query: Query }) {
  const { account, mfa } = await need("website");
  const response = await readAdmin("admin_content", "entry", {
    kind: "blog",
    slug: id,
  });
  const row = obj(response.data),
    original = initialArticles.find((item) => item.slug === id),
    data = obj(row.data);
  if (response.failed) return <ReadProblem />;
  if (!response.data && !original) notFound();
  const fallback = original
    ? { ...original, art: original.image, image: undefined }
    : {};
  const preview = param(query, "podglad") === "tak";
  const article: RecordData = { ...fallback, ...data };
  return (
    <>
      <PageTitle
        title={str(article.title, id)}
        kicker="Artykuł"
        description={"/blog/" + id}
        action={
          <LinkButton
            href={withQuery(
              adminHref("blog/" + id),
              {},
              { podglad: preview ? null : "tak" },
            )}
            secondary
          >
            {preview ? "Wróć do formularza" : "Podgląd szkicu"}
          </LinkButton>
        }
      />
      <div className="adm-columns">
        <Card title={preview ? "Widok redaktorski" : "Edycja artykułu"}>
          <div className="adm-card-body">
            {preview ? (
              <div className="adm-stack">
                <p>{str(article.description)}</p>
                {Array.isArray(article.sections) &&
                  article.sections.map((parts) =>
                    Array.isArray(parts) ? (
                      <article key={parts[0]}>
                        <h3>{parts[0]}</h3>
                        <p>{parts[1]}</p>
                      </article>
                    ) : null,
                  )}
              </div>
            ) : (
              <ContentForm
                kind="blog"
                slug={id}
                row={row}
                fallback={fallback}
              />
            )}
          </div>
        </Card>
        <Release
          row={row}
          kind="blog"
          slug={id}
          mfa={mfa}
          isPublisher={can(account.role, "publish")}
        />
      </div>
    </>
  );
}
export async function SeoCenter({ query }: { query: Query }) {
  const { account, mfa } = await need("website");
  const path = adminHref("seo");
  const [report, entries] = await Promise.all([
    readAdmin("admin_content", "seo", queryFilters(query, ["q"])),
    readAdmin("admin_content", "entries", { kind: "seo" }),
  ]);
  const data = obj(report.data),
    selected = param(query, "edycja");
  const chosen = selected
    ? obj(
        (
          await readAdmin("admin_content", "entry", {
            kind: "seo",
            slug: selected,
          })
        ).data,
      )
    : null;
  const page = {
    ...data,
    size: 25,
    page: Number(param(query, "page", "1")) || 1,
  };
  return (
    <>
      <PageTitle
        title="Centrum SEO"
        kicker="Strona internetowa"
        description="Metadane, powtórzenia, indeksowanie i adresy kanoniczne."
        action={
          <Drawer title="Metadane publicznej strony" button="Dodaj wpis SEO">
            <ContentForm kind="seo" row={{}} />
          </Drawer>
        }
      />
      <div className="adm-stack">
        <Card title="Gotowość do indeksowania">
          <div className="adm-card-body">
            <p>
              Adres kanoniczny: {siteUrl.origin}. Indeksowanie globalne:{" "}
              {indexingEnabled() ? "włączone" : "wyłączone"}.
            </p>
            <p>
              Znacznik HTML Search Console:{" "}
              {searchConsoleVerification() ? "skonfigurowany" : "nieaktywny"}.
              Weryfikacja domeny i przesłanie mapy wymagają dostępu właściciela.
            </p>
            <nav className="pill-row" aria-label="Narzędzia SEO">
              <Link href="/sitemap.xml" className="pill">
                Mapa witryny
              </Link>
              <Link href="/robots.txt" className="pill">
                Robots.txt
              </Link>
              <Link href="/administracja/blog" className="pill">
                Blog i szkice
              </Link>
            </nav>
          </div>
        </Card>
        <Card title="Audyt katalogu">
          <Filters path={path} query={query} search="Szukaj po ścieżce" />
          {report.failed ? (
            <ReadProblem />
          ) : (
            <Table
              caption="Audyt SEO katalogu"
              rows={list(data.pages)}
              keyOf={(row) => str(row.id)}
              columns={[
                {
                  title: "Strona",
                  cell: (row) => (
                    <Link
                      href={withQuery(
                        adminHref("kursy/" + str(row.id)),
                        {},
                        { tab: "seo" },
                      )}
                    >
                      {str(row.path)}
                    </Link>
                  ),
                },
                {
                  title: "Tytuł",
                  cell: (row) => (
                    <>
                      {str(row.title, "Brak")}
                      {row.repeated_title === true && <small>Powtórzony</small>}
                    </>
                  ),
                },
                {
                  title: "Opis",
                  cell: (row) => (
                    <>
                      {str(row.description, "Brak")}
                      {row.repeated_description === true && (
                        <small>Powtórzony</small>
                      )}
                    </>
                  ),
                },
                {
                  title: "Grafika",
                  cell: (row) => (row.image ? "Przypisana" : "Brak"),
                },
                {
                  title: "Indeksowanie",
                  cell: (row) =>
                    row.eligible
                      ? "Zależne od globalnej konfiguracji"
                      : "noindex",
                },
              ]}
            />
          )}
          <PageNav data={page} query={query} path={path} />
        </Card>
        <Card title="Wpisy SEO">
          <Table
            caption="Ręczne wpisy SEO"
            rows={list(entries.data)}
            keyOf={(row) => str(row.slug)}
            columns={[
              {
                title: "Wpis",
                cell: (row) => (
                  <Link
                    href={withQuery(path, query, { edycja: str(row.slug) })}
                  >
                    {str(row.title, str(row.slug))}
                  </Link>
                ),
              },
              { title: "Wersja", cell: (row) => num(row.current_edition) },
              {
                title: "Publikacja",
                cell: (row) => adminDate(row.effective_at, true),
              },
            ]}
          />
        </Card>
        {chosen && (
          <div className="adm-columns">
            <Card title={"Edycja · " + selected}>
              <div className="adm-card-body">
                <ContentForm kind="seo" slug={selected} row={chosen} />
              </div>
            </Card>
            <Release
              row={chosen}
              kind="seo"
              slug={selected}
              mfa={mfa}
              isPublisher={can(account.role, "publish")}
            />
          </div>
        )}
        <Card
          title="Przekierowania"
          description="Działają dla wycofanych adresów publicznych."
        >
          <Table
            caption="Przekierowania"
            rows={list(data.redirects)}
            keyOf={(row) => str(row.old_path)}
            columns={[
              { title: "Poprzedni adres", cell: (row) => str(row.old_path) },
              { title: "Docelowy adres", cell: (row) => str(row.new_path) },
              {
                title: "Aktualizacja",
                cell: (row) => adminDate(row.changed_at, true),
              },
            ]}
          />
          {can(account.role, "publish") && (
            <div className="adm-card-body">
              <Drawer
                title="Dodaj przekierowanie"
                button="Dodaj przekierowanie"
              >
                <AdminForm
                  mode="redirect"
                  label="Zapisz przekierowanie"
                  critical
                  mfa={mfa}
                >
                  <Field label="Poprzednia ścieżka" name="from" required />
                  <Field label="Nowa ścieżka" name="to" required />
                  <Area
                    label="Uzasadnienie"
                    name="reason"
                    maxLength={600}
                    required
                  />
                </AdminForm>
              </Drawer>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}

const legalKinds: Option[] = [
  ["terms", "Regulamin"],
  ["privacy", "Polityka prywatności"],
];
const policies: Option[] = [
  ["cookies", "Informacja o cookies"],
  ["dostep-do-kursow", "Warunki dostępu"],
  ["platnosci", "Przyszłe zasady płatności"],
  ["reklamacje", "Reklamacje i odstąpienie"],
];
const legalHash = (row: RecordData) =>
  row.version
    ? createHash("md5")
        .update(str(row.title) + ":" + str(row.body))
        .digest("hex")
    : "";
function LegalForm({ row }: { row: RecordData }) {
  return (
    <AdminForm mode="legal_save" label="Zapisz szkic">
      <Hidden
        values={{
          expected: legalHash(row),
          ...(row.version
            ? { kind: str(row.kind), version: str(row.version) }
            : {}),
        }}
      />
      {!row.version && (
        <>
          <Select label="Dokument" name="kind" options={legalKinds} />
          <Field name="version" label="Identyfikator wersji" required />
        </>
      )}
      <Field name="title" label="Tytuł" value={str(row.title)} required />
      <Area
        name="body"
        label="Treść dokumentu"
        value={str(row.body)}
        rows={10}
        maxLength={80000}
        required
      />
    </AdminForm>
  );
}
export async function Legal({ query }: { query: Query }) {
  const { mfa } = await need("owner");
  const result = await readAdmin("admin_content", "legal");
  const selected = param(query, "dokument");
  const path = adminHref("dokumenty");
  const chosen = selected
    ? obj(
        (
          await readAdmin("admin_content", "entry", {
            kind: "policy",
            slug: selected,
          })
        ).data,
      )
    : null;
  return (
    <>
      <PageTitle
        title="Dokumenty prawne"
        kicker="System"
        description="Szkice, zatwierdzenia, publikacje i historia zgód."
        action={
          <Drawer title="Nowa wersja dokumentu" button="Dodaj dokument">
            <LegalForm row={{}} />
          </Drawer>
        }
      />
      <div className="adm-stack">
        <Card title="Dokumenty z rejestracji">
          {result.failed ? (
            <ReadProblem />
          ) : (
            <Table
              caption="Dokumenty i zgody"
              rows={list(result.data)}
              keyOf={(row) => [row.kind, row.version].join(":")}
              columns={[
                {
                  title: "Dokument",
                  cell: (row) => (
                    <>
                      <b>{str(row.title)}</b>
                      <small>{str(row.version)}</small>
                    </>
                  ),
                },
                {
                  title: "Stan",
                  cell: (row) => (
                    <Badge
                      status={
                        row.withdrawn_at
                          ? "archived"
                          : row.approved_at
                            ? "published"
                            : "draft"
                      }
                    />
                  ),
                },
                { title: "Zgody", cell: (row) => num(row.consents) },
                {
                  title: "Zatwierdzenie",
                  cell: (row) => adminDate(row.approved_at, true),
                },
                {
                  title: "Operacje",
                  cell: (row) => (
                    <Drawer
                      title={str(row.title)}
                      button={
                        row.approved_at ? "Podgląd" : "Edytuj i zatwierdź"
                      }
                    >
                      {row.approved_at ? (
                        <div className="adm-legal-preview">{str(row.body)}</div>
                      ) : (
                        <LegalForm row={row} />
                      )}
                      {!row.withdrawn_at && (
                        <AdminForm
                          mode={
                            row.approved_at ? "legal_withdraw" : "legal_publish"
                          }
                          label={
                            row.approved_at
                              ? "Wycofaj wersję"
                              : "Zatwierdź i opublikuj"
                          }
                          critical
                          mfa={mfa}
                        >
                          <Hidden
                            values={{
                              kind: str(row.kind),
                              version: str(row.version),
                              expected: legalHash(row),
                            }}
                          />
                          <Area
                            name="reason"
                            label="Uzasadnienie decyzji"
                            maxLength={600}
                            required
                          />
                          <Check
                            name="confirmed"
                            label={
                              row.approved_at
                                ? "Potwierdzam wycofanie wersji"
                                : "Potwierdzam obowiązującą, zweryfikowaną treść dokumentu"
                            }
                            required
                          />
                        </AdminForm>
                      )}
                    </Drawer>
                  ),
                },
              ]}
            />
          )}
        </Card>
        <Card title="Pozostałe dokumenty">
          <div className="adm-card-body adm-inline">
            {policies.map(([slug, label]) => (
              <LinkButton
                key={slug}
                href={withQuery(path, {}, { dokument: slug })}
                secondary
              >
                {label}
              </LinkButton>
            ))}
          </div>
        </Card>
        {chosen && policies.some(([slug]) => slug === selected) && (
          <div className="adm-columns">
            <Card title={policies.find(([slug]) => slug === selected)?.[1]}>
              <div className="adm-card-body">
                <ContentForm kind="policy" slug={selected} row={chosen} />
              </div>
            </Card>
            <Release
              row={chosen}
              kind="policy"
              slug={selected}
              mfa={mfa}
              isPublisher
            />
          </div>
        )}
      </div>
    </>
  );
}

export async function Settings() {
  const { mfa } = await need("owner");
  const result = await readAdmin("admin_desk", "settings");
  const data = obj(result.data),
    issuer = obj(data.issuer);
  const groups = [
    [
      "brand",
      "Identyfikacja",
      [
        ["name", "Nazwa marki"],
        ["tagline", "Hasło"],
        ["logo", "Ścieżka do logo"],
        ["favicon", "Ścieżka do favicony"],
        ["contact", "Adres e-mail kontaktu"],
      ],
    ],
    [
      "learning",
      "Nauka i domyślne parametry",
      [
        ["default_exam_minutes", "Domyślny limit minut"],
        ["pass_percent", "Domyślny próg zaliczenia"],
        ["support_contact", "Kontakt do obsługi nauki"],
      ],
    ],
    [
      "notifications",
      "Powiadomienia",
      [
        ["sender_name", "Nazwa nadawcy"],
        ["support_email", "Adres kontaktowy obsługi"],
      ],
    ],
    [
      "availability",
      "Dostępność platformy",
      [
        ["account_registration", "Rejestracja (true / false)"],
        ["course_catalog", "Dostępność katalogu (notatka operatorska)"],
      ],
    ],
  ] as const;
  if (result.failed) return <ReadProblem />;
  return (
    <>
      <PageTitle
        title="Ustawienia"
        kicker="System"
        description="Tożsamość platformy, preferencje i dane wydawcy dokumentów."
      />
      <div className="adm-stack">
        <div className="adm-columns">
          {groups.map(([key, title, fields]) => {
            const setting = obj(data[key]),
              values = obj(setting.value);
            return (
              <Card key={key} title={title}>
                <div className="adm-card-body">
                  <AdminForm
                    mode="settings"
                    label="Zapisz ustawienia"
                    critical
                    mfa={mfa}
                  >
                    <Hidden values={{ key, revision: num(setting.revision) }} />
                    {fields.map(([name, label]) => (
                      <Field
                        key={name}
                        name={name}
                        label={label}
                        value={str(values[name])}
                      />
                    ))}
                    <Field
                      name="reason"
                      label="Uzasadnienie"
                      maxLength={600}
                      required
                    />
                  </AdminForm>
                </div>
              </Card>
            );
          })}
        </div>
        <div id="wystawca">
          <Card
            title="Wystawca certyfikatów"
            description={
              issuer.name
                ? "Aktywny wystawca · " + str(issuer.name)
                : "Brak zatwierdzonego wystawcy."
            }
          >
            <div className="adm-card-body">
              <AdminForm
                mode="issuer"
                label="Zatwierdź wystawcę"
                critical
                mfa={mfa}
              >
                <Hidden values={{ expected: str(issuer.expected) }} />
                <Field
                  name="name"
                  label="Rzeczywista nazwa wystawcy"
                  required
                />
                <Field
                  name="details"
                  label="Dane identyfikacyjne"
                  maxLength={160}
                  required
                />
                <Field
                  name="origin"
                  label="Adres weryfikacji HTTPS"
                  placeholder="https://kursavio.pl"
                  type="url"
                  required
                />
                <Field
                  name="contact"
                  label="Adres e-mail wystawcy"
                  type="email"
                  required
                />
                <Field
                  name="reason"
                  label="Uzasadnienie"
                  maxLength={600}
                  required
                />
                <Check
                  name="confirmed"
                  label="Potwierdzam rzeczywiste dane wystawcy i domenę"
                  required
                />
              </AdminForm>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
export async function SystemHealth() {
  const { db } = await need("owner");
  const [result, auth] = await Promise.all([
    readAdmin("admin_desk", "system"),
    db.auth.getUser(),
  ]);
  const data = obj(result.data);
  const probe = await db.storage
    .from("kursavio-private-materials")
    .list("admin", { limit: 1 });
  const states = [
    [
      "PostgreSQL",
      result.failed
        ? "Połączenie niedostępne"
        : "Odpowiedź zapytania diagnostycznego",
      !result.failed,
    ],
    [
      "Supabase Auth",
      auth.data.user
        ? "Zweryfikowana bieżąca sesja"
        : "Brak potwierdzenia sesji",
      Boolean(auth.data.user),
    ],
    [
      "Supabase Storage",
      !probe.error && data.private_storage
        ? "Odpowiedź API i prywatne zasobniki"
        : "Brak potwierdzenia prywatnego Storage",
      !probe.error && data.private_storage === true,
    ],
    [
      "Dokumenty",
      data.legal
        ? "Aktywny regulamin i polityka prywatności"
        : "Dokumenty wymagają zatwierdzenia",
      data.legal === true,
    ],
    [
      "Generowanie certyfikatów",
      data.issuer && process.env.KURSAVIO_CERTIFICATE_STORAGE_KEY
        ? "Wystawca i klucz skonfigurowani · wydanie sprawdź na koncie testowym"
        : "Brak konfiguracji produkcyjnej lub aktywny wystawca testowy",
      false,
    ],
    [
      "Domena",
      process.env.SITE_URL
        ? "Ustawiono adres publiczny · brak niezależnej kontroli TLS"
        : "Domyślny adres marki · brak kontroli TLS",
      false,
    ],
    ["Poczta", "Stan usługi wysyłki wymaga osobnego testu", false],
    ["Integracja płatności", "Zaplanowana", false],
    ["Kopie zapasowe", "Brak danych z dostawcy kopii", false],
    [
      "Migracje",
      data.schema ? "Potwierdzony schemat Etapu 5" : "Stan migracji nieznany",
      Boolean(data.schema),
    ],
  ] as const;
  return (
    <>
      <PageTitle
        title="Stan systemu"
        kicker="System"
        description="Bieżące sprawdzenia i konfiguracja usług."
      />
      <Card>
        <Table
          caption="Stan usług"
          rows={states.map(([title, details, verified]) => ({
            title,
            details,
            verified,
          }))}
          keyOf={(row) => str(row.title)}
          columns={[
            { title: "Usługa", cell: (row) => <b>{str(row.title)}</b> },
            { title: "Wynik", cell: (row) => str(row.details) },
            {
              title: "Weryfikacja",
              cell: (row) => (
                <Badge status={row.verified ? "ready" : "planned"}>
                  {row.verified ? "Sprawdzono" : "Brak potwierdzenia"}
                </Badge>
              ),
            },
          ]}
        />
        <div className="adm-card-body adm-meta">
          Kursavio {str(process.env.KURSAVIO_RELEASE, "0.1.0")}
        </div>
      </Card>
    </>
  );
}
