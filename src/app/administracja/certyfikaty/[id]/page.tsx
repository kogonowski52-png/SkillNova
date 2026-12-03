import { z } from "zod";
import { notFound } from "next/navigation";
import { CertificateAdminForm } from "@/components/assessment/forms";
import {
  Badge,
  Card,
  Empty,
  LinkButton,
  PageTitle,
  ReadProblem,
  Table,
} from "@/components/admin/ui";
import { adminDate, list, need, obj, readAdmin, str } from "@/lib/admin/data";

export default async function CertificateDetails({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await need("certificates");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const response = await readAdmin("admin_desk", "document", { id });
  if (response.failed) return <ReadProblem />;
  if (!response.data) notFound();
  const row = obj(response.data),
    info = obj(row.snapshot),
    program = obj(row.program),
    pdf = "/administracja/certyfikaty/" + id + "/plik";
  return (
    <>
      <PageTitle
        title={str(row.serial)}
        kicker="Certyfikat kursu"
        description={str(info.title, str(row.course))}
        action={<Badge status={row.revoked_at ? "revoked" : "valid"} />}
      />
      <div className="adm-stack">
        <div className="adm-columns">
          <Card title="Dane wydania">
            <dl className="adm-card-body adm-details">
              {[
                ["Kursant", str(row.first_name) + " " + str(row.last_name)],
                ["Wystawiony", adminDate(row.issued_at, true)],
                ["Szablon", str(program.template_id)],
                ["Status", row.revoked_at ? "Unieważniony" : "Ważny"],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <Card
            title="Plik dokumentu"
            description="Plik jest generowany na żądanie z niezmiennego zapisu wydania."
          >
            <div className="adm-card-body adm-stack">
              {row.revoked_at ? (
                <Empty>Certyfikat jest unieważniony.</Empty>
              ) : (
                <div className="adm-inline">
                  <LinkButton href={pdf + "?podglad"} secondary>
                    Otwórz podgląd PDF
                  </LinkButton>
                  <LinkButton href={pdf}>
                    Pobierz lub ponów generowanie
                  </LinkButton>
                </div>
              )}
            </div>
          </Card>
        </div>
        <Card title="Historia korekt">
          <Table
            caption="Korekty certyfikatu"
            rows={list(row.history)}
            keyOf={(item) => str(item.requested_at)}
            columns={[
              {
                title: "Wpłynęło",
                cell: (item) => adminDate(item.requested_at, true),
              },
              {
                title: "Decyzja",
                cell: (item) =>
                  ({
                    pending: "Oczekuje",
                    accepted: "Zatwierdzona",
                    declined: "Odrzucona",
                  })[str(item.state)] ?? str(item.state),
              },
              {
                title: "Rozpatrzono",
                cell: (item) => adminDate(item.resolved_at, true),
              },
            ]}
          />
        </Card>
        {!row.revoked_at && (
          <Card title="Unieważnij dokument">
            <div className="adm-card-body">
              <CertificateAdminForm />
            </div>
          </Card>
        )}
      </div>
    </>
  );
}
