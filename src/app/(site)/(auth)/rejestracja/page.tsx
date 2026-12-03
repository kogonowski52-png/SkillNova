import Link from "next/link";
import { AuthFrame } from "@/components/auth/frame";
import { AuthForm } from "@/components/auth/forms";
import { signUp } from "@/lib/auth/actions";
import { legalDocuments } from "@/lib/auth/session";
import { authCanRun, captchaSiteKey } from "@/lib/supabase/config";
import { platformSettings } from "@/lib/website";
import { meta } from "@/lib/seo";

export const metadata = meta(
  "Rejestracja",
  "Załóż konto Kursavio.",
  "/rejestracja",
  { index: false },
);
export default async function Registration() {
  const [docs, settings] = await Promise.all([
    legalDocuments(),
    platformSettings(),
  ]);
  const terms = docs.find((doc) => doc.kind === "terms");
  const privacy = docs.find((doc) => doc.kind === "privacy");
  const enabled = authCanRun() && settings.registration && !!terms && !!privacy;
  return (
    <AuthFrame
      title="Załóż konto"
      intro="Zapisuj interesujące Cię kursy i korzystaj z własnego panelu."
      foot={
        <>
          Masz już konto? <Link href="/logowanie">Zaloguj się</Link>
        </>
      }
    >
      {!enabled && (
        <p className="auth-message" role="status">
          Rejestracja jest wstrzymana do czasu udostępnienia usługi kont i
          zatwierdzenia dokumentów.
        </p>
      )}
      <AuthForm
        mode="register"
        action={signUp}
        enabled={enabled}
        siteKey={captchaSiteKey()}
        documents={
          terms && privacy
            ? { terms: terms.version, privacy: privacy.version }
            : undefined
        }
      />
    </AuthFrame>
  );
}
