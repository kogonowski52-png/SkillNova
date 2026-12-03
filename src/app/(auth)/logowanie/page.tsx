import Link from "next/link";
import { AuthFrame } from "@/components/auth/frame";
import { AuthForm } from "@/components/auth/forms";
import { signIn } from "@/lib/auth/actions";
import { safeReturnPath } from "@/lib/auth/validation";
import { authCanRun, captchaSiteKey } from "@/lib/supabase/config";
import { meta } from "@/lib/seo";

export const metadata = meta(
  "Logowanie",
  "Zaloguj się do Kursavio.",
  "/logowanie",
  { index: false },
);
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ dalej?: string; haslo?: string }>;
}) {
  const query = await searchParams;
  const enabled = authCanRun();
  return (
    <AuthFrame
      title="Zaloguj się"
      intro="Wróć do swojej listy kursów i kontynuuj naukę."
      foot={
        <>
          Nie masz konta? <Link href="/rejestracja">Załóż konto</Link>
        </>
      }
    >
      {!enabled && (
        <p className="auth-message" role="status">
          Usługa kont jest chwilowo niedostępna. Katalog i darmowa lekcja są
          dostępne bez logowania, gdy katalog jest uruchomiony.
        </p>
      )}
      {query.haslo === "zmienione" && (
        <p className="auth-message auth-success" role="status">
          Hasło zostało zmienione. Zaloguj się ponownie.
        </p>
      )}
      <AuthForm
        mode="login"
        action={signIn}
        enabled={enabled}
        siteKey={captchaSiteKey()}
        next={safeReturnPath(query.dalej)}
      />
    </AuthFrame>
  );
}
