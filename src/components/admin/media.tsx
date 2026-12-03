import Link from "next/link";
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
} from "@/lib/admin/data";
import { AdminForm, Drawer, Hidden } from "./forms";
import { ClearUploads, UploadMaterial } from "./upload";
import {
  Badge,
  Card,
  Filters,
  PageNav,
  PageTitle,
  ReadProblem,
  Table,
} from "./ui";

const sizes = new Intl.NumberFormat("pl-PL", {
  style: "unit",
  unit: "megabyte",
  maximumFractionDigits: 2,
});
export async function Media({ query }: { query: Query }) {
  const { account } = await need("media");
  const response = await readAdmin(
    "admin_media",
    "list",
    queryFilters(query, ["q", "course", "kind"]),
  );
  const result = obj(response.data),
    path = adminHref("materialy");
  return (
    <>
      <PageTitle
        title="Biblioteka materiałów"
        kicker="Akademia"
        description="Prywatne pliki edukacyjne, wersje i powiązania z lekcjami."
        action={
          <Drawer title="Prześlij materiał edukacyjny" button="Prześlij plik">
            <UploadMaterial course={param(query, "course")} />
          </Drawer>
        }
      />
      <div className="adm-stack">
        <Card
          title="Materiały edukacyjne"
          description={`${sizes.format(num(result.bytes) / 1048576)} według znanych rozmiarów${num(result.unknown) > 0 ? ` · ${num(result.unknown)} plików bez metadanych rozmiaru` : ""}`}
        >
          <Filters
            path={path}
            query={query}
            search="Szukaj pliku lub kursu"
            fields={[{ name: "course", label: "Identyfikator SN" }]}
            filters={[
              {
                name: "kind",
                label: "Rodzaj",
                options: [
                  ["pdf", "PDF"],
                  ["exercise", "Ćwiczenie"],
                  ["audio", "Audio"],
                  ["video", "Wideo"],
                  ["attachment", "Załącznik"],
                ],
              },
            ]}
          />
          {response.failed ? (
            <ReadProblem />
          ) : (
            <Table
              caption="Prywatne pliki edukacyjne"
              rows={list(result.rows)}
              keyOf={(row) => str(row.id)}
              columns={[
                {
                  title: "Nazwa",
                  cell: (row) => (
                    <>
                      <b>{str(row.display_name, "Materiał edukacyjny")}</b>
                      <small>
                        {str(row.content_type, str(row.kind))} ·{" "}
                        {str(row.file_version, "Wersja nieoznaczona")}
                      </small>
                    </>
                  ),
                },
                {
                  title: "Wykorzystanie",
                  cell: (row) => (
                    <>
                      <Link
                        href={adminHref(
                          `kursy/${str(row.course_id)}?tab=program&wersja=${str(row.version)}`,
                        )}
                      >
                        {str(row.course_title)}
                      </Link>
                      <small>{str(row.outline_title)}</small>
                    </>
                  ),
                },
                {
                  title: "Rozmiar",
                  cell: (row) =>
                    row.byte_size
                      ? sizes.format(num(row.byte_size) / 1048576)
                      : "Nieznany",
                },
                {
                  title: "Publikacja",
                  cell: (row) => (
                    <Badge status={row.published ? "published" : "draft"}>
                      {row.published ? "Udostępniony" : "Prywatny szkic"}
                    </Badge>
                  ),
                },
                {
                  title: "Operacje",
                  cell: (row) => (
                    <div className="adm-inline">
                      <Link
                        href={adminHref(`materialy/pobierz/${str(row.id)}`)}
                      >
                        Pobierz
                      </Link>
                      {["image/webp", "image/jpeg", "image/png"].includes(
                        str(row.content_type),
                      ) && (
                        <Link
                          href={adminHref(
                            `materialy/pobierz/${str(row.id)}?podglad`,
                          )}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Podgląd
                        </Link>
                      )}
                      {can(account.role, "publish") && (
                        <Drawer title="Status materiału" button="Zmień status">
                          <p>
                            {row.published
                              ? "Materiał pozostanie w magazynie po wycofaniu. Pliki używane przez opublikowane lekcje są chronione."
                              : "Po udostępnieniu plik będzie dostępny wyłącznie uprawnionym kursantom."}
                          </p>
                          <AdminForm
                            mode={
                              row.published ? "media_retire" : "media_publish"
                            }
                            label={row.published ? "Wycofaj" : "Udostępnij"}
                          >
                            <Hidden
                              values={{
                                id: str(row.id),
                                expected: row.published === true,
                              }}
                            />
                          </AdminForm>
                        </Drawer>
                      )}
                    </div>
                  ),
                },
              ]}
            />
          )}
          <PageNav data={result} query={query} path={path} />
        </Card>
        {num(result.abandoned) > 0 && (
          <Card title="Wygasłe rezerwacje">
            <div className="adm-card-body">
              <ClearUploads />
            </div>
          </Card>
        )}
      </div>
    </>
  );
}
