"use client";
import { useActionState, type ReactNode } from "react";
import {
  BadgeCheck,
  Bell,
  CircleAlert,
  Download,
  KeyRound,
  Mail,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Captcha,
  Feedback,
  Field,
  Submit,
  type FormAction,
} from "@/components/auth/forms";
import {
  changeEmail,
  changePassword,
  grantAccess,
  requestDeletion,
  saveCommunication,
  saveMarketing,
  saveProfile,
  updateRole,
} from "@/lib/auth/account-actions";
import type { ActionState } from "@/lib/auth/validation";
import { roles, type Profile } from "@/lib/supabase/database";

function SettingsForm({
  action,
  submit,
  children,
}: {
  action: FormAction;
  submit: string;
  children: (state: ActionState, pending: boolean) => ReactNode;
}) {
  const [state, dispatch, pending] = useActionState(action, {});
  return (
    <form action={dispatch} className="settings-form auth-form">
      <Feedback state={state} />
      <fieldset disabled={pending}>
        {children(state, pending)}
        <Submit pending={pending} secondary>
          {submit}
        </Submit>
      </fieldset>
    </form>
  );
}

export function AccountSettings({
  profile,
  email,
  marketing,
  deletionRequested,
  siteKey,
}: {
  profile: Profile;
  email: string;
  marketing: boolean;
  deletionRequested: boolean;
  siteKey: string | null;
}) {
  return (
    <div className="settings-grid">
      <section className="account-card">
        <h2>
          <UserRound size={20} /> Dane profilu
        </h2>
        <p>
          Imię personalizuje panel. Nazwisko możesz dodać w przyszłości do
          certyfikatu.
        </p>
        <SettingsForm action={saveProfile} submit="Zapisz profil">
          {(state) => (
            <>
              <Field
                name="firstName"
                label="Imię"
                defaultValue={profile.first_name}
                maxLength={80}
                required
                autoComplete="given-name"
                error={state.fields?.firstName?.[0]}
              />
              <Field
                name="lastName"
                label="Nazwisko (opcjonalne)"
                defaultValue={profile.last_name ?? ""}
                maxLength={100}
                autoComplete="family-name"
                error={state.fields?.lastName?.[0]}
              />
            </>
          )}
        </SettingsForm>
      </section>
      <section className="account-card">
        <h2>
          <Mail size={20} /> Adres e-mail
        </h2>
        <p className="account-current-email">{email}</p>
        <p>Zmiana adresu wymaga potwierdzenia w wiadomości.</p>
        <SettingsForm action={changeEmail} submit="Wyślij potwierdzenie">
          {(state, pending) => (
            <>
              <Field
                name="email"
                label="Nowy adres e-mail"
                type="email"
                required
                autoComplete="email"
                error={state.fields?.email?.[0]}
              />
              <Field
                name="current"
                label="Bieżące hasło do zmiany adresu"
                type="password"
                required
                autoComplete="current-password"
              />
              {siteKey && <Captcha siteKey={siteKey} pending={pending} />}
            </>
          )}
        </SettingsForm>
      </section>
      <section className="account-card">
        <h2>
          <KeyRound size={20} /> Hasło
        </h2>
        <p>Ustaw własną frazę o długości co najmniej 12 znaków.</p>
        <SettingsForm action={changePassword} submit="Zmień hasło">
          {(state, pending) => (
            <>
              <Field
                name="current"
                label="Bieżące hasło"
                type="password"
                required
                autoComplete="current-password"
              />
              <Field
                name="password"
                label="Nowe hasło"
                type="password"
                minLength={12}
                maxLength={72}
                required
                autoComplete="new-password"
                error={state.fields?.password?.[0]}
                strength
              />
              <Field
                name="confirmPassword"
                label="Powtórz nowe hasło"
                type="password"
                minLength={12}
                maxLength={72}
                required
                autoComplete="new-password"
                error={state.fields?.confirmPassword?.[0]}
              />
              {siteKey && <Captcha siteKey={siteKey} pending={pending} />}
            </>
          )}
        </SettingsForm>
      </section>
      <section className="account-card">
        <h2>
          <Bell size={20} /> Komunikacja
        </h2>
        <p>
          Ustaw preferencje dotyczące wiadomości. Wysyłka marketingowa zostanie
          uruchomiona w osobnym etapie.
        </p>
        <SettingsForm action={saveCommunication} submit="Zapisz preferencje">
          {() => (
            <label className="auth-check">
              <input
                name="communication"
                type="checkbox"
                defaultChecked={profile.communication}
              />
              <span>Chcę dostawać przypomnienia o nauce.</span>
            </label>
          )}
        </SettingsForm>
        <SettingsForm action={saveMarketing} submit="Zapisz zgodę">
          {() => (
            <label className="auth-check">
              <input
                name="marketing"
                type="checkbox"
                defaultChecked={marketing}
              />
              <span>
                Zgadzam się na informacje o kursach i ofertach. Mogę wycofać
                zgodę w każdej chwili.
              </span>
            </label>
          )}
        </SettingsForm>
      </section>
      <section className="account-card">
        <h2>
          <Download size={20} /> Kopia danych
        </h2>
        <p>Pobierz dane konta w formacie JSON.</p>
        <Button asChild variant="outline">
          <a href="/konto/eksport" download>
            Pobierz dane
          </a>
        </Button>
      </section>
      <section className="account-card">
        <h2>
          <CircleAlert size={20} /> Usunięcie konta
        </h2>
        <p>Wniosek zostanie rozpatrzony z uwzględnieniem zasad retencji.</p>
        {deletionRequested ? (
          <p className="auth-message" role="status">
            Wniosek oczekuje na rozpatrzenie.
          </p>
        ) : (
          <SettingsForm action={requestDeletion} submit="Złóż wniosek">
            {() => (
              <label className="auth-check">
                <input name="confirmed" type="checkbox" required />
                <span>Chcę złożyć wniosek o usunięcie konta.</span>
              </label>
            )}
          </SettingsForm>
        )}
      </section>
    </div>
  );
}

export function AdminForms({ canChangeRoles }: { canChangeRoles: boolean }) {
  return (
    <div className="settings-grid">
      {canChangeRoles && (
        <section className="account-card">
          <h2>
            <BadgeCheck size={20} /> Rola konta
          </h2>
          <SettingsForm action={updateRole} submit="Zapisz rolę">
            {() => (
              <>
                <Field
                  name="target"
                  label="Identyfikator konta (UUID)"
                  required
                />
                <label className="auth-field">
                  Rola
                  <select name="newRole">
                    {roles.map((role) => (
                      <option key={role} value={role}>
                        {role}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
          </SettingsForm>
        </section>
      )}
      <section className="account-card">
        <h2>Dostęp do opublikowanego kursu</h2>
        <SettingsForm action={grantAccess} submit="Przyznaj dostęp">
          {() => (
            <>
              <Field
                name="target"
                label="Identyfikator konta (UUID)"
                required
              />
              <Field
                name="course"
                label="Identyfikator kursu"
                placeholder="SN-101"
                required
              />
            </>
          )}
        </SettingsForm>
      </section>
    </div>
  );
}
