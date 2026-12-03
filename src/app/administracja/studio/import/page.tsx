import { Card, PageTitle, ReadProblem } from "@/components/admin/ui";
import { JobsTable } from "@/components/studio/jobs";
import {
  ApproveBatch,
  PackageUpload,
  RefreshJobs,
} from "@/components/studio/job-forms";
import { need, obj, str } from "@/lib/admin/data";
import { can } from "@/lib/admin/access";
import { studioJobs } from "@/lib/studio/data";

export default async function StudioImport() {
  const [{ jobs, failed, worker }, { account, mfa }] = await Promise.all([
    studioJobs({ kind: "import" }),
    need("author"),
  ]);
  const ready = jobs
    .filter((job) => job.state === "review" && !obj(job.report).blocking)
    .map((job) => ({
      id: str(job.id),
      digest: str(job.digest),
      course: str(job.course_id),
      version: str(job.version),
    }));
  return (
    <>
      <PageTitle
        title="Import kursów"
        kicker="Kursavio Studio"
        description="Sprawdź paczkę, pobierz raport próbny i zatwierdź utworzenie wersji roboczej."
        action={<RefreshJobs />}
      />
      <div className="adm-stack">
        <Card
          title="Przygotuj paczki"
          description="Przesłanie i walidacja przygotowują raport. Zatwierdzony import jest wykonywany w tle."
        >
          <div className="adm-card-body">
            {failed ? (
              <ReadProblem />
            ) : (
              <p
                role="status"
                className={
                  worker ? "adm-message adm-info" : "adm-message adm-error"
                }
              >
                {worker
                  ? "Worker odebrał zadania lub zgłosił gotowość w ciągu ostatnich 90 sekund."
                  : "Brak sygnału workera od 90 sekund. Możesz przesłać paczkę i sprawdzić raport."}
              </p>
            )}
            <PackageUpload />
          </div>
        </Card>
        {!failed &&
          worker &&
          can(account.role, "publish") &&
          ready.length > 0 && (
            <Card title="Zatwierdzanie partii">
              <div className="adm-card-body">
                <ApproveBatch jobs={ready} mfa={mfa} />
              </div>
            </Card>
          )}
        <Card title="Kolejka importów">
          <div className="adm-card-body">
            {failed ? <ReadProblem /> : <JobsTable jobs={jobs} />}
          </div>
        </Card>
      </div>
    </>
  );
}
