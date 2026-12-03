import Link from "next/link";
import { BookOpen, ClipboardList, Layers3, Plus, Upload } from "lucide-react";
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
  listOfOptions,
  type Column,
} from "@/components/admin/ui";
import {
  adminDate,
  list,
  num,
  obj,
  param,
  queryFilters,
  str,
  type Query,
  type RecordData,
} from "@/lib/admin/data";
import { studioPath, studioRead, teachingPath } from "@/lib/studio/data";

const columns: Column[] = [
  {
    title: "Kurs",
    cell: (row) => (
      <>
        <Link href={teachingPath(str(row.id))}>{str(row.title)}</Link>
        <small>
          {str(row.id)} · {str(row.working_version)}
        </small>
      </>
    ),
  },
  { title: "Kategoria", cell: (row) => str(row.category_name) },
  {
    title: "Treść i plan",
    cell: (row) => (
      <>
        {num(row.written)} lekcji z treścią / {num(row.planned_lessons)}{" "}
        planowanych
        <small>
          {num(row.material_count)} materiałów · {num(row.question_count)} pytań
        </small>
      </>
    ),
  },
  {
    title: "Podręcznik i egzamin",
    cell: (row) => {
      const checks = obj(row.checks);
      return (
        <>
          <Badge status={checks.handbook === true ? "ready" : "planned"}>
            {checks.handbook === true
              ? "Warunek PDF spełniony"
              : "PDF do opracowania"}
          </Badge>
          <small>
            {checks.exam === true
              ? "Egzamin skonfigurowany"
              : "Egzamin do opracowania"}
          </small>
        </>
      );
    },
  },
  {
    title: "Recenzja",
    cell: (row) => <Badge status={str(row.working_state, str(row.workflow))} />,
  },
  { title: "Aktualizacja", cell: (row) => adminDate(row.updated_at) },
];
const lanes = [
  ["planned", "Zaplanowane"],
  ["preparing", "W przygotowaniu"],
  ["review", "Do recenzji"],
  ["changes", "Do poprawek"],
  ["approved", "Zatwierdzone"],
];
function Kanban({ rows }: { rows: RecordData[] }) {
  return (
    <div className="studio-kanban">
      {lanes.map(([key, title]) => {
        const candidates = rows.filter(
          (row) => str(row.working_state, str(row.workflow)) === key,
        );
        return (
          <section key={key}>
            <header>
              <h2>{title}</h2>
              <b>{candidates.length}</b>
            </header>
            {candidates.length ? (
              candidates.map((row) => (
                <Link
                  className="studio-kanban-course"
                  key={str(row.id)}
                  href={teachingPath(str(row.id))}
                >
                  <small>
                    {str(row.id)} · {str(row.working_version)}
                  </small>
                  <b>{str(row.title)}</b>
                  <span>
                    {num(row.written)} lekcji z treścią ·{" "}
                    {num(row.material_count)} plików
                  </span>
                </Link>
              ))
            ) : (
              <p>Brak kursów w tym widoku.</p>
            )}
          </section>
        );
      })}
    </div>
  );
}
export default async function StudioDashboard({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const query = await searchParams,
    path = studioPath(),
    board = param(query, "widok") === "tablica";
  const response = await studioRead(
    "catalog",
    queryFilters(query, ["q", "category"]),
  );
  const result = obj(response.data),
    rows = list(result.rows),
    groups = list(result.categories);
  return (
    <>
      <div className="studio-hero">
        <PageTitle
          kicker="Akademia Kompetencji Online"
          title="Kursavio Studio"
          description="Programy kursów, treść lekcji, podręczniki i przygotowanie do recenzji."
          action={
            <>
              <LinkButton href={studioPath("import")} secondary>
                <Upload size={16} /> Import paczki
              </LinkButton>
              <LinkButton href={studioPath("nowy")}>
                <Plus size={16} /> Nowy kurs
              </LinkButton>
            </>
          }
        />
        <div className="studio-metrics">
          <div>
            <BookOpen size={19} />
            <strong>{num(result.total)}</strong>
            <span>Kursy w wybranym zakresie</span>
          </div>
          <div>
            <Layers3 size={19} />
            <strong>{groups.length}</strong>
            <span>Kategorie w wybranym zakresie</span>
          </div>
          <div>
            <ClipboardList size={19} />
            <strong>
              {groups.reduce((sum, row) => sum + num(row.ready), 0)}
            </strong>
            <span>Zatwierdzone lub opublikowane</span>
          </div>
        </div>
      </div>
      <div className="adm-inline studio-dashboard-nav">
        <LinkButton href={path} secondary={!board}>
          Tabela kursów
        </LinkButton>
        <LinkButton href={path + "?widok=tablica"} secondary={board}>
          Tablica produkcji
        </LinkButton>
        <LinkButton href={studioPath("produkcja")} secondary>
          Postęp według kategorii
        </LinkButton>
        <LinkButton href={studioPath("szablony")} secondary>
          Szablony
        </LinkButton>
        <LinkButton href={studioPath("narzedzia")} secondary>
          Generatory materiałów
        </LinkButton>
      </div>
      {response.failed ? (
        <ReadProblem />
      ) : (
        <Card>
          <Filters
            path={path}
            query={query}
            search="Szukaj kursu lub identyfikatora SN"
            filters={[
              {
                name: "category",
                label: "Kategoria",
                options: listOfOptions(groups, "category", "category_name"),
              },
            ]}
            extra={
              board ? (
                <input type="hidden" name="widok" value="tablica" />
              ) : null
            }
          />
          {board ? (
            rows.length ? (
              <Kanban rows={rows} />
            ) : (
              <Empty />
            )
          ) : (
            <Table
              columns={columns}
              rows={rows}
              keyOf={(row) => str(row.id)}
              caption="Lista produkcyjna kursów"
            />
          )}
          <PageNav data={result} query={query} path={path} />
        </Card>
      )}
    </>
  );
}
