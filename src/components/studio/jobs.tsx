import Link from "next/link";
import { BookOpen, Download, FileText } from "lucide-react";
import { Badge, Card, Empty, ReadProblem, Table } from "@/components/admin/ui";
import { adminDate, num, obj, str, type RecordData } from "@/lib/admin/data";
import { studioJobs, studioPath } from "@/lib/studio/data";
import { coverSource } from "@/components/course-card";
import Image from "next/image";
import { BookForm, JobForm, RefreshJobs } from "./job-forms";
import { Hidden } from "@/components/admin/forms";

export const jobStates: Record<string, string> = {
  receiving: "Przesyłanie",
  review: "Raport próbny",
  queued: "W kolejce",
  running: "W trakcie",
  done: "Zakończono",
  failed: "Błąd",
  cancelled: "Anulowano",
};
export function JobStatus({ state }: { state: unknown }) {
  const key = str(state);
  return (
    <Badge
      status={
        key === "done"
          ? "ready"
          : key === "failed"
            ? "changes"
            : key === "running"
              ? "review"
              : "planned"
      }
    >
      {jobStates[key] ?? key}
    </Badge>
  );
}
export function JobsTable({
  jobs,
  handbooks = false,
}: {
  jobs: RecordData[];
  handbooks?: boolean;
}) {
  return (
    <Table
      rows={jobs}
      keyOf={(row) => str(row.id)}
      caption={handbooks ? "Wydania podręcznika" : "Kolejka importów"}
      columns={[
        {
          title: handbooks ? "Wydanie" : "Kurs",
          cell: (row) =>
            handbooks ? (
              <b>
                {str(row.version)} · rewizja {num(row.expected)}
              </b>
            ) : (
              <Link href={studioPath("import/" + str(row.id))}>
                {str(row.course_id)} · {str(row.version)}
              </Link>
            ),
        },
        { title: "Stan", cell: (row) => <JobStatus state={row.state} /> },
        {
          title: "Aktualizacja",
          cell: (row) => adminDate(row.changed_at, true),
        },
        {
          title: handbooks ? "Wynik" : "Zakres",
          cell: (row) =>
            handbooks ? (
              <>
                {row.state === "done" && (
                  <>
                    <Link
                      className="adm-text-link"
                      href={
                        "/administracja/materialy/pobierz/" +
                        str(row.output) +
                        "?podglad=1"
                      }
                    >
                      Podgląd PDF
                    </Link>
                    <small>
                      {num(obj(row.report).pages)} stron
                      {row.stale ? " · wymaga aktualizacji" : ""}
                    </small>
                  </>
                )}
                {row.error ? <small>{str(row.error)}</small> : null}
              </>
            ) : (
              <span>
                {num(obj(row.report).modules)} modułów ·{" "}
                {num(obj(row.report).lessons)} lekcji ·{" "}
                {num(obj(row.report).files)} plików
              </span>
            ),
        },
        ...(handbooks
          ? [
              {
                title: "Operacje",
                cell: (row: RecordData) =>
                  row.state === "failed" ? (
                    <JobForm operation="retry_book" label="Ponów">
                      <Hidden values={{ job: str(row.id) }} />
                    </JobForm>
                  ) : row.state === "done" ? (
                    <Link
                      className="adm-text-link"
                      href={
                        "/administracja/materialy/pobierz/" + str(row.output)
                      }
                    >
                      <Download size={15} /> Pobierz
                    </Link>
                  ) : null,
              },
            ]
          : []),
      ]}
    />
  );
}

export async function HandbookPanel({
  id,
  version,
  revision,
  title,
  cover,
  hasLessons,
}: {
  id: string;
  version: string;
  revision: number;
  title: string;
  cover: string;
  hasLessons: boolean;
}) {
  const result = await studioJobs({ course: id, version, kind: "handbook" });
  return (
    <div className="adm-stack">
      <div className="adm-columns">
        <Card
          title="Generator podręcznika"
          description={"Wydanie " + version + " · rewizja " + revision}
        >
          <div className="adm-card-body adm-stack">
            {result.failed ? (
              <ReadProblem />
            ) : !result.worker ? (
              <p className="adm-message adm-info">
                Brak aktywnego workera treści. Generowanie będzie dostępne po
                jego konfiguracji.
              </p>
            ) : !hasLessons ? (
              <Empty>
                Dodaj przynajmniej jedną lekcję z zatwierdzoną strukturą.
              </Empty>
            ) : (
              <BookForm id={id} version={version} revision={revision} />
            )}
            <p className="adm-meta">
              <FileText size={14} /> Zadanie zachowuje migawkę treści.
              Podręczniki robocze są przechowywane w prywatnym Storage.
            </p>
          </div>
        </Card>
        <Card title="Podgląd okładki">
          <div className="adm-card-body">
            <div className="studio-book-cover">
              <div>
                <BookOpen size={22} /> Kursavio
              </div>
              <small>Akademia Kompetencji Online</small>
              <h2>{title}</h2>
              <p>Podręcznik z ćwiczeniami</p>
              <Image
                src={coverSource(0, cover || undefined)}
                width={500}
                height={260}
                alt=""
              />
              <span>
                Wydanie {version} · rewizja {revision}
              </span>
            </div>
          </div>
        </Card>
      </div>
      <Card title="Historia generowania" action={<RefreshJobs />}>
        <JobsTable jobs={result.jobs} handbooks />
      </Card>
    </div>
  );
}
