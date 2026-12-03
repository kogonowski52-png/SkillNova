"use client";
import { useActionState } from "react";
import { ArrowRight, ShieldCheck } from "lucide-react";
import {
  administerCertificate,
  beginExam,
  checkCertificateSurname,
  claimCertificate,
  lookupCertificate,
  requestCertificateChange,
  type Operation,
} from "@/lib/assessment/actions";

function Feedback({ state }: { state: Operation }) {
  if (state.error)
    return (
      <p className="exam-feedback error" role="alert">
        {state.error}
      </p>
    );
  if (state.success)
    return (
      <p className="exam-feedback success" role="status">
        {state.success}
      </p>
    );
  return null;
}
export function StartExamButton({
  course,
  exam,
  disabled,
}: {
  course: string;
  exam: string;
  disabled: boolean;
}) {
  const [state, action, pending] = useActionState(
    beginExam.bind(null, course, exam),
    {},
  );
  return (
    <form action={action} className="exam-form">
      <button className="exam-button" disabled={disabled || pending}>
        {pending ? "Przygotowywanie pytań…" : "Rozpocznij podejście"}
        <ArrowRight size={17} />
      </button>
      <Feedback state={state} />
    </form>
  );
}
export function ClaimCertificateForm({
  attempt,
  first,
  last,
}: {
  attempt: string;
  first: string;
  last: string;
}) {
  const [state, action, pending] = useActionState(
    claimCertificate.bind(null, attempt),
    {},
  );
  return (
    <form
      action={action}
      className="exam-form"
      aria-label="Wystawienie certyfikatu"
    >
      <div className="exam-form-grid">
        <label>
          Imię
          <input
            name="given"
            maxLength={80}
            defaultValue={first}
            autoComplete="given-name"
            required
          />
        </label>
        <label>
          Nazwisko
          <input
            name="family"
            maxLength={100}
            defaultValue={last}
            autoComplete="family-name"
            required
          />
        </label>
      </div>
      <label className="exam-check">
        <input name="confirmed" type="checkbox" required /> Potwierdzam, że te
        dane mają znaleźć się na certyfikacie.
      </label>
      <p>
        Publiczna weryfikacja domyślnie pokazuje dane dokumentu. Osoba z linkiem
        może potwierdzić nazwisko, jeśli je zna.
      </p>
      <button className="exam-button" disabled={pending}>
        {pending ? "Wystawianie…" : "Wystaw certyfikat"}{" "}
        <ShieldCheck size={18} />
      </button>
      <Feedback state={state} />
    </form>
  );
}
export function CertificateLookup() {
  const [state, action, pending] = useActionState(lookupCertificate, {});
  return (
    <form action={action} className="exam-form">
      <label>
        Link lub identyfikator weryfikacyjny
        <input
          name="token"
          maxLength={500}
          placeholder="Wklej link z dokumentu"
          autoComplete="off"
          required
        />
      </label>
      <button className="exam-button" disabled={pending}>
        Sprawdź dokument <ArrowRight size={17} />
      </button>
      <Feedback state={state} />
    </form>
  );
}
export function SurnameLookup({ token }: { token: string }) {
  const [state, action, pending] = useActionState(
    checkCertificateSurname.bind(null, token),
    {},
  );
  return (
    <form action={action} className="exam-form">
      <label>
        Nazwisko z dokumentu
        <input name="surname" autoComplete="off" required maxLength={100} />
      </label>
      <button className="exam-button secondary" disabled={pending}>
        Sprawdź zgodność
      </button>
      <Feedback state={state} />
    </form>
  );
}
export function CertificateCorrection({
  document,
  first,
  last,
}: {
  document: string;
  first: string;
  last: string;
}) {
  const [state, action, pending] = useActionState(
    requestCertificateChange.bind(null, document),
    {},
  );
  return (
    <form action={action} className="exam-form">
      <div className="exam-form-grid">
        <label>
          Poprawne imię
          <input name="given" maxLength={80} defaultValue={first} required />
        </label>
        <label>
          Poprawne nazwisko
          <input name="family" maxLength={100} defaultValue={last} required />
        </label>
      </div>
      <label>
        Powód korekty
        <textarea
          name="reason"
          minLength={10}
          maxLength={1500}
          rows={3}
          required
        />
      </label>
      <button className="exam-button secondary" disabled={pending}>
        Wyślij zgłoszenie
      </button>
      <Feedback state={state} />
    </form>
  );
}
export function CertificateAdminForm({ target }: { target?: string }) {
  const [state, action, pending] = useActionState(administerCertificate, {});
  return (
    <form action={action} className="exam-form">
      {target ? (
        <input type="hidden" name="target" value={target} />
      ) : (
        <label>
          Identyfikator dokumentu (UUID)
          <input name="target" maxLength={36} required />
        </label>
      )}
      <label>
        Uzasadnienie administracyjne
        <textarea
          name="reason"
          rows={2}
          minLength={10}
          maxLength={1500}
          required
        />
      </label>
      {target ? (
        <div className="exam-button-row">
          <button
            name="choice"
            value="accept"
            className="exam-button"
            disabled={pending}
          >
            Zatwierdź i wystaw ponownie
          </button>
          <button
            name="choice"
            value="decline"
            className="exam-button secondary"
            disabled={pending}
          >
            Odrzuć korektę
          </button>
        </div>
      ) : (
        <button
          name="choice"
          value="revoke"
          className="exam-button danger"
          disabled={pending}
        >
          Unieważnij dokument
        </button>
      )}
      <Feedback state={state} />
    </form>
  );
}
