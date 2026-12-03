import { ScanLine, ShieldCheck } from "lucide-react";
import { CertificateLookup } from "@/components/assessment/forms";
import { meta } from "@/lib/seo";
export const metadata = meta(
  "Weryfikacja certyfikatu",
  "Sprawdź dokument Kursavio.",
  "/weryfikacja",
  { index: false },
);
export default function VerifyLanding() {
  return (
    <section className="exam-verification">
      <div className="exam-card verification-split">
        <div>
          <span className="exam-eyebrow">
            <ShieldCheck size={18} /> Rejestr Kursavio
          </span>
          <h1>Sprawdź certyfikat</h1>
          <p>
            Zeskanuj kod QR z dokumentu lub wklej zapisany na nim link, aby
            sprawdzić jego autentyczność.
          </p>
          <CertificateLookup />
        </div>
        <aside>
          <ScanLine size={42} />
          <h2>Weryfikacja przez QR</h2>
          <p>
            Każdy dokument ma indywidualny link weryfikacyjny. Weryfikacja
            pokazuje status, nazwę kursu i dane wystawcy.
          </p>
        </aside>
      </div>
    </section>
  );
}
