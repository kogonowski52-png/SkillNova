"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock3,
  Flag,
  ListOrdered,
} from "lucide-react";
import { type AnswerValue, type Attempt } from "@/domain/assessment";
import { finishExam, saveExam } from "@/lib/assessment/actions";
import { Question } from "./question";

type Draft = {
  value: AnswerValue;
  flagged: boolean;
  revision: number;
  dirty: boolean;
  nonce: number;
  problem?: string;
  conflict?: { value: AnswerValue; flagged: boolean; revision: number };
};
function hasAnswer(value: AnswerValue) {
  return Array.isArray(value)
    ? !!value.length && value.every(Boolean)
    : typeof value === "string" && !!value.trim();
}
const time = (ms: number) => {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
};
export function ExamPlayer({ attempt }: { attempt: Attempt }) {
  const questions = attempt.questions ?? [];
  const initial = questions.map((q): Draft => ({
    value: q.answer,
    flagged: q.flagged,
    revision: q.revision,
    dirty: false,
    nonce: 0,
  }));
  const router = useRouter();
  const live = useRef(initial);
  const [drafts, setDrafts] = useState(initial);
  const [index, setIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [finished, setFinished] = useState(false);
  const [message, setMessage] = useState("");
  const [remaining, setRemaining] = useState(
    attempt.expires
      ? Date.parse(attempt.expires) - Date.parse(attempt.serverNow)
      : null,
  );
  const dialog = useRef<HTMLDialogElement>(null);
  const closing = useRef<HTMLButtonElement>(null);
  const active = useRef<Promise<void> | null>(null);
  const setRow = useCallback(
    (at: number, change: (current: Draft) => Draft) => {
      live.current = live.current.map((draft, i) =>
        i === at ? change(draft) : draft,
      );
      setDrafts(live.current);
    },
    [],
  );
  const flush = useCallback(async () => {
    if (active.current) return active.current;
    setSaving(true);
    active.current = (async () => {
      for (const [at, snapshot] of live.current.entries()) {
        if (!snapshot.dirty || snapshot.problem || snapshot.conflict) continue;
        try {
          const saved = await saveExam({
            attempt: attempt.id,
            question: at + 1,
            response: snapshot.value,
            marked: snapshot.flagged,
            expected: snapshot.revision,
          });
          if (saved?.status === "closed") {
            setFinished(true);
            router.refresh();
            break;
          }
          if (saved?.status === "conflict") {
            setRow(at, (d) => ({
              ...d,
              conflict: {
                value: saved.value,
                flagged: saved.flagged,
                revision: saved.revision,
              },
            }));
          } else if (saved?.status === "saved") {
            setRow(at, (d) => ({
              ...d,
              revision: saved.revision,
              dirty: d.nonce !== snapshot.nonce,
              problem: undefined,
            }));
          } else
            setRow(at, (d) => ({
              ...d,
              problem: "Nie udało się zapisać odpowiedzi.",
            }));
        } catch {
          setRow(at, (d) => ({
            ...d,
            problem:
              "Utracono połączenie. Twoja odpowiedź nadal jest w tym widoku.",
          }));
        }
      }
    })().finally(() => {
      active.current = null;
      setSaving(false);
    });
    return active.current;
  }, [attempt.id, router, setRow]);
  useEffect(() => {
    if (
      saving ||
      finished ||
      !drafts.some((d) => d.dirty && !d.problem && !d.conflict)
    )
      return;
    const id = window.setTimeout(() => void flush(), 450);
    return () => window.clearTimeout(id);
  }, [drafts, finished, flush, saving]);
  useEffect(() => {
    if (!drafts.some((d) => d.dirty)) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [drafts]);
  useEffect(() => {
    if (!attempt.expires) return;
    const available =
      Date.parse(attempt.expires) - Date.parse(attempt.serverNow);
    const start = performance.now();
    const id = window.setInterval(() => {
      const left = available - (performance.now() - start);
      setRemaining(left);
      if (left <= 0) {
        window.clearInterval(id);
        setFinished(true);
        router.refresh();
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [attempt.expires, attempt.serverNow, router]);
  if (!questions.length) return null;
  const question = questions[index];
  const draft = drafts[index];
  const count = drafts.filter((row) => hasAnswer(row.value)).length;
  const update = (patch: Partial<Pick<Draft, "value" | "flagged">>) =>
    setRow(index, (d) => ({
      ...d,
      ...patch,
      nonce: d.nonce + 1,
      dirty: true,
      problem: undefined,
    }));
  function navigate(next: number) {
    setIndex(next);
    if (live.current.some((d) => d.dirty && !d.problem && !d.conflict))
      void flush();
    requestAnimationFrame(() =>
      document
        .getElementById("current-question")
        ?.scrollIntoView({ block: "start" }),
    );
  }
  function closeDialog() {
    dialog.current?.close();
    closing.current?.focus();
  }
  async function submit() {
    setMessage("");
    setFinished(true);
    await flush();
    if (live.current.some((d) => d.dirty)) {
      setMessage(
        "Zapisz odpowiedzi, które wymagają uwagi, przed zakończeniem.",
      );
      setFinished(false);
      closeDialog();
      return;
    }
    try {
      if (await finishExam(attempt.id)) {
        router.refresh();
        return;
      }
    } catch {
      /* The current attempt stays available while its rules allow it. */
    }
    setMessage("Nie udało się zakończyć podejścia. Spróbuj ponownie.");
    setFinished(false);
    closeDialog();
  }
  return (
    <div className="exam-player">
      <header className="exam-player-heading">
        <div>
          <p className="exam-eyebrow">{attempt.rules.courseTitle}</p>
          <strong>{attempt.rules.title}</strong>
        </div>
        {remaining !== null && (
          <div
            className={`exam-clock ${remaining < 120000 ? "is-urgent" : ""}`}
          >
            <Clock3 size={19} />
            <div>
              <small>Pozostały czas</small>
              <span role="timer">{time(remaining)}</span>
            </div>
          </div>
        )}
      </header>
      <div className="exam-player-grid">
        <section
          className="exam-card exam-player-main"
          aria-labelledby="current-question"
        >
          <div className="exam-player-bar">
            <span>
              Pytanie {index + 1} z {questions.length}
            </span>
            <button
              type="button"
              className="exam-button secondary"
              aria-pressed={draft.flagged}
              disabled={finished}
              onClick={() => update({ flagged: !draft.flagged })}
            >
              <Flag size={16} /> <span>Do powtórki</span>
            </button>
          </div>
          <fieldset className="exam-question-fields" disabled={finished}>
            <Question
              key={question.position}
              question={question}
              value={draft.value}
              onChange={(value) =>
                update({
                  value:
                    Array.isArray(value) && value.length === 0 ? null : value,
                })
              }
            />
          </fieldset>
          <div className="exam-save-line" role="status">
            {draft.conflict
              ? "Odpowiedź zmieniła się na innym urządzeniu."
              : (draft.problem ??
                (draft.dirty ? (
                  saving ? (
                    "Zapisywanie…"
                  ) : (
                    "Oczekuje na zapis"
                  )
                ) : (
                  <>
                    <Check size={16} />{" "}
                    {hasAnswer(draft.value)
                      ? "Odpowiedź zapisana"
                      : "Brak zapisanej odpowiedzi"}
                  </>
                )))}
          </div>
          {draft.problem && (
            <button
              type="button"
              className="exam-button secondary"
              onClick={() =>
                setRow(index, (d) => ({ ...d, problem: undefined }))
              }
            >
              Ponów zapis
            </button>
          )}
          {draft.conflict && (
            <div className="exam-button-row">
              <button
                className="exam-button secondary"
                type="button"
                onClick={() =>
                  setRow(index, (d) => ({
                    ...d,
                    ...d.conflict,
                    conflict: undefined,
                    dirty: false,
                  }))
                }
              >
                Wczytaj zapisaną
              </button>
              <button
                className="exam-button secondary"
                type="button"
                onClick={() =>
                  setRow(index, (d) => ({
                    ...d,
                    revision: d.conflict!.revision,
                    conflict: undefined,
                    dirty: true,
                  }))
                }
              >
                Zapisz moją odpowiedź
              </button>
            </div>
          )}
          <div className="exam-player-actions">
            <button
              className="exam-button secondary"
              type="button"
              disabled={index === 0 || finished}
              onClick={() => navigate(index - 1)}
            >
              <ArrowLeft size={17} /> Wstecz
            </button>
            <button
              className="exam-button"
              type="button"
              disabled={index >= questions.length - 1 || finished}
              onClick={() => navigate(index + 1)}
            >
              Dalej <ArrowRight size={17} />
            </button>
          </div>
        </section>
        <aside
          className="exam-card exam-navigator"
          aria-label="Nawigacja po pytaniach"
        >
          <h2>
            <ListOrdered size={20} /> Pytania
          </h2>
          <div className="exam-meter">
            <progress
              value={count}
              max={questions.length}
              aria-label="Udzielone odpowiedzi"
            />
            <strong>
              {count} / {questions.length}
            </strong>
          </div>
          <nav className="exam-numbers" aria-label="Numery pytań">
            {questions.map((q, at) => (
              <button
                type="button"
                key={q.position}
                className={`${hasAnswer(drafts[at].value) ? "answered" : ""} ${drafts[at].flagged ? "flagged" : ""}`}
                aria-current={at === index ? "step" : undefined}
                aria-label={`Pytanie ${at + 1}${drafts[at].flagged ? ", do powtórki" : ""}${hasAnswer(drafts[at].value) ? ", odpowiedź" : ""}`}
                onClick={() => navigate(at)}
                disabled={finished}
              >
                {at + 1}
                {drafts[at].flagged && <i aria-hidden="true" />}
              </button>
            ))}
          </nav>
          <p>Przed wysłaniem możesz wrócić do dowolnego pytania.</p>
          <button
            ref={closing}
            type="button"
            className="exam-button secondary"
            disabled={finished}
            onClick={() => dialog.current?.showModal()}
          >
            Zakończ podejście
          </button>
          {message && (
            <p className="exam-feedback error" role="alert">
              {message}
            </p>
          )}
        </aside>
      </div>
      <dialog
        ref={dialog}
        className="exam-card exam-dialog"
        aria-label="Potwierdzenie zakończenia"
        onCancel={(event) => {
          event.preventDefault();
          if (!finished) closeDialog();
        }}
      >
        <div className="exam-eyebrow">Przesłanie odpowiedzi</div>
        <h2>Zakończyć podejście?</h2>
        <p>
          {count === questions.length
            ? "Odpowiedziałeś na wszystkie pytania."
            : "Bez odpowiedzi: " +
              (questions.length - count) +
              " z " +
              questions.length +
              " pytań."}{" "}
          Po potwierdzeniu odpowiedzi zostaną ocenione.
        </p>
        <div className="exam-button-row">
          <button
            type="button"
            className="exam-button secondary"
            disabled={finished}
            onClick={closeDialog}
          >
            Wróć do pytań
          </button>
          <button
            type="button"
            className="exam-button"
            disabled={finished}
            onClick={() => void submit()}
          >
            {finished ? "Zakończenie…" : "Potwierdź zakończenie"}
          </button>
        </div>
      </dialog>
    </div>
  );
}
