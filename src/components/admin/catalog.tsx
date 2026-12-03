import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Check, ChevronRight, X } from "lucide-react";
import { coverSource } from "@/components/course-card";
import { levels, formats, priceLabel } from "@/domain/course";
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
  Check as Checkbox,
  Drawer,
  Field,
  Hidden,
  Select,
  type Option,
} from "./forms";
import {
  Badge,
  Card,
  DownloadCsv,
  Empty,
  Filters,
  LinkButton,
  PageNav,
  PageTitle,
  ReadProblem,
  Table,
  Tabs,
  listOfOptions,
  statusLabels,
  withQuery,
  type Column,
} from "./ui";

const checks: Option[] = [
  ["catalog", "Dane katalogowe"],
  ["cover", "Okładka"],
  ["goals", "Cele edukacyjne"],
  ["requirements", "Wymagania wstępne"],
  ["program", "Program i moduły"],
  ["lessons", "Właściwe treści lekcji"],
  ["materials", "Materiały dodatkowe"],
  ["handbook", "Podręcznik PDF, jeśli przewidziany"],
  ["quizzes", "Quizy modułowe"],
  ["exam", "Egzamin końcowy"],
  ["certificate", "Program certyfikacji, jeśli oferowany"],
  ["seo", "Metadane SEO"],
  ["price", "Poprawna cena"],
];
const manual: Option[] = [
  ["design", "Profesjonalna okładka i czytelność"],
  ["illustrations", "Ilustracje edukacyjne"],
  ["practice", "Praktyczne ćwiczenia"],
  ["solutions", "Rozwiązania zadań"],
  ["technical", "Kontrola techniczna"],
  ["substantive", "Recenzja merytoryczna"],
  ["rights", "Prawa do materiałów"],
  ["expert", "Recenzja ekspercka"],
];
const statuses: Option[] = [
  "draft",
  "coming_soon",
  "published",
  "archived",
].map((key) => [key, statusLabels[key]]);
const workflows: Option[] = [
  "planned",
  "preparing",
  "review",
  "changes",
  "approved",
].map((key) => [key, statusLabels[key]]);
const classLevels = Object.entries(levels);
const detailTabs: Option[] = [
  ["informacje", "Informacje"],
  ["edycja", "Edycja"],
  ["oferta", "Strona sprzedażowa"],
  ["program", "Program"],
  ["materialy", "Materiały"],
  ["quizy", "Quizy"],
  ["egzamin", "Egzamin"],
  ["certyfikat", "Certyfikat"],
  ["cennik", "Cennik"],
  ["seo", "SEO"],
  ["kursanci", "Kursanci"],
  ["jakosc", "Kontrola jakości"],
  ["wersje", "Wersje"],
  ["historia", "Historia zmian"],
];
const coursePath = (id: unknown) =>
  adminHref(`kursy/${encodeURIComponent(str(id))}`);
const fmtPrice = (value: unknown) =>
  typeof value === "number" ? priceLabel(value) : "—";
const lines = (data: unknown) => strings(data).join("\n");
function SourceImage({ asset }: { asset: unknown }) {
  return (
    <Image
      className="adm-cover"
      src={coverSource(
        0,
        typeof asset === "string" && /^[a-z0-9-]+$/.test(asset)
          ? asset
          : undefined,
      )}
      width={50}
      height={32}
      alt=""
    />
  );
}
function CreateCourse({ categories }: { categories: RecordData[] }) {
  return (
    <AdminForm mode="create" label="Utwórz szkic">
      <Field name="title" label="Nazwa kursu" required />
      <Field
        name="slug"
        label="Adres kursu"
        hint="Małe litery, cyfry i łączniki"
        required
      />
      <Select
        name="category"
        label="Kategoria"
        options={listOfOptions(categories, "id", "name")}
        required
      />
      <Field
        name="subject"
        label="Podkategoria"
        hint="Użyj dokładnej nazwy podkategorii z wybranej kategorii."
        required
      />
      <Select
        name="level"
        label="Poziom"
        options={classLevels}
        value="podstawowy"
      />
      <details className="adm-span">
        <summary>Podkategorie w katalogu</summary>
        <dl className="adm-details">
          {categories.map((category) => (
            <div key={str(category.id)}>
              <dt>{str(category.name)}</dt>
              <dd>{strings(category.subjects).join(", ")}</dd>
            </div>
          ))}
        </dl>
      </details>
    </AdminForm>
  );
}

export async function Courses({
  query,
  readiness = false,
}: {
  query: Query;
  readiness?: boolean;
}) {
  const { account, mfa } = await need("academy");
  const categoryResponse = await readAdmin("admin_catalog", "categories");
  const categories = list(categoryResponse.data);
  const permissions = {
    bulk: can(account.role, "publish"),
    price: can(account.role, "pricing"),
  };
  const filters = readiness
    ? ["q", "category", "missing"]
    : ["q", "category", "level", "status", "workflow", "sort"];
  const { data, failed } = await readAdmin(
    "admin_catalog",
    readiness ? "readiness" : "courses",
    queryFilters(query, filters),
  );
  const result = obj(data),
    rows = list(result.rows),
    path = adminHref(readiness ? "gotowosc" : "kursy");
  const columns: Column[] = [
    ...(!readiness && permissions.bulk
      ? [
          {
            title: "Zaznacz",
            compact: true,
            cell: (row: RecordData) => (
              <input
                type="checkbox"
                name="selected"
                aria-label={`Zaznacz ${str(row.id)}`}
                disabled={row.publication === "archived" || row.id === "SN-101"}
                value={`${str(row.id)}:${num(row.revision)}`}
              />
            ),
          },
        ]
      : []),
    {
      title: "Kurs",
      cell: (row) => (
        <div className="adm-course-cell">
          <SourceImage asset={row.cover} />
          <div>
            <Link
              className="adm-row-title"
              href={
                readiness
                  ? withQuery(coursePath(row.id), {}, { tab: "jakosc" })
                  : coursePath(row.id)
              }
            >
              {str(row.title)}
            </Link>
            <small>
              {str(row.id)} · {str(row.slug)}
            </small>
          </div>
        </div>
      ),
    },
    { title: "Kategoria", cell: (row) => str(row.category_name) },
    ...(readiness
      ? [
          {
            title: "Kompletność techniczna",
            cell: (row: RecordData) => {
              const verified = checks.filter(
                ([key]) => obj(row.checks)[key] === true,
              ).length;
              return (
                <div className="adm-ready-mini">
                  <span>
                    {verified} / {checks.length}
                  </span>
                  <div className="adm-progress">
                    <span
                      style={{ width: `${(verified * 100) / checks.length}%` }}
                    />
                  </div>
                </div>
              );
            },
          },
        ]
      : [
          {
            title: "Poziom",
            cell: (row: RecordData) =>
              levels[str(row.level) as keyof typeof levels],
          },
          {
            title: "Cena",
            cell: (row: RecordData) => fmtPrice(row.price),
            compact: true,
          },
          {
            title: "Program",
            cell: (row: RecordData) => (
              <>
                <strong>
                  {num(row.module_count)} mod. · {num(row.real_lessons)} lekcji
                </strong>
                <small>
                  Wersja {str(row.version)} · plan {num(row.planned_lessons)}
                </small>
              </>
            ),
          },
        ]),
    { title: "Publikacja", cell: (row) => <Badge status={row.publication} /> },
    { title: "Recenzja", cell: (row) => <Badge status={row.workflow} /> },
    ...(!readiness
      ? [
          {
            title: "Aktualizacja",
            cell: (row: RecordData) => adminDate(row.updated_at),
          },
        ]
      : []),
    {
      title: "Operacje",
      cell: (row) => (
        <Link
          aria-label={`Otwórz ${str(row.title)}`}
          href={coursePath(row.id)}
          className="adm-icon adm-outline"
        >
          <ChevronRight size={16} />
        </Link>
      ),
    },
  ];
  const table = (
    <Table
      caption={readiness ? "Gotowość kursów" : "Lista kursów"}
      rows={rows}
      keyOf={(row) => str(row.id)}
      columns={columns}
    />
  );
  return (
    <>
      <PageTitle
        title={readiness ? "Gotowość katalogu" : "Kursy"}
        kicker="Akademia"
        description={
          readiness
            ? "Sprawdź, czego brakuje do recenzji i publikacji."
            : "Zarządzaj ofertą, wersjami i programami kursów."
        }
        action={
          readiness ? (
            <LinkButton href={adminHref("kursy")} secondary>
              Otwórz katalog
            </LinkButton>
          ) : (
            <>
              <DownloadCsv query={query} />
              <Drawer title="Nowy kurs" button="Dodaj kurs">
                <CreateCourse categories={categories} />
              </Drawer>
            </>
          )
        }
      />
      <div className="adm-stack">
        {readiness && (
          <Card
            title="Postęp według kategorii"
            description="Zatwierdzone lub opublikowane kursy względem bieżących filtrów"
          >
            {list(result.groups).length ? (
              <div className="adm-category-ready">
                {list(result.groups).map((group) => (
                  <div key={str(group.category)}>
                    <span>{str(group.category_name)}</span>
                    <b>
                      {num(group.ready)}/{num(group.total)}
                    </b>
                    <div className="adm-progress">
                      <span
                        style={{
                          width: `${(num(group.ready) * 100) / Math.max(1, num(group.total))}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <Empty />
            )}
          </Card>
        )}
        <Card>
          <Filters
            path={path}
            query={query}
            search="Nazwa, identyfikator lub slug"
            filters={[
              {
                name: "category",
                label: "Kategoria",
                options: listOfOptions(categories, "id", "name"),
              },
              ...(readiness
                ? [
                    {
                      name: "missing",
                      label: "Brakujący element",
                      options: checks,
                    },
                  ]
                : [
                    { name: "level", label: "Poziom", options: classLevels },
                    { name: "status", label: "Publikacja", options: statuses },
                    { name: "workflow", label: "Recenzja", options: workflows },
                    {
                      name: "sort",
                      label: "Sortuj",
                      options: [
                        ["name", "Nazwa"],
                        ["updated", "Ostatnia edycja"],
                        ["price", "Cena"],
                      ] as Option[],
                    },
                  ]),
            ]}
          />
          {failed ? (
            <ReadProblem />
          ) : !readiness && permissions.bulk && rows.length ? (
            <div className="adm-bulk">
              <AdminForm
                mode="bulk_archive"
                label="Archiwizuj zaznaczone"
                critical
                mfa={mfa}
                layout="stack"
                buttonClass="adm-button adm-danger"
              >
                {table}
                <div className="adm-bulk-reason">
                  <Field
                    name="reason"
                    label="Uzasadnienie archiwizacji zbiorczej"
                    required
                    maxLength={600}
                  />
                  <Checkbox
                    label="Potwierdzam wycofanie oferty z katalogu"
                    name="confirmed"
                    required
                  />
                </div>
              </AdminForm>
            </div>
          ) : (
            table
          )}
          <PageNav data={result} query={query} path={path} />
        </Card>
      </div>
    </>
  );
}

function Publication({
  course,
  editorial,
  fields,
  technical,
  ident,
  mayPublish,
  mfa,
}: {
  course: RecordData;
  editorial: RecordData;
  fields: RecordData;
  technical: RecordData;
  ident: Record<string, string | number>;
  mayPublish: boolean;
  mfa: boolean;
}) {
  const workflow = str(editorial.workflow, "preparing"),
    manualCheck = obj(editorial.review);
  return (
    <div className="adm-columns">
      <Card
        title="Gotowość techniczna"
        description="Wynik weryfikacji warunków zapisanych w bazie"
      >
        <ul className="adm-checklist">
          {checks.map(([key, label]) => (
            <li key={key}>
              {technical[key] === true ? (
                <Check size={16} className="adm-good" />
              ) : (
                <X size={16} className="adm-bad" />
              )}
              <span>{label}</span>
              <small>
                {technical[key] === true ? "Kompletne" : "Do uzupełnienia"}
              </small>
            </li>
          ))}
        </ul>
      </Card>
      <div className="adm-stack">
        <Card
          title="Ocena jakości"
          description="Recenzja materiałów, ćwiczeń, ilustracji i poprawności merytorycznej"
        >
          <div className="adm-card-body adm-stack">
            <div className="adm-inline">
              <Badge status={workflow} />
              {editorial.reviewed_at ? (
                <span>{adminDate(editorial.reviewed_at, true)}</span>
              ) : null}
            </div>
            {workflow === "approved" && (
              <ul className="adm-checklist">
                {manual
                  .filter(([key]) => manualCheck[key] === true)
                  .map(([key, label]) => (
                    <li key={key}>
                      <Check size={15} className="adm-good" />
                      {label}
                    </li>
                  ))}
              </ul>
            )}
            {workflow !== "review" ? (
              <AdminForm
                key={num(editorial.revision)}
                mode="review"
                label="Przekaż do recenzji"
              >
                <Hidden values={{ ...ident, state: "review" }} />
              </AdminForm>
            ) : mayPublish ? (
              <AdminForm
                key={num(editorial.revision)}
                mode="review_approve"
                label="Zatwierdź recenzję"
                critical
                mfa={mfa}
              >
                <Hidden values={ident} />
                {manual
                  .filter(
                    ([key]) => key !== "expert" || fields.expertReview === true,
                  )
                  .map(([key, label]) => (
                    <Checkbox key={key} label={label} name={key} required />
                  ))}
                <Area
                  label="Uzasadnienie i przebieg recenzji"
                  name="reason"
                  required
                  maxLength={600}
                />
              </AdminForm>
            ) : (
              <p className="adm-meta">
                Recenzja wymaga zatwierdzenia przez inną uprawnioną osobę.
              </p>
            )}
            {workflow === "review" && mayPublish && (
              <AdminForm mode="review" label="Odeślij do poprawek">
                <Hidden values={{ ...ident, state: "changes" }} />
                <Field
                  label="Wskazówki do poprawy"
                  name="reason"
                  required
                  maxLength={600}
                />
              </AdminForm>
            )}
          </div>
        </Card>
        {mayPublish && (
          <Card
            title="Publikacja i archiwizacja"
            description="Archiwizacja ukrywa ofertę. Aktywne uprawnienia do opublikowanych treści pozostają ważne."
          >
            <div className="adm-card-body adm-stack">
              <AdminForm
                mode="publish"
                label="Opublikuj wersję"
                critical
                mfa={mfa}
              >
                <Hidden values={ident} />
                <Field
                  name="reason"
                  label="Uzasadnienie publikacji"
                  maxLength={600}
                  required
                />
                <Checkbox
                  name="confirmed"
                  label="Potwierdzam publikację treści"
                  required
                />
              </AdminForm>
              {str(course.access) !== "public_sample" &&
                course.archived_at === null &&
                course.current_version === ident.version && (
                  <AdminForm
                    mode="archive"
                    label="Archiwizuj kurs"
                    buttonClass="adm-button adm-danger"
                    critical
                    mfa={mfa}
                  >
                    <Hidden values={ident} />
                    <Field
                      label="Uzasadnienie wycofania"
                      name="reason"
                      maxLength={600}
                      required
                    />
                    <Checkbox
                      name="confirmed"
                      label="Potwierdzam wycofanie oferty z katalogu"
                      required
                    />
                  </AdminForm>
                )}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}

function CourseEditor({
  ident,
  course,
  version,
  categories,
  fields,
}: {
  ident: Record<string, string | number>;
  course: RecordData;
  version: RecordData;
  categories: RecordData[];
  fields: RecordData;
}) {
  if (
    course.status === "published" &&
    course.current_version === version.version
  ) {
    return (
      <Card title="Opublikowana wersja">
        <div className="adm-card-body adm-stack">
          <p>
            Utwórz wersję roboczą, aby wprowadzić zmiany w katalogu lub
            programie.
          </p>
          <AdminForm mode="copy_version" label="Utwórz wersję roboczą">
            <Hidden values={ident} />
            <Field
              name="new_version"
              label="Nowy numer wersji"
              placeholder="1.1.0"
              required
            />
          </AdminForm>
        </div>
      </Card>
    );
  }
  return (
    <Card
      title="Metadane kursu"
      description="Podgląd i treści robocze są dostępne dla zespołu akademii."
    >
      <div className="adm-card-body">
        <AdminForm
          key={String(ident.revision)}
          mode="edit"
          label="Zapisz metadane"
        >
          <Hidden values={ident} />
          <Field
            label="Tytuł"
            name="title"
            value={str(version.title)}
            required
          />
          <Select
            label="Poziom"
            name="level"
            options={classLevels}
            value={str(version.level)}
          />
          <Select
            label="Kategoria"
            name="category"
            options={listOfOptions(categories, "id", "name")}
            value={str(fields.draftCategory, str(course.category_id))}
          />
          <Field
            label="Podkategoria"
            name="subject"
            value={str(fields.draftSubject, str(course.subject))}
            required
          />
          <Select
            label="Dostęp po publikacji"
            name="access"
            options={[
              ["paid", "Płatny"],
              ["account_free", "Bezpłatny dla konta"],
            ]}
            value={str(fields.draftAccess, str(course.access))}
          />
          <Field
            type="number"
            name="minutes"
            label="Szacowany zakres w minutach"
            value={num(fields.minutes, 30)}
            min={1}
            max={30000}
            required
          />
          <Field
            name="cover"
            label="Identyfikator okładki z katalogu"
            value={str(obj(fields.cover).asset)}
            hint="Na przykład excel-od-podstaw."
          />
          <Field
            name="summary"
            label="Krótki opis"
            value={str(fields.summary)}
            maxLength={500}
            required
          />
          <Area
            name="description"
            label="Opis oferty"
            value={str(fields.description)}
            required
            maxLength={15000}
          />
          <Area
            name="goals"
            label="Cele edukacyjne"
            value={lines(fields.goals)}
            hint="Po jednym celu w wierszu."
          />
          <Area
            name="audience"
            label="Dla kogo"
            value={lines(fields.audience)}
          />
          <Area
            name="prerequisites"
            label="Wymagania wstępne"
            value={lines(fields.prerequisites)}
          />
          <Area
            name="formats"
            label="Planowane formaty"
            value={lines(fields.formats)}
            hint={Object.keys(formats).join(", ") + " · jeden format w wierszu"}
          />
          <Area
            name="tags"
            label="Słowa kluczowe"
            value={lines(fields.tags)}
            rows={2}
          />
          <Field
            name="seo_title"
            label="Meta title"
            value={str(obj(fields.seo).title)}
          />
          <Area
            name="seo_description"
            label="Meta description"
            value={str(obj(fields.seo).description)}
            maxLength={400}
            rows={2}
          />
          <Checkbox
            name="certificate"
            label="Kurs obejmuje certyfikat"
            checked={fields.certificate === true}
            value="true"
          />
          <Hidden
            values={fields.certificate === true ? {} : { certificate: "false" }}
          />
          <Checkbox
            name="expert"
            label="Kurs wymaga recenzji eksperckiej"
            checked={fields.expertReview === true}
          />
        </AdminForm>
      </div>
    </Card>
  );
}

function Program({
  course,
  version,
  data,
  ident,
}: {
  course: RecordData;
  version: RecordData;
  data: RecordData;
  ident: Record<string, string | number>;
}) {
  const modules = list(data.modules),
    editable =
      course.status !== "published" ||
      course.current_version !== version.version;
  const path = coursePath(course.id);
  return (
    <div className="adm-stack">
      <Card
        title="Program wersji"
        description="Metadane programu i bezpieczny podgląd treści początkowych."
      >
        <div className="adm-card-body adm-stack">
          {modules.length ? (
            modules.map((module) => (
              <details
                key={num(module.position)}
                className="adm-disclosure"
                open
              >
                <summary>
                  <b>
                    {num(module.position)}. {str(module.title)}
                  </b>
                  <small>{list(module.lessons).length} pozycji</small>
                </summary>
                <ul className="adm-lessons">
                  {list(module.lessons).map((lesson) => (
                    <li key={num(lesson.position)}>
                      <div>
                        <Link
                          className="adm-text-link"
                          href={withQuery(
                            path + "/podglad",
                            {},
                            {
                              wersja: str(version.version),
                              modul: num(module.position),
                              lekcja: num(lesson.position),
                            },
                          )}
                        >
                          {str(lesson.title)}
                        </Link>
                        <small>
                          {str(lesson.format)} · {num(lesson.minutes)} min
                        </small>
                      </div>
                      <Badge
                        status={lesson.has_body === true ? "ready" : "draft"}
                      >
                        {lesson.has_body === true
                          ? "Treść dostępna"
                          : "Pozycja programu"}
                      </Badge>
                      {editable && (
                        <Drawer button="Edytuj" title={str(lesson.title)}>
                          <LessonForm
                            ident={ident}
                            module={num(module.position)}
                            lesson={lesson}
                          />
                        </Drawer>
                      )}
                    </li>
                  ))}
                </ul>
                {editable && (
                  <div className="adm-inline">
                    <Drawer button="Dodaj lekcję" title="Nowa lekcja">
                      <LessonForm
                        ident={ident}
                        module={num(module.position)}
                        lesson={{
                          position:
                            Math.max(
                              0,
                              ...list(module.lessons).map((x) =>
                                num(x.position),
                              ),
                            ) + 1,
                        }}
                      />
                    </Drawer>
                    <Drawer
                      button="Zmień nazwę modułu"
                      title={str(module.title)}
                    >
                      <AdminForm mode="module">
                        <Hidden
                          values={{ ...ident, position: num(module.position) }}
                        />
                        <Field
                          label="Nazwa modułu"
                          name="title"
                          value={str(module.title)}
                          required
                        />
                      </AdminForm>
                    </Drawer>
                  </div>
                )}
              </details>
            ))
          ) : (
            <Empty>W tej wersji nie utworzono modułów.</Empty>
          )}
          {editable && (
            <Drawer button="Dodaj moduł" title="Nowy moduł">
              <AdminForm mode="module" label="Dodaj moduł">
                <Hidden values={ident} />
                <Field
                  label="Pozycja"
                  type="number"
                  name="position"
                  min={1}
                  max={100}
                  value={
                    Math.max(0, ...modules.map((x) => num(x.position))) + 1
                  }
                  required
                />
                <Field label="Nazwa modułu" name="title" required />
              </AdminForm>
            </Drawer>
          )}
        </div>
      </Card>
    </div>
  );
}
function LessonForm({
  ident,
  module,
  lesson,
}: {
  ident: Record<string, string | number>;
  module: number;
  lesson: RecordData;
}) {
  return (
    <AdminForm mode="lesson">
      <Hidden values={{ ...ident, module, position: num(lesson.position) }} />
      <Field
        label="Tytuł lekcji"
        name="title"
        required
        value={str(lesson.title)}
      />
      <Field
        label="Stabilny adres lekcji"
        name="slug"
        required
        value={str(lesson.slug)}
      />
      <Field
        label="Szacowany czas w minutach"
        name="minutes"
        type="number"
        min={1}
        max={600}
        required
        value={num(lesson.minutes, 5)}
      />
      <Select
        name="format"
        label="Format"
        options={[
          ["reading", "Tekst"],
          ["practice", "Ćwiczenie"],
          ["audio", "Audio"],
          ["video", "Wideo"],
        ]}
        value={str(lesson.format, "reading")}
      />
      <Hidden values={{ required: "false", enabled: "false" }} />
      <Checkbox
        name="required"
        label="Lekcja obowiązkowa"
        checked={lesson.required !== false}
      />
      <Checkbox
        name="enabled"
        label="Uwzględnij treść przy publikacji"
        checked={lesson.published === true}
      />
    </AdminForm>
  );
}

export async function CourseDetails({
  id,
  query,
}: {
  id: string;
  query: Query;
}) {
  const { account, mfa } = await need("academy");
  const path = coursePath(id);
  const requested = param(query, "wersja");
  const [detail, category] = await Promise.all([
    readAdmin("admin_catalog", "course", {
      id,
      ...(requested ? { version: requested } : {}),
    }),
    readAdmin("admin_catalog", "categories"),
  ]);
  if (detail.failed) return <ReadProblem />;
  if (!detail.data) notFound();
  const data = obj(detail.data),
    course = obj(data.course),
    version = obj(data.version),
    fields = obj(version.catalog_fields),
    editorial = obj(data.editorial);
  const ident = {
    id,
    version: str(version.version),
    revision: num(editorial.revision),
  };
  const tab = param(query, "tab", "informacje");
  const prices = list(data.prices),
    modules = list(data.modules);
  const real = modules
    .flatMap((m) => list(m.lessons))
    .filter((l) => l.has_body === true).length;
  return (
    <>
      <PageTitle
        title={str(version.title)}
        kicker={`Kurs · ${id} · wersja ${ident.version}`}
        description={str(
          fields.summary,
          "Uzupełnij dane i program w wersji roboczej.",
        )}
        action={
          <>
            <Badge status={course.archived_at ? "archived" : course.status} />
            <Badge status={str(editorial.workflow, "planned")} />
            {course.status !== "draft" && !course.archived_at && (
              <LinkButton href={`/kursy/${str(course.slug)}`} secondary>
                Podgląd oferty <ArrowUpRight size={15} />
              </LinkButton>
            )}
          </>
        }
      />
      <Tabs active={tab} tabs={detailTabs} path={path} query={query} />
      {tab === "edycja" && (
        <CourseEditor
          ident={ident}
          course={course}
          version={version}
          categories={list(category.data)}
          fields={fields}
        />
      )}
      {tab === "program" && (
        <Program course={course} version={version} data={data} ident={ident} />
      )}
      {tab === "jakosc" && (
        <Publication
          course={course}
          fields={fields}
          editorial={editorial}
          technical={obj(data.checks)}
          ident={ident}
          mayPublish={can(account.role, "publish")}
          mfa={mfa}
        />
      )}
      {tab === "informacje" && (
        <div className="adm-columns">
          <Card title="Program i oferta">
            <dl className="adm-card-body adm-details">
              {[
                ["Identyfikator", id],
                ["Slug", str(course.slug)],
                ["Poziom", levels[str(version.level) as keyof typeof levels]],
                ["Cena", fmtPrice(prices[0]?.amount_grosze)],
                ["Moduły", modules.length],
                ["Lekcje z treścią", real],
                ["Planowane lekcje", num(fields.lessonCount)],
                ["Status publikacji", statusLabels[str(course.status)]],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <Card
            title="Przygotowanie wersji"
            description="Sprawdź pozycje blokujące publikację."
          >
            <div className="adm-card-body adm-stack">
              <div className="adm-inline">
                <strong>
                  {
                    Object.values(obj(data.checks)).filter((x) => x === true)
                      .length
                  }{" "}
                  / {checks.length}
                </strong>
                <span>automatycznych warunków</span>
              </div>
              <LinkButton
                href={withQuery(path, query, { tab: "jakosc" })}
                secondary
              >
                Otwórz checklistę
              </LinkButton>
              <LinkButton
                href={withQuery(path, query, { tab: "edycja" })}
                secondary
              >
                Edytuj dane kursu
              </LinkButton>
            </div>
          </Card>
        </div>
      )}
      {tab === "oferta" && (
        <Card
          title="Podgląd roboczej oferty"
          description={`/kursy/${str(course.slug)}`}
        >
          <div className="adm-card-body adm-stack">
            <p>{str(fields.description, "Opis czeka na uzupełnienie.")}</p>
            <ul>
              {strings(fields.goals).map((goal) => (
                <li key={goal}>{goal}</li>
              ))}
            </ul>
            <LinkButton
              href={withQuery(path, query, { tab: "edycja" })}
              secondary
            >
              Edytuj ofertę
            </LinkButton>
          </div>
        </Card>
      )}
      {tab === "materialy" && (
        <Card title="Materiały kursu">
          <div className="adm-card-body">
            <LinkButton
              href={withQuery(adminHref("materialy"), {}, { course: id })}
            >
              Otwórz bibliotekę kursu
            </LinkButton>
          </div>
        </Card>
      )}
      {(tab === "quizy" || tab === "egzamin") && (
        <Card title={tab === "quizy" ? "Quizy kursu" : "Egzamin końcowy"}>
          <Table
            caption="Skonfigurowane testy"
            rows={list(data.assessment).filter((row) =>
              tab === "quizy" ? row.kind !== "final" : row.kind === "final",
            )}
            keyOf={(row) => str(row.id)}
            columns={[
              {
                title: "Nazwa",
                cell: (row) => (
                  <Link href={adminHref(`egzaminy/${str(row.id)}`)}>
                    {str(row.title)}
                  </Link>
                ),
              },
              {
                title: "Status",
                cell: (row) => (
                  <Badge status={row.current ? "published" : "draft"} />
                ),
              },
            ]}
          />
          <div className="adm-card-body">
            <LinkButton
              href={withQuery(adminHref("egzaminy"), {}, { course: id })}
              secondary
            >
              Konfiguracja egzaminów
            </LinkButton>
          </div>
        </Card>
      )}
      {tab === "certyfikat" && (
        <Card title="Program certyfikacji">
          <div className="adm-card-body">
            {can(account.role, "publish") ? (
              <AdminForm
                mode="certificate_program"
                label="Zapisz program certyfikacji"
                critical
                mfa={mfa}
              >
                <Hidden values={{ ...ident, course: id }} />
                <Area
                  name="competencies"
                  label="Kompetencje potwierdzane dokumentem"
                  hint="Od jednej do pięciu pozycji, po jednej w wierszu."
                  value={lines(obj(data.certificate).competencies)}
                  required
                />
                <Field
                  name="estimated"
                  label="Szacowany zakres nauki w minutach"
                  type="number"
                  min={1}
                  max={30000}
                  value={
                    typeof obj(data.certificate).estimated_minutes === "number"
                      ? num(obj(data.certificate).estimated_minutes)
                      : undefined
                  }
                />
                <Field
                  name="reason"
                  label="Uzasadnienie"
                  required
                  maxLength={600}
                />
              </AdminForm>
            ) : (
              <p>
                {strings(obj(data.certificate).competencies).join(" · ") ||
                  "Brak programu certyfikacji."}
              </p>
            )}
          </div>
        </Card>
      )}
      {tab === "cennik" && (
        <Card title="Historia cen">
          <Table
            caption="Historia cen kursu"
            rows={prices}
            keyOf={(row) => num(row.id)}
            columns={[
              { title: "Kwota", cell: (row) => fmtPrice(row.amount_grosze) },
              { title: "Od", cell: (row) => adminDate(row.starts_at, true) },
              {
                title: "Do",
                cell: (row) =>
                  row.ends_at ? adminDate(row.ends_at, true) : "Obowiązuje",
              },
            ]}
          />
          {can(account.role, "pricing") && (
            <div className="adm-card-body">
              <LinkButton
                href={withQuery(adminHref("cennik"), {}, { q: id })}
                secondary
              >
                Zarządzaj ceną
              </LinkButton>
            </div>
          )}
        </Card>
      )}
      {tab === "seo" && (
        <Card title="Metadane wyszukiwarki">
          <div className="adm-card-body adm-stack">
            <dl className="adm-details">
              <div>
                <dt>Tytuł</dt>
                <dd>{str(obj(fields.seo).title, "Brak")}</dd>
              </div>
              <div>
                <dt>Opis</dt>
                <dd>{str(obj(fields.seo).description, "Brak")}</dd>
              </div>
            </dl>
            <LinkButton
              href={withQuery(path, query, { tab: "edycja" })}
              secondary
            >
              Edytuj metadane kursu
            </LinkButton>
          </div>
        </Card>
      )}
      {tab === "kursanci" && (
        <Card title="Kursanci">
          <div className="adm-card-body adm-stack">
            {typeof data.learners === "number" ? (
              <>
                <b>{data.learners} zapisów</b>
                <LinkButton
                  href={withQuery(adminHref("dostepy"), {}, { q: id })}
                  secondary
                >
                  Sprawdź dostępy
                </LinkButton>
              </>
            ) : (
              <Empty>Widok klientów wymaga uprawnień.</Empty>
            )}
          </div>
        </Card>
      )}
      {tab === "wersje" && (
        <Card title="Wersje kursu">
          <div className="adm-card-body adm-stack">
            <div className="adm-inline">
              {strings(data.versions).map((value) => (
                <Link
                  key={value}
                  className="adm-button adm-secondary"
                  href={withQuery(path, query, { wersja: value })}
                >
                  {value}
                  {course.current_version === value ? " · bieżąca" : ""}
                </Link>
              ))}
            </div>
            <AdminForm mode="copy_version" label="Utwórz kolejną wersję">
              <Hidden values={ident} />
              <Field
                label="Numer nowej wersji"
                name="new_version"
                placeholder="1.1.0"
                required
              />
            </AdminForm>
          </div>
        </Card>
      )}
      {tab === "historia" && (
        <Card title="Historia zmian">
          <Table
            rows={list(data.history)}
            keyOf={(row) => `${row.created_at}:${row.action}`}
            caption="Operacje dotyczące kursu"
            columns={[
              { title: "Operacja", cell: (row) => str(row.action) },
              { title: "Data", cell: (row) => adminDate(row.created_at, true) },
            ]}
          />
        </Card>
      )}
    </>
  );
}
