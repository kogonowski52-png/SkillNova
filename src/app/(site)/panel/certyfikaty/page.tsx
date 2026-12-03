import Link from "next/link";
import { Award, Download } from "lucide-react";
import { AccountShell } from "@/components/account/shell";
import { CertificateShare } from "@/components/assessment/certificate-ui";
import { verificationHref } from "@/domain/assessment";
import { requireAccount } from "@/lib/auth/session";
import {
  certificateHref,
  dateLabel,
  getCertificates,
} from "@/lib/assessment/server";
import { meta } from "@/lib/seo";
export const metadata = meta(
  "Moje certyfikaty",
  "Prywatne dokumenty ukończenia.",
  "/panel/certyfikaty",
  { index: false },
);
export default async function CertificatePanel() {
  const { profile } = await requireAccount("/panel/certyfikaty");
  const documents = await getCertificates();
  return (
    <AccountShell
      current="/panel/certyfikaty"
      title="Moje certyfikaty"
      name={profile.first_name}
      intro="Sprawdź status dokumentu oraz wybierz, jak go pobrać lub udostępnić."
    >
      {!documents.length ? (
        <section className="account-empty">
          <Award size={26} />
          <h2>Nie masz jeszcze certyfikatów</h2>
          <p>
            Po ukończeniu materiałów i zaliczeniu wymaganych egzaminów możesz
            potwierdzić dane na dokumencie.
          </p>
          <Link href="/panel/egzaminy" className="exam-button">
            Przejdź do egzaminów
          </Link>
        </section>
      ) : (
        <div className="exam-certificate-list">
          {documents.map((document) => (
            <article key={document.id} className="exam-card cert-card">
              <div className="cert-thumb" aria-hidden="true">
                <div>
                  <Award size={35} />
                  <strong>Kursavio</strong>
                  <span>Certyfikat ukończenia</span>
                  <i />
                </div>
              </div>
              <div className="cert-card-copy">
                <span
                  className={`exam-pill ${document.revoked ? "negative" : "positive"}`}
                >
                  {document.revoked ? "Unieważniony" : "Ważny"}
                </span>
                {document.example && (
                  <span className="exam-inline-status">Egzemplarz testowy</span>
                )}
                <h2>{document.title}</h2>
                <p>
                  {document.serial} · {dateLabel(document.issued)}{" "}
                  {document.score === null ? "" : `· wynik ${document.score}%`}
                </p>
                <div className="exam-button-row">
                  <Link
                    className="exam-button"
                    href={certificateHref(document.id)}
                  >
                    {document.revoked ? "Szczegóły" : "Podgląd certyfikatu"}
                  </Link>
                  {!document.revoked && (
                    <a
                      className="exam-button secondary"
                      href={`/certyfikaty/pliki/${document.id}`}
                    >
                      <Download size={17} /> Pobierz PDF
                    </a>
                  )}
                </div>
                {!document.revoked && (
                  <CertificateShare
                    href={verificationHref(document)}
                    title={document.title}
                  />
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </AccountShell>
  );
}
