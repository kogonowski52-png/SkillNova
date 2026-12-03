"use client";
import { useActionState, useRef } from "react";
import Link from "next/link";
import { Shield, X } from "lucide-react";
import {
  saveAdmin,
  sendSupport,
  startAdminMfa,
  verifyAdminMfa,
  type FormState,
  type MfaState,
} from "@/lib/admin/actions";

export function Hidden({
  values,
}: {
  values: Record<string, string | number | boolean | null | undefined>;
}) {
  return Object.entries(values)
    .filter(([, value]) => value !== null && value !== undefined)
    .map(([name, value]) => (
      <input key={name} type="hidden" name={name} value={String(value)} />
    ));
}

export type Option = readonly [string, string];
type CommonField = {
  label: string;
  name: string;
  value?: string | number;
  required?: boolean;
  hint?: string;
};
export function Field({
  label,
  name,
  type = "text",
  value,
  required,
  hint,
  min,
  max,
  maxLength = 180,
  placeholder,
  disabled,
}: CommonField & {
  type?: string;
  min?: number;
  max?: number;
  maxLength?: number;
  placeholder?: string;
  disabled?: boolean;
}) {
  return (
    <label className="adm-field">
      <span>{label}</span>
      <input
        name={name}
        type={type}
        defaultValue={value}
        min={min}
        max={max}
        maxLength={maxLength}
        required={required}
        placeholder={placeholder}
        disabled={disabled}
      />
      {hint && <small>{hint}</small>}
    </label>
  );
}
export function Area({
  label,
  name,
  value,
  required,
  hint,
  rows = 4,
  maxLength = 20000,
}: CommonField & { rows?: number; maxLength?: number }) {
  return (
    <label className="adm-field adm-span">
      <span>{label}</span>
      <textarea
        name={name}
        defaultValue={value}
        required={required}
        maxLength={maxLength}
        rows={rows}
      />
      {hint && <small>{hint}</small>}
    </label>
  );
}
export function Select({
  label,
  name,
  options,
  value,
  required,
  hint,
  blank,
}: CommonField & { options: readonly Option[]; blank?: string }) {
  return (
    <label className="adm-field">
      <span>{label}</span>
      <select
        name={name}
        defaultValue={String(value ?? "")}
        required={required}
      >
        {blank !== undefined && <option value="">{blank}</option>}
        {options.map(([id, text]) => (
          <option key={id} value={id}>
            {text}
          </option>
        ))}
      </select>
      {hint && <small>{hint}</small>}
    </label>
  );
}
export function Check({
  label,
  name,
  checked,
  required,
  value,
}: {
  label: string;
  name: string;
  checked?: boolean;
  required?: boolean;
  value?: string;
}) {
  return (
    <label className="adm-check">
      <input
        type="checkbox"
        name={name}
        defaultChecked={checked}
        required={required}
        value={value}
      />
      <span>{label}</span>
    </label>
  );
}
export function Status({ state }: { state: FormState }) {
  if (state.error)
    return (
      <p className="adm-message adm-error" role="alert">
        {state.error}
      </p>
    );
  if (state.notice)
    return (
      <p className="adm-message adm-success" role="status">
        {state.notice}
      </p>
    );
  return null;
}
export function AdminForm({
  mode,
  children,
  label = "Zapisz",
  critical = false,
  mfa = true,
  layout = "grid",
  buttonClass = "adm-button",
}: {
  mode: string;
  children: React.ReactNode;
  label?: string;
  critical?: boolean;
  mfa?: boolean;
  layout?: "grid" | "stack";
  buttonClass?: string;
}) {
  const [state, action, pending] = useActionState(
    saveAdmin.bind(null, mode),
    {},
  );
  return (
    <form
      className={`adm-form adm-form-${layout}`}
      action={action}
      aria-busy={pending}
    >
      {children}
      <div className="adm-form-end">
        {critical && !mfa ? (
          <Link className="adm-button adm-secondary" href="/administracja/mfa">
            <Shield size={15} /> Potwierdź dostęp MFA
          </Link>
        ) : (
          <button type="submit" className={buttonClass} disabled={pending}>
            {pending ? "Zapisywanie…" : label}
          </button>
        )}
        <Status state={state} />
      </div>
    </form>
  );
}
export function Drawer({
  title,
  button,
  children,
}: {
  title: string;
  button: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        className="adm-button adm-secondary"
        onClick={() => ref.current?.showModal()}
      >
        {button}
      </button>
      <dialog
        ref={ref}
        className="adm-detail-drawer"
        aria-label={title}
        onClick={(event) => {
          if (event.target === event.currentTarget) ref.current?.close();
        }}
      >
        <div className="adm-detail-panel">
          <header>
            <h2>{title}</h2>
            <button
              className="adm-icon"
              type="button"
              aria-label="Zamknij panel"
              onClick={() => ref.current?.close()}
            >
              <X size={20} />
            </button>
          </header>
          {children}
        </div>
      </dialog>
    </>
  );
}
export function MfaForm({ verified }: { verified: boolean }) {
  const [setup, start, starting] = useActionState<MfaState>(startAdminMfa, {});
  const [state, verify, checking] = useActionState<MfaState, FormData>(
    verifyAdminMfa,
    {},
  );
  if (verified)
    return (
      <p className="adm-message adm-success">
        Sesja została potwierdzona kodem MFA.
      </p>
    );
  return (
    <div className="adm-stack">
      {!setup.factor && (
        <form action={start}>
          <button className="adm-button" disabled={starting}>
            {starting ? "Sprawdzanie…" : "Rozpocznij potwierdzanie"}
          </button>
        </form>
      )}
      <Status state={setup} />
      {setup.factor && (
        <form className="adm-form adm-form-stack" action={verify}>
          {setup.qr?.startsWith("data:image/svg+xml") && (
            <div className="adm-qr">
              {/* eslint-disable-next-line @next/next/no-img-element -- ephemeral enrolment QR from Supabase Auth */}
              <img
                src={setup.qr}
                alt="Kod QR do dodania konta Kursavio w aplikacji uwierzytelniającej"
                width="216"
                height="216"
              />
            </div>
          )}
          <Hidden values={{ factor: setup.factor }} />
          <label className="adm-field">
            <span>Kod z aplikacji</span>
            <input
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
            />
          </label>
          <button className="adm-button" disabled={checking}>
            {checking ? "Potwierdzanie…" : "Potwierdź kod"}
          </button>
          <Status state={state} />
        </form>
      )}
    </div>
  );
}
export function SupportForm({ id }: { id?: string }) {
  const [state, action, pending] = useActionState(sendSupport, {});
  return (
    <form className="adm-form adm-form-stack" action={action}>
      {id ? (
        <Hidden values={{ id }} />
      ) : (
        <>
          <Select
            label="Temat zgłoszenia"
            name="category"
            options={[
              ["technical", "Problem techniczny"],
              ["account", "Konto"],
              ["access", "Dostęp do kursu"],
              ["privacy", "Prywatność"],
            ]}
          />
          <Field label="Tytuł" name="title" required />
        </>
      )}
      <Area
        label={id ? "Twoja odpowiedź" : "Opisz sprawę"}
        name="body"
        maxLength={4000}
        required
      />
      <button className="adm-button" disabled={pending}>
        {pending ? "Wysyłanie…" : "Wyślij"}
      </button>
      <Status state={state} />
    </form>
  );
}
