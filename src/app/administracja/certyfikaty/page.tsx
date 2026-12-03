import Link from "next/link";
import { CertificateAdminForm } from "@/components/assessment/forms";
import { Drawer } from "@/components/admin/forms";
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
} from "@/components/admin/ui";
import { adminHref } from "@/lib/admin/access";
import {
  adminDate,
  list,
  need,
  obj,
  queryFilters,
  readAdmin,
  str,
  type Query,
} from "@/lib/admin/data";
import { getCertificateQueue } from "@/lib/assessment/server";

export default async function CertificateAdmin({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const { account } = await need("certificates");
  const query = await searchParams,
    path = adminHref("certyfikaty");
  const [response, queue] = await Promise.all([
    readAdmin(
      "admin_desk",
      "certificates",
      queryFilters(query, ["q", "course", "state"]),
    ),
    getCertificateQueue(),
  ]);
  const data = obj(response.data);
  return (
    <>
      <PageTitle
        title="Certyfikaty"
        kicker="Akademia"
        description="Wydane dokumenty, korekty danych i status publicznej weryfikacji."
        action={
          account.role === "superadmin" ? (
            <LinkButton href={adminHref("ustawienia") + "#wystawca"} secondary>
              Dane wystawcy
            </LinkButton>
          ) : null
        }
      />
      <div className="adm-stack">
        <Card>
          <Filters
            path={path}
            query={query}
            search="Szukaj po numerze certyfikatu"
            fields={[{ name: "course", label: "Identyfikator SN" }]}
            filters={[
              {
                name: "state",
                label: "Stan dokumentu",
                options: [
                  ["valid", "Ważny"],
                  ["revoked", "Unieważniony"],
                ],
              },
            ]}
          />
          {response.failed ? (
            <ReadProblem />
          ) : (
            <Table
              caption="Wydane certyfikaty"
              rows={list(data.rows)}
              keyOf={(row) => str(row.id)}
              columns={[
                {
                  title: "Numer",
                  cell: (row) => (
                    <Link href={path + "/" + str(row.id)}>
                      {str(row.serial)}
                    </Link>
                  ),
                },
                {
                  title: "Kurs",
                  cell: (row) => (
                    <>
                      {str(row.title, str(row.course_id))}
                      <small>
                        {str(row.course_id)} · wersja {str(row.course_version)}
                      </small>
                    </>
                  ),
                },
                {
                  title: "Data wystawienia",
                  cell: (row) => adminDate(row.issued_at),
                },
                {
                  title: "Status",
                  cell: (row) => (
                    <Badge status={row.revoked_at ? "revoked" : "valid"} />
                  ),
                },
                { title: "Szablon", cell: (row) => str(row.template_id) },
                {
                  title: "PDF",
                  cell: (row) =>
                    row.pdf_ready
                      ? "Zapisany w Storage"
                      : "Oczekuje na wygenerowanie",
                },
              ]}
            />
          )}
          <PageNav data={data} query={query} path={path} />
        </Card>
        <Card
          title="Korekty danych"
          description="Kolejka zgłoszeń i historia decyzji"
        >
          {queue.length ? (
            <div className="adm-card-body adm-stack">
              {queue.map((row) => (
                <div className="adm-thread" key={row.id}>
                  <div className="adm-inline">
                    <Link
                      className="adm-text-link"
                      href={path + "/" + row.document}
                    >
                      {row.serial}
                    </Link>
                    <Badge
                      status={
                        row.state === "pending"
                          ? "waiting"
                          : row.state === "accepted"
                            ? "approved"
                            : "changes"
                      }
                    >
                      {row.state === "pending"
                        ? "Oczekuje"
                        : row.state === "accepted"
                          ? "Zatwierdzona"
                          : "Odrzucona"}
                    </Badge>
                    <small>{adminDate(row.requested_at, true)}</small>
                  </div>
                  {row.state === "pending" && (
                    <>
                      <p>
                        {row.desired_first} {row.desired_last} · {row.reason}
                      </p>
                      <Drawer
                        title={"Rozpatrz korektę · " + row.serial}
                        button="Rozpatrz"
                      >
                        <CertificateAdminForm target={row.id} />
                      </Drawer>
                    </>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <Empty>Brak zgłoszeń do korekty.</Empty>
          )}
        </Card>
        <Card title="Unieważnienie certyfikatu">
          <div className="adm-card-body">
            <p>
              Uzasadnienie trafi do dziennika operacji. Publiczny rejestr pokaże
              zmianę statusu.
            </p>
            <CertificateAdminForm />
          </div>
        </Card>
      </div>
    </>
  );
}
