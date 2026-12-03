import Link from "next/link";
import { notFound } from "next/navigation";
import { AccountShell } from "@/components/account/shell";
import { CertificateAdminForm } from "@/components/assessment/forms";
import { mayAdminister, requireAccount } from "@/lib/auth/session";
import { dateLabel, getCertificateQueue } from "@/lib/assessment/server";
import { meta } from "@/lib/seo";
export const metadata = meta(
  "Administracja certyfikatami",
  "Prywatne operacje administracyjne.",
  "/administracja/certyfikaty",
  { index: false },
);
export default async function CertAdmin() {
  const account = await requireAccount("/administracja/certyfikaty");
  if (!mayAdminister(account.role)) notFound();
  const requests = await getCertificateQueue();
  return (
    <AccountShell
      title="Administracja certyfikatami"
      current="/administracja/certyfikaty"
      name={account.profile.first_name}
      intro="Rozpatrz korekty i zarządzaj statusem wydanych dokumentów."
    >
      <Link className="exam-link" href="/administracja">
        Wróć do administracji
      </Link>
      <section className="exam-card cert-detail">
        <h2>Korekty danych</h2>
        {requests.length ? (
          requests.map((row) => (
            <article className="exam-admin-request" key={row.id}>
              <h3>{row.serial}</h3>
              <p>
                {row.desired_first} {row.desired_last} ·{" "}
                {dateLabel(row.requested_at)}
              </p>
              <p>{row.reason}</p>
              <p>
                Identyfikator dokumentu <code>{row.document}</code>
              </p>
              {row.state === "pending" ? (
                <CertificateAdminForm target={row.id} />
              ) : (
                <span className="exam-pill">
                  {row.state === "accepted" ? "Zatwierdzona" : "Odrzucona"}
                </span>
              )}
            </article>
          ))
        ) : (
          <p>Brak zgłoszeń.</p>
        )}
      </section>
      <section className="exam-card cert-detail">
        <h2>Unieważnienie certyfikatu</h2>
        <p>
          Uzasadnienie trafi do dziennika operacji. Publiczny rejestr pokaże
          zmianę statusu.
        </p>
        <CertificateAdminForm />
      </section>
    </AccountShell>
  );
}
