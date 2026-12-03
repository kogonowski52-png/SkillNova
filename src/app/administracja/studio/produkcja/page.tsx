import {
  Badge,
  Card,
  LinkButton,
  PageTitle,
  ReadProblem,
  Table,
} from "@/components/admin/ui";
import { list, num, obj, str } from "@/lib/admin/data";
import { studioPath, studioRead, teachingPath } from "@/lib/studio/data";

export default async function Production() {
  const response = await studioRead("catalog");
  const payload = obj(response.data);
  return (
    <>
      <PageTitle
        title="Raport produkcji"
        kicker="Kursavio Studio"
        description="Wersje, ukończone pozycje i oczekujące etapy przygotowania."
        action={
          <LinkButton href={studioPath() + "?widok=tablica"} secondary>
            Tablica produkcji
          </LinkButton>
        }
      />
      {response.failed ? (
        <ReadProblem />
      ) : (
        <div className="adm-stack">
          <Card title="Kategorie">
            <Table
              caption="Stan kategorii"
              rows={list(payload.categories)}
              keyOf={(row) => str(row.category)}
              columns={[
                { title: "Kategoria", cell: (row) => str(row.category_name) },
                { title: "Zaplanowane rekordy", cell: (row) => num(row.total) },
                {
                  title: "Zatwierdzone i opublikowane",
                  cell: (row) => num(row.ready),
                },
                {
                  title: "Postęp",
                  cell: (row) => (
                    <div className="studio-progress">
                      {num(row.ready)} z {num(row.total)}
                      <progress
                        value={num(row.ready)}
                        max={Math.max(1, num(row.total))}
                        aria-label="Gotowość kategorii"
                      />
                    </div>
                  ),
                },
              ]}
            />
          </Card>
          <Card title="Kolejka bieżącej pracy">
            <Table
              caption="Kolejka redakcji"
              rows={list(payload.rows).filter((row) =>
                ["review", "changes", "preparing"].includes(
                  str(row.working_state, str(row.workflow)),
                ),
              )}
              keyOf={(row) => str(row.id)}
              columns={[
                {
                  title: "Kurs",
                  cell: (row) => (
                    <LinkButton
                      href={teachingPath(str(row.id), "jakosc")}
                      secondary
                    >
                      {str(row.title)}
                    </LinkButton>
                  ),
                },
                {
                  title: "Recenzja",
                  cell: (row) => (
                    <Badge status={str(row.working_state, str(row.workflow))} />
                  ),
                },
                { title: "Lekcje z treścią", cell: (row) => num(row.written) },
              ]}
            />
          </Card>
        </div>
      )}
    </>
  );
}
