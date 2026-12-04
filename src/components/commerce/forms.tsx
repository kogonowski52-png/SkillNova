"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Banknote,
  CreditCard,
  RotateCw,
  Smartphone,
} from "lucide-react";
import {
  placeOrder,
  simulatePayment,
  startPayment,
} from "@/lib/commerce/actions";
import { gross, methodLabels, type LegalDocument } from "@/lib/commerce/model";
import { Button } from "@/components/ui/button";

const acceptances = {
  terms: "Akceptuję testowe warunki zakupu.",
  delivery: "Zapoznałem się z informacją o dostarczeniu treści cyfrowych.",
  commencement:
    "Proszę o rozpoczęcie testowego udostępniania po potwierdzeniu płatności.",
  withdrawal: "Potwierdzam zapoznanie się z informacją o odstąpieniu.",
  marketing: "Zapisz w teście moją opcjonalną zgodę marketingową.",
};

export function CheckoutForm({
  email,
  quote,
  requestKey,
  documents,
  total,
}: {
  email: string;
  quote: string;
  requestKey: string;
  documents: LegalDocument[];
  total: number;
}) {
  const [result, action, pending] = useActionState(placeOrder, {});
  return (
    <form id="dane-zamowienia" action={action} className="commerce-stack">
      <section className="commerce-sheet">
        <div className="commerce-section-title">
          <h2>Dane kupującego</h2>
        </div>
        <label className="commerce-field">
          Potwierdzony adres e-mail
          <input readOnly value={email} type="email" />
        </label>
        <p className="commerce-hint">
          Na ten adres testowy trafi potwierdzenie. Dostęp będzie przypisany do
          tego konta.
        </p>
      </section>
      <section className="commerce-sheet" id="dokumenty-zakupu">
        <div className="commerce-section-title">
          <h2>Dokumenty i oświadczenia</h2>
        </div>
        <p className="commerce-hint">
          Dokumenty dotyczą wyłącznie symulacji. Każde oświadczenie jest
          zapisywane z wersją dokumentu.
        </p>
        <div className="commerce-consents">
          {documents.map((document) => (
            <div key={document.kind} className="commerce-consent">
              <label>
                <input
                  type="checkbox"
                  name={document.kind}
                  required={document.kind !== "marketing"}
                />
                <span>
                  {acceptances[document.kind]}
                  {document.kind === "marketing" && <small>Opcjonalne</small>}
                </span>
              </label>
              <details>
                <summary>
                  {document.title} · {document.version}
                </summary>
                <p>{document.body}</p>
              </details>
            </div>
          ))}
        </div>
      </section>
      <input type="hidden" name="quote" value={quote} />
      <input type="hidden" name="key" value={requestKey} />
      {result.error && (
        <p role="alert" className="commerce-alert">
          {result.error}
        </p>
      )}
      <div className="commerce-submit">
        <Button type="submit" disabled={pending}>
          {pending
            ? "Zapisuję zamówienie…"
            : `Zamawiam z obowiązkiem zapłaty w teście · ${gross(total)}`}{" "}
          <ArrowRight size={17} />
        </Button>
        <p>Symulacja. Żadne środki nie zostaną pobrane.</p>
      </div>
    </form>
  );
}

const methodIcons = { blik: Smartphone, transfer: Banknote, card: CreditCard };
export function PaymentForm({
  id,
  requestKey,
  retry,
  laboratory = false,
  hotPayOffline = false,
}: {
  id: string;
  requestKey: string;
  retry: boolean;
  laboratory?: boolean;
  hotPayOffline?: boolean;
}) {
  const [result, action, pending] = useActionState(startPayment, {});
  return (
    <form action={action} className="commerce-stack">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="key" value={requestKey} />
      {hotPayOffline ? (
        <input type="hidden" name="method" value="transfer" />
      ) : (
        <fieldset className="commerce-methods">
          <legend>Wybierz metodę testową</legend>
          <div>
            {Object.entries(methodLabels)
              .filter(([method]) => !laboratory || method !== "card")
              .map(([method, label], index) => {
                const Icon = methodIcons[method as keyof typeof methodIcons];
                return (
                  <label key={method}>
                    <input
                      type="radio"
                      name="method"
                      value={method}
                      defaultChecked={index === 0}
                    />
                    <Icon size={22} />
                    {label}
                  </label>
                );
              })}
          </div>
        </fieldset>
      )}
      {result.error && (
        <p role="alert" className="commerce-alert">
          {result.error}
        </p>
      )}
      <Button disabled={pending} className="commerce-fit" type="submit">
        {pending
          ? "Przygotowuję płatność…"
          : hotPayOffline
            ? "Sprawdź inicjalizację HotPay offline"
            : retry
              ? "Ponów płatność testową"
              : laboratory
                ? "Przejdź do lokalnej bramki"
                : "Przejdź do symulatora"}{" "}
        <ArrowRight size={17} />
      </Button>
    </form>
  );
}

export function SimulatorForm({ id }: { id: string }) {
  const [result, action, pending] = useActionState(simulatePayment, {});
  return (
    <form action={action} className="commerce-stack">
      <input type="hidden" name="id" value={id} />
      {result.error && (
        <p role="alert" className="commerce-alert">
          {result.error}
        </p>
      )}
      <div className="commerce-simulator-actions">
        <Button name="scenario" value="paid" disabled={pending} type="submit">
          Potwierdź płatność testową <ArrowRight size={17} />
        </Button>
        <Button
          name="scenario"
          value="failed"
          disabled={pending}
          type="submit"
          variant="outline"
        >
          Zasymuluj odmowę
        </Button>
        <Button
          name="scenario"
          value="cancelled"
          disabled={pending}
          type="submit"
          variant="ghost"
        >
          Anuluj próbę
        </Button>
      </div>
      <details className="commerce-scenarios">
        <summary>Scenariusze techniczne</summary>
        <div>
          {[
            ["delay", "Opóźnij potwierdzenie"],
            ["expired", "Wygaś próbę"],
            ["duplicate", "Powtórz powiadomienie"],
            ["amount", "Niewłaściwa kwota"],
            ["currency", "Niewłaściwa waluta"],
            ["signature", "Niepoprawny podpis"],
            ["offline", "Niedostępność usługi"],
          ].map(([value, name]) => (
            <Button
              key={value}
              type="submit"
              name="scenario"
              value={value}
              variant="outline"
              className="commerce-small"
              disabled={pending}
            >
              {name}
            </Button>
          ))}
        </div>
      </details>
    </form>
  );
}

export function RefreshStatus() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="text-link commerce-fit"
      onClick={() => router.refresh()}
    >
      <RotateCw size={17} /> Odśwież status
    </button>
  );
}
