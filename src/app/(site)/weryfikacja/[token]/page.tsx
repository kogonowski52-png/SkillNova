import Link from "next/link";
import { ArrowLeft, FileQuestion, ShieldCheck, ShieldX } from "lucide-react";
import { SurnameLookup } from "@/components/assessment/forms";
import { dateLabel, getVerification } from "@/lib/assessment/server";
import { meta } from "@/lib/seo";
export const metadata = meta(
  "Status certyfikatu",
  "Publiczna weryfikacja dokumentu Kursavio.",
  "/weryfikacja",
  { index: false },
);
export default async function Verification({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const { record, limited } = await getVerification(token);
  const valid = record?.status === "valid";
  const Icon = valid ? ShieldCheck : record ? ShieldX : FileQuestion;
  return (
    <section className="exam-verification">
      <Link className="exam-link verification-back" href="/weryfikacja">
        <ArrowLeft size={17} /> Sprawdź inny dokument
      </Link>
      <div className="exam-card verification-split">
        <div>
          <span
            className={`verification-icon ${record && !valid ? "revoked" : ""}`}
          >
            <Icon size={34} />
          </span>
          <h1>
            {limited
              ? "Weryfikacja chwilowo niedostępna"
              : valid
                ? "Certyfikat ważny"
                : record
                  ? "Certyfikat unieważniony"
                  : "Certyfikat nieodnaleziony"}
          </h1>
          {record ? (
            <>
              <p>
                {record.example
                  ? "Dokument testowy Kursavio."
                  : valid
                    ? "Dokument znajduje się w rejestrze Kursavio."
                    : "Wystawca unieważnił ten egzemplarz."}
              </p>
              <dl className="verification-data">
                <dt>Kurs</dt>
                <dd>{record.title}</dd>
                <dt>Numer dokumentu</dt>
                <dd>{record.serial}</dd>
                <dt>Data wydania</dt>
                <dd>{dateLabel(record.issued)}</dd>
                <dt>Wystawca</dt>
                <dd>{record.issuer}</dd>
              </dl>
            </>
          ) : (
            <p>
              {limited
                ? "Odczekaj kilka minut przed ponownym sprawdzeniem."
                : "Sprawdź, czy link został skopiowany w całości lub zeskanuj kod QR ponownie."}
            </p>
          )}
        </div>
        <aside>
          {valid ? (
            <>
              <h2>Potwierdź nazwisko</h2>
              <p>
                Wpisz nazwisko, jeśli znasz jego brzmienie z dokumentu. Rejestr
                zwróci informację o zgodności.
              </p>
              <SurnameLookup token={token} />
            </>
          ) : (
            <>
              <h2>Link z dokumentu</h2>
              <p>
                Najprościej przejdziesz do właściwego wpisu, skanując kod QR z
                papierowej lub cyfrowej kopii.
              </p>
              <Link className="exam-link" href="/weryfikacja">
                Wróć do weryfikacji
              </Link>
            </>
          )}
        </aside>
      </div>
    </section>
  );
}
