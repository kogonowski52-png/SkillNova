"use client";

import { useActionState, useSyncExternalStore } from "react";
import Link from "next/link";
import { confirmEmail } from "@/lib/auth/actions";
import { Feedback, Submit } from "./forms";

export function ConfirmForm() {
  const [state, action, pending] = useActionState(confirmEmail, {});
  const fragment = useSyncExternalStore(
    subscribe,
    () => window.location.hash,
    () => "",
  );
  const data = new URLSearchParams(fragment.slice(1));
  const usable = data.has("token_hash") && data.has("type");
  return (
    <form
      className="auth-form"
      action={action}
      onSubmit={() =>
        window.history.replaceState(null, "", window.location.pathname)
      }
    >
      <Feedback state={state} />
      {!usable && !state.message && !state.error && (
        <p className="auth-message">
          Otwórz odnośnik z wiadomości Kursavio, aby potwierdzić operację.
        </p>
      )}
      <input type="hidden" name="token" value={data.get("token_hash") ?? ""} />
      <input type="hidden" name="kind" value={data.get("type") ?? ""} />
      <Submit pending={pending} disabled={!usable}>
        {data.get("type") === "recovery"
          ? "Przejdź do zmiany hasła"
          : "Potwierdź adres"}
      </Submit>
      <Link href="/zapomniane-haslo?cel=weryfikacja" className="text-link">
        Zamów nową wiadomość
      </Link>
    </form>
  );
}

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}
