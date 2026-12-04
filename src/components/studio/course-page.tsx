import { notFound } from "next/navigation";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  ClipboardList,
  FileText,
  FolderOpen,
  ListTree,
} from "lucide-react";
import { adminHref, can } from "@/lib/admin/access";
import {
  adminDate,
  list,
  need,
  num,
  obj,
  param,
  readAdmin,
  str,
  type Query,
  type RecordData,
} from "@/lib/admin/data";
import { studioCourse, studioRead, teachingPath } from "@/lib/studio/data";
import {
  Badge,
  Card,
  Empty,
  LinkButton,
  PageTitle,
  ReadProblem,
  Table,
} from "@/components/admin/ui";
import { Area, Drawer, Field, Hidden, Select } from "@/components/admin/forms";
import { UploadMaterial } from "@/components/admin/upload";
import { StudioForm } from "./editor";
import { ProgramOrder } from "./course-tools";
import { HandbookPanel } from "./jobs";
import { StudioProjectPackages } from "./project-packages";

export const sections = [
  ["", "Przegląd"],
  ["program", "Program"],
  ["materialy", "Materiały"],
  ["podrecznik", "Podręcznik"],
  ["egzaminy", "Egzaminy"],
  ["jakosc", "Kontrola jakości"],
  ["recenzja", "Recenzja"],
];

function idFields(id: string, version: string, revision: number) {
  return { course: id, version, revision };
}
function Program({
  program,
  id,
  version,
  revision,
  locked,
}: {
  program: RecordData[];
  id: string;
  version: string;
  revision: number;
  locked: boolean;
}) {
  const values = idFields(id, version, revision);
  return (
    <div className="adm-stack">
      <Card
        title="Struktura programu"
        description="Kolejność zmienia pozycję w widoku, zachowując stabilne adresy i klucze lekcji."
        action={
          !locked ? (
            <div className="adm-inline">
              <Drawer title="Nowy moduł" button="Dodaj moduł">
                <StudioForm mode="module" label="Dodaj moduł">
                  <Hidden values={values} />
                  <Field name="title" label="Nazwa modułu" required />
                </StudioForm>
              </Drawer>
              {program.length > 1 && (
                <Drawer title="Kolejność modułów" button="Uporządkuj moduły">
                  <ProgramOrder
                    key={revision}
                    course={id}
                    version={version}
                    revision={revision}
                    items={program.map((row) => ({
                      id: num(row.number),
                      label: str(row.title),
                    }))}
                  />
                </Drawer>
              )}
            </div>
          ) : null
        }
      >
        <div className="adm-card-body adm-stack">
          {program.length ? (
            program.map((row, index) => {
              const lessonRows = list(row.lessons),
                moduleNumber = num(row.number);
              return (
                <details className="studio-module" key={moduleNumber} open>
                  <summary>
                    <span>{String(index + 1).padStart(2, "0")}</span>
                    <b>{str(row.title)}</b>
                    <small>
                      {
                        lessonRows.filter((lesson) => lesson.ready === true)
                          .length
                      }
                      /{lessonRows.length} z treścią
                    </small>
                  </summary>
                  <div className="studio-module-body">
                    {lessonRows.length ? (
                      <ol>
                        {lessonRows.map((lesson) => (
                          <li key={num(lesson.number)}>
                            <BookOpen size={16} />
                            <div>
                              {lesson.slug ? (
                                <Link
                                  className="adm-text-link"
                                  href={teachingPath(
                                    id,
                                    "lekcje/" +
                                      encodeURIComponent(str(lesson.slug)),
                                    version,
                                  )}
                                >
                                  {str(lesson.title)}
                                </Link>
                              ) : (
                                <b>{str(lesson.title)}</b>
                              )}
                              <small>
                                {num(lesson.minutes)} min ·{" "}
                                {lesson.required ? "Wymagana" : "Dodatkowa"}
                              </small>
                            </div>
                            <div className="adm-inline">
                              <Badge
                                status={
                                  lesson.ready === true ? "ready" : "planned"
                                }
                              >
                                {lesson.ready === true
                                  ? "Treść zapisana"
                                  : "Plan"}
                              </Badge>
                              {Boolean(lesson.slug) &&
                                !locked &&
                                program.length > 1 && (
                                  <Drawer
                                    title={
                                      "Przenieś lekcję: " + str(lesson.title)
                                    }
                                    button="Przenieś"
                                  >
                                    <StudioForm
                                      mode="relocate"
                                      label="Przenieś do modułu"
                                    >
                                      <Hidden
                                        values={{
                                          ...values,
                                          lesson: str(lesson.slug),
                                        }}
                                      />
                                      <Select
                                        name="destination"
                                        label="Moduł docelowy"
                                        required
                                        options={program
                                          .filter(
                                            (entry) =>
                                              num(entry.number) !==
                                              moduleNumber,
                                          )
                                          .map((entry) => [
                                            String(num(entry.number)),
                                            str(entry.title),
                                          ])}
                                      />
                                    </StudioForm>
                                  </Drawer>
                                )}
                            </div>
                            {!lesson.slug && !locked && (
                              <Link
                                className="adm-text-link"
                                href={adminHref(
                                  "kursy/" +
                                    id +
                                    "?tab=program&wersja=" +
                                    version,
                                )}
                              >
                                Ustaw slug
                              </Link>
                            )}
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <Empty>W tym module nie ma jeszcze lekcji.</Empty>
                    )}
                    {!locked && (
                      <div className="adm-inline">
                        <Drawer title="Nowa lekcja" button="Dodaj lekcję">
                          <StudioForm mode="lesson" label="Dodaj lekcję">
                            <Hidden
                              values={{ ...values, module: moduleNumber }}
                            />
                            <Field label="Tytuł" name="title" required />
                            <Field
                              label="Stabilny adres lekcji"
                              name="slug"
                              required
                            />
                          </StudioForm>
                        </Drawer>
                        <Drawer title="Zmień nazwę modułu" button="Zmień nazwę">
                          <StudioForm mode="module">
                            <Hidden
                              values={{ ...values, module: moduleNumber }}
                            />
                            <Field
                              label="Nazwa modułu"
                              name="title"
                              value={str(row.title)}
                              required
                            />
                          </StudioForm>
                        </Drawer>
                        {lessonRows.length > 1 && (
                          <Drawer
                            title="Kolejność lekcji"
                            button="Uporządkuj lekcje"
                          >
                            <ProgramOrder
                              key={revision}
                              course={id}
                              version={version}
                              revision={revision}
                              module={moduleNumber}
                              items={lessonRows.map((lesson) => ({
                                id: num(lesson.number),
                                label: str(lesson.title),
                              }))}
                            />
                          </Drawer>
                        )}
                      </div>
                    )}
                  </div>
                </details>
              );
            })
          ) : (
            <Empty>Dodaj pierwszy moduł programu.</Empty>
          )}
        </div>
      </Card>
    </div>
  );
}

const checkNames: Record<string, string> = {
  catalog: "Metadane katalogu",
  cover: "Okładka",
  goals: "Cele kursu",
  requirements: "Wymagania wstępne",
  program: "Program",
  lessons: "Treść lekcji",
  materials: "Materiały",
  handbook: "Podręcznik",
  quizzes: "Quizy",
  exam: "Egzamin",
  certificate: "Certyfikat",
  seo: "Metadane SEO",
  price: "Cena",
};
async function Quality({
  id,
  version,
  review,
}: {
  id: string;
  version: string;
  review: boolean;
}) {
  const snapshot = await studioRead("quality", { course: id, version });
  const data = obj(snapshot.data),
    checks = obj(data.checks),
    lessons = list(data.lessons);
  const known = num(data.open);
  if (snapshot.failed) return <ReadProblem />;
  return (
    <div className="adm-stack">
      {review && (
        <Card
          title="Recenzja merytoryczna"
          description="Przejrzyj treści, ćwiczenia i uwagi do bloków. Niezależne zatwierdzenie odbywa się w istniejącym obiegu administracji."
        >
          <div className="adm-card-body adm-inline">
            <Badge status={known ? "changes" : "ready"}>
              {known} otwartych uwag
            </Badge>
            <LinkButton
              href={adminHref("kursy/" + id + "?tab=jakosc&wersja=" + version)}
              secondary
            >
              Przekazanie do recenzji i decyzja <ArrowUpRight size={15} />
            </LinkButton>
          </div>
        </Card>
      )}
      <Card
        title="Warunki techniczne"
        description="Wynik weryfikuje strukturę i powiązania. Poprawność merytoryczną potwierdza recenzent."
      >
        <div className="studio-checks">
          {Object.entries(checks).map(([key, value]) => (
            <div key={key}>
              <b>{checkNames[key] ?? key}</b>
              <Badge status={value === true ? "ready" : "changes"}>
                {value === true ? "Spełnione" : "Do uzupełnienia"}
              </Badge>
            </div>
          ))}
        </div>
      </Card>
      <Card
        title="Kontrola poszczególnych lekcji"
        description="Powtarzające się bloki i brak praktyki są wskazówkami do recenzji."
      >
        <Table
          caption="Walidacja lekcji"
          rows={lessons}
          keyOf={(row) => str(row.slug, str(row.title))}
          columns={[
            {
              title: "Lekcja",
              cell: (row) =>
                row.slug ? (
                  <Link
                    href={teachingPath(id, "lekcje/" + str(row.slug), version)}
                  >
                    {str(row.title)}
                  </Link>
                ) : (
                  str(row.title)
                ),
            },
            {
              title: "Treść",
              cell: (row) => (
                <Badge status={row.shape === true ? "ready" : "changes"}>
                  {row.shape === true
                    ? "Poprawna"
                    : row.body
                      ? "Uzupełnij"
                      : "Brak treści"}
                </Badge>
              ),
            },
            {
              title: "Załączniki",
              cell: (row) =>
                row.links === true
                  ? "Powiązane"
                  : row.body
                    ? "Do sprawdzenia"
                    : "—",
            },
            {
              title: "Praktyka",
              cell: (row) =>
                row.practice === true
                  ? "Jest"
                  : row.body
                    ? "Sprawdź zakres"
                    : "—",
            },
            {
              title: "Rozwiązanie",
              cell: (row) =>
                row.solution === true ? "Jest" : row.body ? "Do oceny" : "—",
            },
            {
              title: "Powtórzenia",
              cell: (row) =>
                row.duplicate === true ? "Identyczne bloki" : "—",
            },
          ]}
        />
      </Card>
    </div>
  );
}
async function Materials({ id, version }: { id: string; version: string }) {
  const response = await readAdmin("admin_media", "list", {
    course: id,
    size: 60,
  });
  const records = list(obj(response.data).rows).filter(
    (row) => row.version === version,
  );
  return (
    <Card
      title="Materiały robocze i edukacyjne"
      description="Widoczność dla kursanta zależy od wydania, lekcji i uprawnienia."
      action={
        <Drawer title="Dodaj materiał" button="Prześlij plik">
          <UploadMaterial course={id} />
        </Drawer>
      }
    >
      {response.failed ? (
        <ReadProblem />
      ) : (
        <Table
          caption="Materiały wydania"
          rows={records}
          keyOf={(row) => str(row.id)}
          columns={[
            {
              title: "Materiał",
              cell: (row) => (
                <Link href={adminHref("materialy/pobierz/" + str(row.id))}>
                  {str(row.display_name, "Materiał edukacyjny")}
                </Link>
              ),
            },
            { title: "Lekcja", cell: (row) => str(row.outline_title) },
            {
              title: "Format",
              cell: (row) => str(row.content_type, str(row.kind)),
            },
            {
              title: "Rozmiar",
              cell: (row) => (num(row.byte_size) / 1024).toFixed(1) + " kB",
            },
            {
              title: "Status",
              cell: (row) => (
                <Badge
                  status={row.published === true ? "published" : "draft"}
                />
              ),
            },
          ]}
        />
      )}
    </Card>
  );
}

function Summary({
  id,
  version,
  data,
  program,
  locked,
  mayReview,
}: {
  id: string;
  version: string;
  data: RecordData;
  program: RecordData[];
  locked: boolean;
  mayReview: boolean;
}) {
  const assignment = obj(data.assignment),
    tasks = list(data.tasks),
    sources = list(data.sources);
  return (
    <div className="adm-stack">
      <div className="studio-summary-grid">
        {(
          [
            ["program", ListTree, "Program kursu", program.length + " modułów"],
            ["materialy", FolderOpen, "Materiały", "Pliki i ilustracje"],
            ["podrecznik", FileText, "Podręcznik", "Ustawienia generowania"],
            ["jakosc", ClipboardList, "Kontrola jakości", "Bramka gotowości"],
          ] as const
        ).map(([route, Icon, title, summary]) => (
          <Link
            className="studio-feature"
            key={route}
            href={teachingPath(id, route, version)}
          >
            <Icon size={22} />
            <b>{title}</b>
            <span>{summary}</span>
            <ArrowUpRight size={16} />
          </Link>
        ))}
      </div>
      <div className="adm-columns">
        <Card
          title="Zadania produkcyjne"
          action={
            !locked ? (
              <Drawer title="Nowe zadanie" button="Dodaj zadanie">
                <StudioForm mode="task">
                  <Hidden values={{ course: id, version }} />
                  <Field name="title" label="Treść zadania" required />
                </StudioForm>
              </Drawer>
            ) : null
          }
        >
          <div className="adm-card-body adm-stack">
            {tasks.length ? (
              tasks.map((item) => (
                <div className="studio-history" key={str(item.id)}>
                  <b>{str(item.title)}</b>
                  <Badge status={item.done ? "ready" : "planned"} />
                  {!locked && (
                    <StudioForm
                      mode="task"
                      label={item.done ? "Otwórz ponownie" : "Zakończ zadanie"}
                    >
                      <Hidden
                        values={{
                          course: id,
                          version,
                          id: str(item.id),
                          done: item.done !== true,
                        }}
                      />
                    </StudioForm>
                  )}
                </div>
              ))
            ) : (
              <Empty>Brak zadań w tym wydaniu.</Empty>
            )}
          </div>
        </Card>
        <Card title="Aktualność i odpowiedzialność">
          <div className="adm-card-body adm-stack">
            <Badge status={assignment.update_needed ? "changes" : "ready"}>
              {assignment.update_needed
                ? "Do aktualizacji"
                : "Bez flagi aktualizacji"}
            </Badge>
            <p>Operator: {str(assignment.owner_id, "Nieprzypisany")}</p>
            {mayReview && !locked && (
              <Drawer title="Przydziel odpowiedzialność" button="Zmień">
                <StudioForm mode="assign">
                  <Hidden values={{ course: id, version }} />
                  <Field
                    name="owner"
                    label="Identyfikator konta operatora (UUID)"
                    value={str(assignment.owner_id)}
                  />
                  <label className="adm-check">
                    <input
                      name="update"
                      type="checkbox"
                      defaultChecked={assignment.update_needed === true}
                    />{" "}
                    Wymaga aktualizacji
                  </label>
                </StudioForm>
              </Drawer>
            )}
          </div>
        </Card>
      </div>
      <Card
        title="Źródła i prawa do materiałów"
        action={
          !locked ? (
            <Drawer title="Dopisz źródło" button="Dodaj źródło">
              <StudioForm mode="source">
                <Hidden values={{ course: id, version }} />
                <Field name="code" label="Stabilny kod" required />
                <Field name="title" label="Tytuł" required />
                <Field name="publisher" label="Autor lub wydawca" required />
                <Field
                  name="url"
                  type="url"
                  label="Adres HTTPS"
                  required
                  maxLength={1000}
                />
                <Select
                  name="kind"
                  label="Rodzaj"
                  options={[
                    ["documentation", "Dokumentacja"],
                    ["original", "Materiał oryginalny"],
                    ["reference", "Odniesienie"],
                    ["license", "Licencja"],
                  ]}
                />
                <Field name="accessed" label="Data dostępu" type="date" />
                <Field
                  name="checked"
                  label="Data ostatniego sprawdzenia"
                  type="date"
                />
                <Field name="software" label="Wersja opisywanego programu" />
                <Field name="license" label="Licencja" />
                <Area
                  name="lessons"
                  label="Slugi powiązanych lekcji"
                  rows={2}
                />
              </StudioForm>
            </Drawer>
          ) : null
        }
      >
        <Table
          caption="Źródła kursu"
          rows={sources}
          keyOf={(row) => str(row.code)}
          columns={[
            {
              title: "Źródło",
              cell: (row) => (
                <a href={str(row.url)} target="_blank" rel="noreferrer">
                  {str(row.title)}
                </a>
              ),
            },
            { title: "Wydawca", cell: (row) => str(row.publisher) },
            { title: "Kontrola", cell: (row) => adminDate(row.checked) },
            {
              title: "Licencja",
              cell: (row) => str(row.license, "Do sprawdzenia"),
            },
          ]}
        />
      </Card>
    </div>
  );
}

export async function StudioCoursePage({
  id,
  section = "",
  query,
}: {
  id: string;
  section?: string;
  query: Query;
}) {
  const { account } = await need("academy");
  const { data, course, version, program, failed } = await studioCourse(
    id,
    param(query, "wersja"),
  );
  if (failed) return <ReadProblem />;
  if (!sections.some(([key]) => key === section)) notFound();
  const edition = str(version.version),
    locked =
      course.status === "published" && course.current_version === edition;
  const revision = num(version.studio_revision);
  const active = program.flatMap((m) => list(m.lessons)).find((l) => l.slug);
  return (
    <>
      <PageTitle
        title={str(version.title)}
        kicker={id + " · Kursavio Studio"}
        description={"Wydanie " + edition}
        action={
          <>
            <Badge
              status={
                locked
                  ? "published"
                  : str(obj(data.editorial).workflow, "preparing")
              }
            />
            <LinkButton
              href={adminHref("kursy/" + id + "?tab=wersje&wersja=" + edition)}
              secondary
            >
              Historia wydań
            </LinkButton>
            {active && (
              <LinkButton
                href={teachingPath(id, "lekcje/" + str(active.slug), edition)}
              >
                Otwórz lekcję
              </LinkButton>
            )}
          </>
        }
      />
      <nav className="adm-tabs" aria-label="Sekcje Studia">
        {sections.map(([key, title]) => (
          <Link
            key={key}
            href={teachingPath(id, key, edition)}
            aria-current={section === key ? "page" : undefined}
          >
            {title}
          </Link>
        ))}
      </nav>
      {section === "" && (
        <Summary
          id={id}
          version={edition}
          data={data}
          program={program}
          locked={locked}
          mayReview={can(account.role, "publish")}
        />
      )}
      {section === "program" && (
        <Program
          id={id}
          version={edition}
          revision={revision}
          program={program}
          locked={locked}
        />
      )}
      {section === "materialy" && (
        <>
          <Materials id={id} version={edition} />
          <StudioProjectPackages
            id={id}
            version={edition}
            reviewer={can(account.role, "publish")}
            state={param(query, "projekt")}
          />
        </>
      )}
      {section === "podrecznik" && (
        <HandbookPanel
          id={id}
          version={edition}
          revision={revision}
          title={str(version.title)}
          cover={str(obj(obj(version.catalog_fields).cover).asset)}
          hasLessons={program.some((m) =>
            list(m.lessons).some((l) => l.ready === true),
          )}
        />
      )}
      {(section === "jakosc" || section === "recenzja") && (
        <Quality id={id} version={edition} review={section === "recenzja"} />
      )}
      {section === "egzaminy" && (
        <Card
          title="Quizy i egzamin kursu"
          action={
            <LinkButton href={adminHref("egzaminy?course=" + id)} secondary>
              Konfigurator egzaminów
            </LinkButton>
          }
        >
          <Table
            rows={list(data.assessment)}
            keyOf={(row) => str(row.id)}
            caption="Sprawdziany wydania"
            columns={[
              {
                title: "Nazwa",
                cell: (row) => (
                  <Link href={adminHref("egzaminy/" + str(row.id))}>
                    {str(row.title)}
                  </Link>
                ),
              },
              {
                title: "Typ",
                cell: (row) =>
                  row.kind === "final" ? "Egzamin końcowy" : "Quiz",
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
            <LinkButton href={adminHref("banki-pytan?q=" + id)} secondary>
              Banki pytań
            </LinkButton>
          </div>
        </Card>
      )}
    </>
  );
}
