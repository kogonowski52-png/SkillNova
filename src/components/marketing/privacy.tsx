"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { AnalyticsNavigation } from "./analytics";
import { Button } from "@/components/ui/button";
import {
  privacyVersion,
  type PrivacyChoice,
  type PrivacyDecision,
} from "@/lib/marketing/privacy";

const declined = { analytics: false, advertising: false };
const accepted = { analytics: true, advertising: true };

export function PrivacyPreferences({
  history,
  initial,
  analyticsAvailable,
}: {
  history: PrivacyDecision[];
  initial: PrivacyDecision | null;
  analyticsAvailable: boolean;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [decisions, setDecisions] = useState(history);
  const [current, setCurrent] = useState(initial);
  const [selection, setSelection] = useState<PrivacyChoice>(
    initial ?? declined,
  );
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const focus = useRef<HTMLButtonElement>(null);

  function open() {
    setSelection(current ?? declined);
    setMessage("");
    modal.current?.showModal();
  }
  async function save(choice: PrivacyChoice) {
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/preferencje-prywatnosci", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          analytics: choice.analytics,
          advertising: choice.advertising,
        }),
      });
      if (!response.ok) throw new Error();
      const entry: PrivacyDecision = await response.json();
      setCurrent(entry);
      setDecisions((previous) => [...previous.slice(-7), entry]);
      modal.current?.close();
      focus.current?.focus();
    } catch {
      setMessage("Nie udało się zapisać ustawień. Spróbuj ponownie.");
    } finally {
      setPending(false);
    }
  }
  return (
    <div id="preferencje-prywatnosci" className="container privacy-controls">
      {analyticsAvailable && (
        <AnalyticsNavigation enabled={current?.analytics === true} />
      )}
      {!current && (
        <section className="privacy-notice" aria-labelledby="cookie-title">
          <div>
            <h2 id="cookie-title">Twoja prywatność</h2>
            <p>
              Niezbędne pliki cookie obsługują funkcje serwisu. O opcjonalnej
              analityce i reklamie decydujesz samodzielnie.
            </p>
          </div>
          <div className="privacy-actions">
            <Button
              type="button"
              disabled={pending}
              onClick={() => void save(accepted)}
            >
              Akceptuj wszystkie
            </Button>
            <Button
              type="button"
              disabled={pending}
              onClick={() => void save(declined)}
            >
              Odrzuć opcjonalne
            </Button>
            <Button type="button" variant="outline" onClick={open}>
              Dostosuj ustawienia
            </Button>
          </div>
        </section>
      )}
      <button
        type="button"
        ref={focus}
        className="text-link privacy-settings"
        onClick={open}
      >
        Preferencje prywatności
      </button>
      {message && <p role="alert">{message}</p>}
      <dialog
        ref={modal}
        className="privacy-dialog"
        aria-labelledby="privacy-title"
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void save(selection);
          }}
        >
          <div className="privacy-title">
            <h2 id="privacy-title">Preferencje prywatności</h2>
            <button
              type="button"
              className="text-link"
              onClick={() => modal.current?.close()}
            >
              Zamknij
            </button>
          </div>
          <p>
            Ustawienia dotyczą tej przeglądarki. Obowiązuje wersja{" "}
            {privacyVersion}.
          </p>
          <p>
            <strong>Niezbędne</strong> · zawsze aktywne. Obsługują m.in. sesję,
            koszyk i zapamiętanie decyzji.
          </p>
          <label>
            <input
              type="checkbox"
              checked={selection.analytics}
              onChange={(event) =>
                setSelection({ ...selection, analytics: event.target.checked })
              }
            />{" "}
            <span>
              <strong>Analityka</strong>
              <small>Pomiar korzystania z publicznych części serwisu.</small>
            </span>
          </label>
          <label>
            <input
              type="checkbox"
              checked={selection.advertising}
              onChange={(event) =>
                setSelection({
                  ...selection,
                  advertising: event.target.checked,
                })
              }
            />{" "}
            <span>
              <strong>Reklama</strong>
              <small>
                Pomiar działań związanych z kampaniami. Integracje zewnętrzne
                pozostają wyłączone.
              </small>
            </span>
          </label>
          {!!decisions.length && (
            <details>
              <summary>Historia decyzji na tym urządzeniu</summary>
              <ol>
                {[...decisions].reverse().map((entry, index) => (
                  <li key={index}>
                    <time dateTime={entry.decidedAt}>
                      {new Date(entry.decidedAt).toLocaleString("pl-PL", {
                        timeZone: "Europe/Warsaw",
                      })}
                    </time>{" "}
                    · {entry.version} · analityka{" "}
                    {entry.analytics ? "tak" : "nie"} · reklama{" "}
                    {entry.advertising ? "tak" : "nie"}
                  </li>
                ))}
              </ol>
            </details>
          )}
          <Link
            className="text-link"
            href="/polityka-prywatnosci"
            onClick={() => modal.current?.close()}
          >
            Polityka prywatności
          </Link>
          <div className="privacy-actions">
            <Button type="submit" disabled={pending}>
              Zapisz ustawienia
            </Button>
            <Button
              type="button"
              disabled={pending}
              onClick={() => void save(declined)}
            >
              Odrzuć opcjonalne
            </Button>
          </div>
          {message && <p role="alert">{message}</p>}
        </form>
      </dialog>
    </div>
  );
}
