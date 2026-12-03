import { notFound } from "next/navigation";
import { z } from "zod";
import {
  Badge,
  Card,
  Empty,
  LinkButton,
  PageTitle,
  ReadProblem,
} from "@/components/admin/ui";
import { Check, Hidden } from "@/components/admin/forms";
import { need, num, obj, str, strings } from "@/lib/admin/data";
import { can } from "@/lib/admin/access";
import { studioJobs, studioPath, teachingPath } from "@/lib/studio/data";
import { JobStatus } from "@/components/studio/jobs";
import { JobForm, RefreshJobs } from "@/components/studio/job-forms";
import { ReportDownload } from "@/components/studio/report-download";

export default async function ImportJob({
  params,
}: {
  params: Promise<{ job: string }>;
}) {
  const [{ job: id }, { account, mfa }] = await Promise.all([
    params,
    need("author"),
  ]);
  if (!z.uuid().safeParse(id).success) notFound();
  const data = await studioJobs({ id, kind: "import" });
  if (data.failed) return <ReadProblem />;
  const job = data.jobs[0];
  if (!job) notFound();
  const report = obj(job.report),
    warnings = strings(report.warnings),
    blocked = str(report.blocking),
    stage = str(job.state);
  return (
    <>
      <PageTitle
        title="Raport próbny importu"
        kicker="Kursavio Studio"
        description={str(job.course_id) + " · wersja " + str(job.version)}
        action={
          <>
            <JobStatus state={job.state} />
            <RefreshJobs />
            <ReportDownload report={report} />
          </>
        }
      />
      <div className="adm-stack">
        <div className="studio-metrics">
          <div>
            <strong>{num(report.modules)}</strong>
            <span>Moduły</span>
          </div>
          <div>
            <strong>{num(report.lessons)}</strong>
            <span>Lekcje</span>
          </div>
          <div>
            <strong>{num(report.files)}</strong>
            <span>Prywatne pliki</span>
          </div>
        </div>
        <div className="adm-columns">
          <Card title="Zakres i zgodność">
            <dl className="adm-card-body adm-details">
              <div>
                <dt>Operacja</dt>
                <dd>
                  {{
                    new: "Nowy szkic",
                    new_version: "Nowe wydanie",
                    update_draft: "Aktualizacja szkicu",
                  }[str(report.mode)] ?? "Sprawdzenie"}
                </dd>
              </div>
              <div>
                <dt>Źródłowe wydanie</dt>
                <dd>{str(report.base, "—")}</dd>
              </div>
              <div>
                <dt>Pytania</dt>
                <dd>{num(report.questions)}</dd>
              </div>
              <div>
                <dt>Rozmiar materiałów</dt>
                <dd>{(num(report.bytes) / 1048576).toFixed(2)} MiB</dd>
              </div>
              <div>
                <dt>SHA-256 paczki</dt>
                <dd>
                  <code className="studio-hash">{str(job.digest)}</code>
                </dd>
              </div>
              <div>
                <dt>Wpływ na katalog</dt>
                <dd>
                  Wersja robocza, bez zmiany cen i statusu publicznego
                  istniejącej oferty.
                </dd>
              </div>
            </dl>
          </Card>
          <Card title="Błędy i ostrzeżenia">
            <div className="adm-card-body adm-stack">
              {blocked && <p className="adm-message adm-error">{blocked}</p>}
              {job.error ? (
                <p className="adm-message adm-error">{str(job.error)}</p>
              ) : null}
              {!blocked && !job.error && (
                <Badge status="ready">Brak błędów blokujących raport</Badge>
              )}
              {warnings.length ? (
                <ul>
                  {warnings.map((entry) => (
                    <li key={entry}>{entry}</li>
                  ))}
                </ul>
              ) : (
                <Empty>Brak dodatkowych ostrzeżeń.</Empty>
              )}
            </div>
          </Card>
        </div>
        <Card title="Decyzja o imporcie">
          <div className="adm-card-body adm-stack">
            {!data.worker && (
              <p className="adm-message adm-info">
                Import poczeka na konfigurację workera.
              </p>
            )}
            {data.worker &&
              !blocked &&
              ["review", "failed"].includes(stage) &&
              can(account.role, "publish") && (
                <JobForm
                  operation={stage === "failed" ? "retry_import" : "enqueue"}
                  label={
                    stage === "failed"
                      ? "Ponów import"
                      : "Zatwierdź import szkicu"
                  }
                  mfa={mfa}
                >
                  <Hidden values={{ job: id, digest: str(job.digest) }} />
                  <Check
                    label="Potwierdzam zakres paczki i import do wersji roboczej"
                    name="confirmed"
                    required
                  />
                </JobForm>
              )}
            {["receiving", "review", "queued", "failed"].includes(stage) && (
              <JobForm operation="cancel" label="Anuluj oczekujące zadanie">
                <Hidden values={{ job: id }} />
              </JobForm>
            )}
            {stage === "done" && (
              <LinkButton
                href={teachingPath(
                  str(job.course_id),
                  "program",
                  str(job.version),
                )}
              >
                Otwórz zaimportowany program
              </LinkButton>
            )}
            <LinkButton href={studioPath("import")} secondary>
              Wróć do kolejki
            </LinkButton>
          </div>
        </Card>
      </div>
    </>
  );
}
