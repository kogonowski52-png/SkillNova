"use client";

import {
  useActionState,
  useId,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import Link from "next/link";
import Script from "next/script";
import { ArrowRight, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { passwordStrength, type ActionState } from "@/lib/auth/validation";

export type FormAction = (
  state: ActionState,
  data: FormData,
) => Promise<ActionState>;

export function Feedback({ state }: { state: ActionState }) {
  if (state.error)
    return (
      <p className="auth-message auth-error" role="alert">
        {state.error}
      </p>
    );
  return state.message ? (
    <p className="auth-message auth-success" role="status">
      {state.message}
    </p>
  ) : null;
}

type FieldProps = ComponentProps<"input"> & {
  label: string;
  error?: string;
  help?: string;
  strength?: boolean;
};
export function Field({
  label,
  type,
  error,
  help,
  strength,
  onChange,
  ...input
}: FieldProps) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const [value, setValue] = useState("");
  const score = passwordStrength(value);
  const password = type === "password";
  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>
      <div className="auth-input-wrap">
        <input
          {...input}
          id={id}
          type={password && visible ? "text" : type}
          aria-invalid={!!error}
          aria-describedby={
            error || help || strength ? `${id}-description` : undefined
          }
          onChange={(event) => {
            if (strength) setValue(event.target.value);
            onChange?.(event);
          }}
        />
        {password && (
          <button
            className="auth-password-toggle"
            type="button"
            aria-label={`${visible ? "Ukryj" : "Pokaż"} pole: ${label}`}
            aria-pressed={visible}
            onClick={() => setVisible(!visible)}
          >
            {visible ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        )}
      </div>
      {(error || help || strength) && (
        <div
          id={`${id}-description`}
          className={error ? "auth-field-error" : "auth-help"}
        >
          {error || help}
          {strength && score > 0 && (
            <div className={`auth-strength strength-${score}`}>
              <meter min={0} max={3} value={score} aria-label="Siła hasła" />
              {["", "Słabe", "Dobre", "Silne"][score]}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function Submit({
  pending,
  children,
  disabled = false,
  secondary = false,
}: {
  pending: boolean;
  children: ReactNode;
  disabled?: boolean;
  secondary?: boolean;
}) {
  return (
    <Button
      className="auth-submit"
      variant={secondary ? "outline" : "primary"}
      type="submit"
      disabled={pending || disabled}
    >
      {pending ? (
        <>
          <LoaderCircle className="auth-spinner" size={17} /> Zapisywanie…
        </>
      ) : (
        <>
          {children}
          <ArrowRight size={17} />
        </>
      )}
    </Button>
  );
}

export function Captcha({
  siteKey,
  pending,
}: {
  siteKey: string;
  pending: boolean;
}) {
  const id = useId();
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  // A fresh widget is mounted after each request because tokens are single-use.
  return (
    <div key={id} className="auth-captcha">
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={() => setLoaded(true)}
        onError={() => setError(true)}
      />
      {loaded && !pending && <Turnstile siteKey={siteKey} />}
      {error && (
        <p className="auth-field-error" role="alert">
          Sprawdzenie bezpieczeństwa jest niedostępne. Odśwież stronę.
        </p>
      )}
    </div>
  );
}

function Turnstile({ siteKey }: { siteKey: string }) {
  return (
    <div
      ref={(element) => {
        if (!element) return;
        const api = (
          window as Window & {
            turnstile?: {
              render: (
                node: HTMLElement,
                options: { sitekey: string; language: string; size: string },
              ) => string;
              remove: (id: string) => void;
            };
          }
        ).turnstile;
        if (!api) return;
        const widget = api.render(element, {
          sitekey: siteKey,
          language: "pl",
          size: "flexible",
        });
        return () => api.remove(widget);
      }}
    />
  );
}

export function AuthForm({
  mode,
  action,
  enabled,
  siteKey,
  next,
  intent,
  documents,
}: {
  mode: "login" | "register" | "email" | "reset";
  action: FormAction;
  enabled: boolean;
  siteKey?: string | null;
  next?: string;
  intent?: "resend" | "reset";
  documents?: { terms: string; privacy: string };
}) {
  const [state, dispatch, pending] = useActionState(action, {});
  const error = (name: string) => state.fields?.[name]?.[0];
  const [email, setEmail] = useState("");
  const newPassword = mode === "register" || mode === "reset";
  return (
    <form action={dispatch} className="auth-form" autoComplete="on">
      <Feedback state={state} />
      <fieldset disabled={!enabled || pending}>
        {mode === "register" && (
          <Field
            label="Imię"
            name="firstName"
            required
            autoComplete="given-name"
            maxLength={80}
            error={error("firstName")}
            placeholder="np. Anna"
          />
        )}
        {mode !== "reset" && (
          <Field
            label="Adres e-mail"
            name="email"
            type="email"
            required
            autoComplete="email"
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            error={error("email")}
            placeholder="twoj@email.pl"
          />
        )}
        {mode !== "email" && (
          <Field
            label={mode === "reset" ? "Nowe hasło" : "Hasło"}
            name="password"
            type="password"
            required
            autoComplete={newPassword ? "new-password" : "current-password"}
            minLength={newPassword ? 12 : undefined}
            maxLength={newPassword ? 72 : 256}
            error={error("password")}
            help={
              newPassword
                ? "Co najmniej 12 znaków. Długa fraza jest łatwiejsza do zapamiętania."
                : undefined
            }
            strength={newPassword}
          />
        )}
        {newPassword && (
          <Field
            label="Powtórz hasło"
            name="confirmPassword"
            type="password"
            required
            autoComplete="new-password"
            minLength={12}
            maxLength={72}
            error={error("confirmPassword")}
          />
        )}
        {mode === "register" && (
          <>
            <input
              type="hidden"
              name="termsVersion"
              value={documents?.terms || ""}
            />
            <input
              type="hidden"
              name="privacyVersion"
              value={documents?.privacy || ""}
            />
            <label className="auth-check">
              <input type="checkbox" name="terms" required />
              <span>
                Akceptuję{" "}
                <Link href="/regulamin" target="_blank" rel="noopener">
                  regulamin
                </Link>{" "}
                i potwierdzam zapoznanie się z{" "}
                <Link
                  href="/polityka-prywatnosci"
                  target="_blank"
                  rel="noopener"
                >
                  polityką prywatności
                </Link>
                .
              </span>
            </label>
            {error("terms") && (
              <p className="auth-field-error">{error("terms")}</p>
            )}
            <label className="auth-check">
              <input type="checkbox" name="marketing" />
              <span>
                Chcę dostawać e-mailem informacje o nowych kursach i ofertach.
                Zgodę mogę wycofać w ustawieniach.
              </span>
            </label>
          </>
        )}
        {mode === "login" && (
          <>
            <input type="hidden" name="next" value={next || "/panel"} />
            <Link className="auth-underlink" href="/zapomniane-haslo">
              Nie pamiętam hasła
            </Link>
          </>
        )}
        {mode === "email" && (
          <input type="hidden" name="intent" value={intent || "reset"} />
        )}
        {siteKey && mode !== "reset" && enabled && (
          <Captcha siteKey={siteKey} pending={pending} />
        )}
        <Submit pending={pending} disabled={!enabled}>
          {
            {
              login: "Zaloguj się",
              register: "Załóż konto",
              email: "Wyślij wiadomość",
              reset: "Ustaw nowe hasło",
            }[mode]
          }
        </Submit>
      </fieldset>
      {state.resend && (
        <Link className="text-link" href="/zapomniane-haslo?cel=weryfikacja">
          Wyślij ponownie link weryfikacyjny
        </Link>
      )}
    </form>
  );
}
