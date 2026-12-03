import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import { AccountShell } from "@/components/account/shell";
import {
  CertificatePdf,
  CertificateShare,
} from "@/components/assessment/certificate-ui";
import { CertificateCorrection } from "@/components/assessment/forms";
import { verificationHref } from "@/domain/assessment";
import { requireAccount } from "@/lib/auth/session";
import { dateLabel, getCertificate } from "@/lib/assessment/server";
import { meta } from "@/lib/seo";
import "../../../../nauka/learning.css";
export const metadata = meta(
  "Podgląd certyfikatu",
  "Prywatny dokument Kursavio.",
  "/panel/certyfikaty",
  { index: false },
);
export default async function CertificateDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { profile } = await requireAccount(`/panel/certyfikaty/${id}`);
  const document = await getCertificate(id);
  if (!document) notFound();
  const file = `/certyfikaty/pliki/${id}`;
  return (
    <AccountShell
      current="/panel/certyfikaty"
      title="Podgląd certyfikatu"
      name={profile.first_name}
      intro={document.title}
    >
      <Link href="/panel/certyfikaty" className="exam-link">
        <ArrowLeft size={17} /> Wszystkie certyfikaty
      </Link>
      <section className="exam-card cert-detail">
        <div className="cert-detail-heading">
          <div>
            <span
              className={`exam-pill ${document.revoked ? "negative" : "positive"}`}
            >
              {document.revoked ? "Unieważniony" : "Ważny"}
            </span>
            <h2>{document.serial}</h2>
            <p>
              {dateLabel(document.issued)}
              {document.example ? " · dokument testowy" : ""}
            </p>
          </div>
          {!document.revoked && (
            <a className="exam-button" href={file}>
              <Download size={17} /> Pobierz PDF
            </a>
          )}
        </div>
        {document.revoked ? (
          <p>
            Ten egzemplarz został unieważniony. Ewentualny dokument zastępczy
            pojawi się na liście.
          </p>
        ) : (
          <div className="cert-pdf-panel">
            <CertificatePdf url={`${file}?podglad=1`} title={document.title} />
          </div>
        )}
      </section>
      {!document.revoked && (
        <>
          <section className="exam-card cert-detail">
            <h2>Udostępnij dokument</h2>
            <CertificateShare
              href={verificationHref(document)}
              title={document.title}
            />
            <details>
              <summary>Dodaj do LinkedIn</summary>
              <p>
                W profilu otwórz sekcję Licencje i certyfikaty. Wpisz nazwę
                kursu, wystawcę Kursavio i numer {document.serial}. W polu
                adresu dokumentu wklej skopiowany link.
              </p>
            </details>
          </section>
          <section className="exam-card cert-detail">
            <h2>Korekta danych</h2>
            {document.pending ? (
              <p role="status">Zgłoszenie oczekuje na rozpatrzenie.</p>
            ) : (
              <details>
                <summary>Zgłoś błąd w imieniu lub nazwisku</summary>
                <CertificateCorrection
                  document={id}
                  first={document.first}
                  last={document.last}
                />
              </details>
            )}
          </section>
        </>
      )}
    </AccountShell>
  );
}
