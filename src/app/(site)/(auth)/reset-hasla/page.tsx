import Link from "next/link";
import { AuthFrame } from "@/components/auth/frame";
import { AuthForm } from "@/components/auth/forms";
import { resetPassword } from "@/lib/auth/actions";
import { recoveryIsValid } from "@/lib/auth/guards";
import { authDatabase, hasSessionCookie } from "@/lib/supabase/server";
import { meta } from "@/lib/seo";

export const metadata = meta(
  "Ustaw nowe hasło",
  "Ustaw nowe hasło konta Kursavio.",
  "/reset-hasla",
  { index: false },
);
export default async function Reset() {
  const db = (await hasSessionCookie()) ? await authDatabase() : null;
  const enabled = !!db && (await recoveryIsValid(db));
  return (
    <AuthFrame
      title="Ustaw nowe hasło"
      intro="Wybierz hasło, którego użyjesz do następnego logowania."
      foot={<Link href="/zapomniane-haslo">Zamów nowy link</Link>}
    >
      {!enabled && (
        <p className="auth-message" role="status">
          Aby ustawić nowe hasło, otwórz ważny link z wiadomości Kursavio.
        </p>
      )}
      <AuthForm mode="reset" action={resetPassword} enabled={enabled} />
    </AuthFrame>
  );
}
