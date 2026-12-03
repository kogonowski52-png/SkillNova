import { z } from "zod";
import Link from "next/link";
import { notFound } from "next/navigation";
import { questionKinds } from "@/lib/admin/question-kinds";
import { questionContext, choice, questionKind } from "@/domain/assessment";
import { adminHref, can } from "@/lib/admin/access";
import {
  list,
  need,
  num,
  obj,
  param,
  queryFilters,
  readAdmin,
  str,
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
import { QuestionEditor, QuestionPreview } from "./question-editor";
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

const quizKinds: Option[] = [
  ["final", "Egzamin końcowy"],
  ["module", "Quiz modułowy"],
  ["lesson", "Quiz lekcyjny"],
  ["knowledge", "Test wiedzy"],
];
const quizLabel = (value: unknown) =>
  quizKinds.find(([kind]) => kind === value)?.[1] ?? str(value);
const questionLabel = (value: unknown) =>
  questionKinds.find(([kind]) => kind === value)?.[1] ?? str(value);
const bankPath = (id: unknown) => adminHref("banki-pytan/" + str(id));
const examPath = (id: unknown) => adminHref("egzaminy/" + str(id));
export async function Banks({ query }: { query: Query }) {
  await need("questions");
  const response = await readAdmin(
    "admin_assessments",
    "banks",
    queryFilters(query, ["q"]),
  );
  const result = obj(response.data),
    path = adminHref("banki-pytan");
  return (
    <>
      <PageTitle
        title="Banki pytań"
        kicker="Akademia"
        description="Wersjonowane pytania przypisane do programu kursu."
        action={
          <Drawer title="Utwórz bank pytań" button="Dodaj bank">
            <AdminForm mode="bank" label="Utwórz bank">
              <Field name="title" label="Nazwa banku" required />
              <Field
                name="course"
                label="Identyfikator kursu"
                placeholder="SN-001"
                required
              />
              <Field
                name="version"
                label="Wersja kursu"
                placeholder="1.0.0"
                required
              />
            </AdminForm>
          </Drawer>
        }
      />
      <Card>
        <Filters path={path} query={query} search="Szukaj banku lub kursu" />
        {response.failed ? (
          <ReadProblem />
        ) : (
          <Table
            caption="Banki pytań"
            rows={list(result.rows)}
            keyOf={(row) => str(row.id)}
            columns={[
              {
                title: "Bank pytań",
                cell: (row) => (
                  <Link href={bankPath(row.id)}>{str(row.title)}</Link>
                ),
              },
              {
                title: "Kurs",
                cell: (row) => (
                  <>
                    <b>{str(row.course_title)}</b>
                    <small>
                      {str(row.course_id)} · {str(row.course_version)}
                    </small>
                  </>
                ),
              },
              { title: "Liczba pytań", cell: (row) => num(row.count) },
              {
                title: "Operacje",
                cell: (row) => <Link href={bankPath(row.id)}>Otwórz bank</Link>,
              },
            ]}
          />
        )}
        <PageNav data={result} query={query} path={path} />
      </Card>
    </>
  );
}
export async function Bank({ id, query }: { id: string; query: Query }) {
  const { mfa } = await need("questions");
  if (!z.uuid().safeParse(id).success) notFound();
  const response = await readAdmin(
    "admin_assessments",
    "bank",
    queryFilters(query, ["q", "kind", "quality"], { id }),
  );
  const result = obj(response.data),
    bank = obj(result.bank),
    path = bankPath(id);
  if (response.failed) return <ReadProblem />;
  if (!bank.id) notFound();
  return (
    <>
      <PageTitle
        title={str(bank.title)}
        kicker="Bank pytań"
        description={
          str(bank.course_id) + " · wersja " + str(bank.course_version)
        }
        action={
          <Drawer title="Nowe pytanie" button="Dodaj pytanie">
            <QuestionEditor
              bank={id}
              initial={{}}
              edition={1}
              revision={0}
              mfa={mfa}
            />
          </Drawer>
        }
      />
      <Card>
        <Filters
          path={path}
          query={query}
          search="Kod, temat lub podobne sformułowanie"
          filters={[
            { name: "kind", label: "Mechanika", options: questionKinds },
            {
              name: "quality",
              label: "Recenzja",
              options: [
                ["draft", "Szkic"],
                ["reviewed", "Sprawdzony"],
                ["expert-pending", "Do recenzji eksperckiej"],
                ["expert-approved", "Zatwierdzony ekspercko"],
              ],
            },
          ]}
        />
        <Table
          caption="Pytania w banku"
          rows={list(result.rows)}
          keyOf={(row) => str(row.id)}
          columns={[
            {
              title: "Pytanie",
              cell: (row) => (
                <>
                  <Link href={adminHref("pytania/" + str(row.id))}>
                    {str(row.prompt)}
                  </Link>
                  <small>
                    {str(row.code)} · wydanie {num(row.edition)}
                  </small>
                </>
              ),
            },
            { title: "Mechanika", cell: (row) => questionLabel(row.kind) },
            { title: "Moduł", cell: (row) => num(row.module_position) },
            { title: "Punkty", cell: (row) => num(row.points) },
            {
              title: "Recenzja",
              cell: (row) => <Badge status={row.quality} />,
            },
            {
              title: "Pula",
              cell: (row) => (row.published ? "Zatwierdzone" : "Robocze"),
            },
          ]}
        />
        <PageNav data={result} query={query} path={path} />
      </Card>
    </>
  );
}
export async function Question({ id, query }: { id: string; query: Query }) {
  const { account, mfa } = await need("questions");
  if (!z.uuid().safeParse(id).success) notFound();
  const edition = param(query, "wydanie");
  const response = await readAdmin("admin_assessments", "question", {
    id,
    ...(edition ? { edition } : {}),
  });
  if (response.failed) return <ReadProblem />;
  if (!response.data) notFound();
  const record = obj(response.data),
    question = obj(record.question),
    kind = questionKind.safeParse(question.kind);
  const content = questionContext.safeParse(obj(question.data).context),
    choices = z.array(choice).safeParse(question.choices);
  return (
    <>
      <PageTitle
        title="Edycja pytania"
        kicker={str(question.code) + " · wydanie " + num(question.edition)}
        description={str(question.prompt)}
        action={
          <>
            <Badge status={question.quality} />
            <LinkButton href={bankPath(record.bank)} secondary>
              Wróć do banku
            </LinkButton>
          </>
        }
      />
      <div className="adm-columns">
        <Card title="Treść i klucz">
          <div className="adm-card-body">
            <QuestionEditor
              id={id}
              bank={str(record.bank)}
              edition={num(question.edition)}
              revision={num(record.revision)}
              initial={question}
              mfa={mfa}
            />
          </div>
        </Card>
        <div className="adm-stack">
          <Card
            title="Podgląd kursanta"
            description={questionLabel(question.kind)}
          >
            <div className="adm-card-body adm-stack">
              <strong>{str(question.prompt)}</strong>
              {kind.success && content.success && choices.success ? (
                <QuestionPreview
                  question={{
                    position: 1,
                    kind: kind.data,
                    prompt: str(question.prompt),
                    points: num(question.points),
                    choices: choices.data,
                    context: {
                      context: content.data,
                      ...(Array.isArray(obj(question.data).left)
                        ? { left: obj(question.data).left as string[] }
                        : {}),
                    },
                    answer: null,
                    flagged: false,
                    revision: 0,
                  }}
                />
              ) : (
                <Empty>Brak prawidłowych danych podglądu.</Empty>
              )}
            </div>
          </Card>
          {can(account.role, "publish") && question.published !== true && (
            <Card
              title="Kontrola jakości"
              description="Zatwierdzona wersja trafia do puli dostępnej przy nowej aktywacji egzaminu."
            >
              <div className="adm-card-body">
                <AdminForm
                  mode="approve"
                  label="Zatwierdź pytanie"
                  critical
                  mfa={mfa}
                >
                  <Hidden
                    values={{
                      id,
                      edition: num(question.edition),
                      revision: num(record.revision),
                    }}
                  />
                  <Select
                    name="state"
                    label="Rodzaj recenzji"
                    options={[
                      ["reviewed", "Sprawdzone"],
                      ["expert-approved", "Zatwierdzone ekspercko"],
                    ]}
                    value={
                      question.quality === "expert-pending"
                        ? "expert-approved"
                        : "reviewed"
                    }
                  />
                  <Area
                    label="Uzasadnienie i wynik recenzji"
                    name="reason"
                    required
                    maxLength={600}
                  />
                </AdminForm>
              </div>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

function ExamForm({ row, bank }: { row: RecordData; bank?: string }) {
  const current = row.current === true;
  const hasId = typeof row.id === "string";
  const config = (
    <>
      <Hidden
        values={{
          ...(hasId ? { id: str(row.id), slug: str(row.slug) } : {}),
          revision: num(row.admin_revision),
          new_edition: current,
          ...(row.bank_id ? { bank_id: str(row.bank_id) } : {}),
        }}
      />
      {!hasId && <Field name="slug" label="Stabilny adres egzaminu" required />}
      {!row.bank_id && (
        <Field
          name="bank_id"
          label="Identyfikator banku (UUID)"
          value={bank}
          required
        />
      )}
      <Field
        name="title"
        label="Nazwa egzaminu"
        value={str(row.title)}
        required
      />
      <Select
        name="kind"
        label="Typ"
        value={str(row.kind, "final")}
        options={quizKinds}
      />
      <Area
        name="summary"
        label="Zakres i zasady"
        value={str(row.summary)}
        required
        maxLength={1200}
      />
      <Field
        name="module_position"
        label="Moduł (dla quizów lekcyjnych i modułowych)"
        type="number"
        min={1}
        value={
          typeof row.module_position === "number"
            ? row.module_position
            : undefined
        }
      />
      <Field
        name="lesson_position"
        label="Lekcja (dla quizu lekcyjnego)"
        type="number"
        min={1}
        value={
          typeof row.lesson_position === "number"
            ? row.lesson_position
            : undefined
        }
      />
      <Field
        name="question_count"
        label="Liczba losowanych pytań"
        type="number"
        min={1}
        max={80}
        value={num(row.question_count, 15)}
        required
      />
      <Field
        name="pass_percent"
        label="Próg zaliczenia w procentach"
        type="number"
        min={1}
        max={100}
        value={num(row.pass_percent, 80)}
        required
      />
      <Field
        name="time_minutes"
        label="Limit czasu w minutach"
        hint="Pole puste oznacza brak limitu."
        type="number"
        min={1}
        max={240}
        value={
          typeof row.time_minutes === "number" ? row.time_minutes : undefined
        }
      />
      <Field
        name="max_attempts"
        label="Limit podejść"
        type="number"
        min={1}
        max={100}
        value={
          typeof row.max_attempts === "number" ? row.max_attempts : undefined
        }
      />
      <Field
        name="cooldown_minutes"
        label="Przerwa między podejściami (min)"
        type="number"
        min={0}
        max={10080}
        value={num(row.cooldown_minutes)}
      />
      <Area
        name="module_minimums"
        label="Minima według modułów"
        value={Object.entries(obj(row.module_minimums))
          .map(([module, count]) => module + " | " + count)
          .join("\n")}
        hint="Na przykład 1 | 5, po jednym module w wierszu."
        rows={3}
      />
      <fieldset className="adm-fieldset adm-span">
        <legend>Poziomy z banku</legend>
        {(
          [
            ["1", "Podstawowy"],
            ["2", "Średniozaawansowany"],
            ["3", "Zaawansowany"],
          ] as const
        ).map(([key, label]) => (
          <Check
            name="difficulties"
            label={label}
            value={key}
            key={key}
            checked={
              Array.isArray(row.difficulties)
                ? row.difficulties.includes(Number(key))
                : true
            }
          />
        ))}
      </fieldset>
      {(
        [
          ["requires_lessons", "Wymagaj ukończenia lekcji"],
          ["required_quiz", "Obowiązkowy quiz"],
          ["reveal_answers", "Pokaż wyjaśnienia po quizie"],
          ["grants_certificate", "Egzamin prowadzi do certyfikatu"],
          ["certificate_score", "Pokaż wynik na certyfikacie"],
        ] as const
      ).map(([key, label]) => (
        <Check key={key} name={key} label={label} checked={row[key] === true} />
      ))}
    </>
  );
  return (
    <AdminForm
      mode="exam"
      label={current ? "Utwórz kolejne wydanie" : "Zapisz konfigurację"}
    >
      {config}
    </AdminForm>
  );
}

export async function Exams({ query }: { query: Query }) {
  await need("questions");
  const path = adminHref("egzaminy");
  const result = await readAdmin(
    "admin_assessments",
    "exams",
    queryFilters(query, ["q", "course"]),
  );
  const page = obj(result.data);
  return (
    <>
      <PageTitle
        title="Quizy i egzaminy"
        kicker="Akademia"
        description="Konfiguracja prób, aktywacja wersji i raporty wyników."
        action={
          <Drawer title="Nowa konfiguracja egzaminu" button="Dodaj egzamin">
            <ExamForm row={{}} bank={param(query, "bank")} />
          </Drawer>
        }
      />
      <Card>
        <Filters
          path={path}
          query={query}
          search="Szukaj egzaminu lub kursu"
          fields={[{ name: "course", label: "Identyfikator SN" }]}
        />
        {result.failed ? (
          <ReadProblem />
        ) : (
          <Table
            caption="Konfiguracje quizów i egzaminów"
            rows={list(page.rows)}
            keyOf={(row) => str(row.id)}
            columns={[
              {
                title: "Ocena wiedzy",
                cell: (row) => (
                  <>
                    <Link href={examPath(row.id)}>{str(row.title)}</Link>
                    <small>
                      {str(row.course_title)} · {str(row.course_version)}
                    </small>
                  </>
                ),
              },
              { title: "Typ", cell: (row) => quizLabel(row.kind) },
              { title: "Wydanie", cell: (row) => num(row.edition) },
              { title: "Pytania", cell: (row) => num(row.question_count) },
              { title: "Próg", cell: (row) => num(row.pass_percent) + "%" },
              {
                title: "Stan",
                cell: (row) => (
                  <Badge status={row.current ? "published" : "draft"}>
                    {row.current ? "Aktywny" : "Nieaktywny"}
                  </Badge>
                ),
              },
              {
                title: "Wyniki",
                cell: (row) => (
                  <Link
                    href={withQuery(examPath(row.id), {}, { tab: "wyniki" })}
                  >
                    Raport wyników
                  </Link>
                ),
              },
            ]}
          />
        )}
        <PageNav data={page} query={query} path={path} />
      </Card>
    </>
  );
}

function ExamReport({ data }: { data: RecordData }) {
  const finished = num(data.finished);
  return (
    <div className="adm-stack">
      <Card
        title="Wyniki egzaminu"
        description={
          finished < 10
            ? "Mała próba. Zestawienie ma charakter opisowy."
            : "Wyniki zamkniętych prób dla tego wydania."
        }
      >
        <div className="adm-card-body adm-dashboard-grid">
          {[
            ["Podejścia", num(data.total)],
            ["Zakończone", finished],
            ["Zaliczone", num(data.passed)],
            [
              "Zdawalność",
              finished
                ? Math.round((num(data.passed) * 100) / finished) + "%"
                : "—",
            ],
            [
              "Średni wynik",
              typeof data.mean === "number" ? data.mean + "%" : "—",
            ],
          ].map(([label, value]) => (
            <div className="adm-stat" key={label}>
              <header>{label}</header>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
      </Card>
      <div className="adm-columns">
        <Card title="Rozkład wyników">
          <Table
            caption="Rozkład punktów"
            rows={list(data.distribution)}
            keyOf={(row) => num(row.bucket)}
            columns={[
              {
                title: "Wynik",
                cell: (row) =>
                  num(row.bucket) +
                  "–" +
                  (num(row.bucket) === 80 ? 100 : num(row.bucket) + 19) +
                  "%",
              },
              { title: "Podejścia", cell: (row) => num(row.count) },
            ]}
          />
        </Card>
        <Card title="Wyniki według modułów">
          <Table
            caption="Wyniki modułów"
            rows={list(data.modules)}
            keyOf={(row) => num(row.module_position)}
            columns={[
              { title: "Moduł", cell: (row) => str(row.module_title) },
              { title: "Odpowiedzi", cell: (row) => num(row.items) },
              { title: "Wynik ważony", cell: (row) => num(row.percent) + "%" },
            ]}
          />
        </Card>
      </div>
      <Card
        title="Najtrudniejsze pytania"
        description="Uwzględniono pytania, które pojawiły się w co najmniej trzech zamkniętych próbach."
      >
        <Table
          caption="Najtrudniejsze pytania"
          rows={list(data.difficult)}
          keyOf={(row) => [row.question_id, row.question_edition].join(":")}
          columns={[
            {
              title: "Kod",
              cell: (row) => (
                <Link href={adminHref("pytania/" + str(row.question_id))}>
                  {str(row.code)}
                </Link>
              ),
            },
            { title: "Wystąpienia", cell: (row) => num(row.appearances) },
            { title: "Rozwiązano", cell: (row) => num(row.solved) },
          ]}
        />
      </Card>
    </div>
  );
}
export async function Exam({ id, query }: { id: string; query: Query }) {
  const { account, mfa } = await need("questions");
  if (!z.uuid().safeParse(id).success) notFound();
  const result = await readAdmin("admin_assessments", "exam", { id });
  if (result.failed) return <ReadProblem />;
  if (!result.data) notFound();
  const row = obj(result.data),
    report = param(query, "tab") === "wyniki",
    path = examPath(id);
  return (
    <>
      <PageTitle
        title={str(row.title)}
        kicker={quizLabel(row.kind) + " · wydanie " + num(row.edition)}
        description={str(row.course_id) + " · " + str(row.course_version)}
        action={
          <>
            <Badge status={row.current ? "published" : "draft"}>
              {row.current ? "Aktywny" : "Roboczy"}
            </Badge>
            <LinkButton
              href={report ? path : withQuery(path, {}, { tab: "wyniki" })}
              secondary
            >
              {report ? "Konfiguracja egzaminu" : "Raport wyników"}
            </LinkButton>
          </>
        }
      />
      {report ? (
        <ExamReport
          data={obj(
            (await readAdmin("admin_assessments", "results", { id })).data,
          )}
        />
      ) : (
        <div className="adm-columns">
          <Card
            title="Konfiguracja egzaminu"
            description={
              row.current
                ? "Zapis utworzy kolejne wydanie. Dotychczasowe próby zachowają swoje zasady."
                : "Po zapisaniu aktywuj wydanie, aby przypiąć zatwierdzone pytania."
            }
          >
            <div className="adm-card-body">
              <ExamForm row={row} />
            </div>
          </Card>
          <Card
            title="Aktywacja i pula"
            description={num(row.pool) + " przypiętych pytań"}
          >
            <div className="adm-card-body adm-stack">
              <LinkButton href={bankPath(row.bank_id)} secondary>
                Otwórz bank pytań
              </LinkButton>
              {can(account.role, "publish") && row.current !== true && (
                <AdminForm
                  mode="activate"
                  label="Aktywuj wydanie"
                  critical
                  mfa={mfa}
                >
                  <Hidden values={{ id, revision: num(row.admin_revision) }} />
                  <Area
                    name="reason"
                    label="Uzasadnienie aktywacji"
                    maxLength={600}
                    required
                  />
                  <Check
                    name="confirmed"
                    label="Potwierdzam aktywację tej wersji"
                    required
                  />
                </AdminForm>
              )}
            </div>
          </Card>
        </div>
      )}
    </>
  );
}
