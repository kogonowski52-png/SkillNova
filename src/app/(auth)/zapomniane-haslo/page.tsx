import Link from "next/link";
import { AuthFrame } from "@/components/auth/frame";
import { AuthForm } from "@/components/auth/forms";
import { sendAccountEmail } from "@/lib/auth/actions";
import { authCanRun, captchaSiteKey } from "@/lib/supabase/config";
import { meta } from "@/lib/seo";

export const metadata = meta(
  "Odzyskaj dostęp",
  "Odzyskaj dostęp do konta Kursavio.",
  "/zapomniane-haslo",
  { index: false },
);
export default async function Forgot({
  searchParams,
}: {
  searchParams: Promise<{ cel?: string }>;
}) {
  const resend = (await searchParams).cel === "weryfikacja";
  const enabled = authCanRun();
  return (
    <AuthFrame
      title={resend ? "Potwierdź adres e-mail" : "Odzyskaj dostęp"}
      intro={
        resend
          ? "Podaj adres użyty przy rejestracji."
          : "Podaj adres e-mail konta, aby otrzymać link do zmiany hasła."
      }
      foot={<Link href="/logowanie">Wróć do logowania</Link>}
    >
      {!enabled && (
        <p className="auth-message" role="status">
          Wysyłka wiadomości jest chwilowo niedostępna.
        </p>
      )}
      <AuthForm
        mode="email"
        action={sendAccountEmail}
        enabled={enabled}
        siteKey={captchaSiteKey()}
        intent={resend ? "resend" : "reset"}
      />
    </AuthFrame>
  );
}
