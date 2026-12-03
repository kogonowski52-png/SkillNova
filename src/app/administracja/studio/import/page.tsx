import { Card, PageTitle, ReadProblem } from "@/components/admin/ui";
import { JobsTable } from "@/components/studio/jobs";
import { PackageUpload, RefreshJobs } from "@/components/studio/job-forms";
import { studioJobs } from "@/lib/studio/data";

export default async function StudioImport() {
  const { jobs, failed, worker } = await studioJobs({ kind: "import" });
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
            {!worker && (
              <p className="adm-message adm-info">
                Worker nie jest skonfigurowany. Raport próbny jest dostępny,
                wykonanie importu poczeka na konfigurację.
              </p>
            )}
            <PackageUpload />
          </div>
        </Card>
        <Card title="Kolejka importów">
          <div className="adm-card-body">
            {failed ? <ReadProblem /> : <JobsTable jobs={jobs} />}
          </div>
        </Card>
      </div>
    </>
  );
}
