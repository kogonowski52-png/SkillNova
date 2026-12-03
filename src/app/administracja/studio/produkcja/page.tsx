import {
  Badge,
  Card,
  LinkButton,
  PageTitle,
  ReadProblem,
  Table,
} from "@/components/admin/ui";
import { list, need, num, obj, str } from "@/lib/admin/data";
import { studioPath, studioRead, teachingPath } from "@/lib/studio/data";

export default async function Production() {
  const response = await studioRead("catalog");
  const { db } = await need("author");
  const categories = await db.rpc("studio_production_categories", {});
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
      {response.failed || categories.error ? (
        <ReadProblem />
      ) : (
        <div className="adm-stack">
          <Card title="Kategorie">
            <Table
              caption="Stan kategorii"
              rows={list(categories.data)}
              keyOf={(row) => str(row.id)}
              columns={[
                { title: "Kategoria", cell: (row) => str(row.name) },
                { title: "Kursy", cell: (row) => num(row.total) },
                {
                  title: "Kursy z treścią",
                  cell: (row) => num(row.with_content),
                },
                { title: "Lekcje z treścią", cell: (row) => num(row.written) },
                { title: "W recenzji", cell: (row) => num(row.pending_review) },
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
