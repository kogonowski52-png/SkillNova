import Link from "next/link";
import {
  ArrowRight,
  Award,
  ChartNoAxesColumn,
  CheckCircle2,
  Clock3,
  Compass,
} from "lucide-react";
import { percent, type Attempt } from "@/domain/assessment";
import { certificateHref, examHref } from "@/lib/assessment/server";
import { ClaimCertificateForm } from "./forms";

export function ExamResult({
  attempt,
  certificate,
  name,
}: {
  attempt: Attempt;
  certificate: { eligible: boolean; existing: string | null } | null;
  name: { first: string; last: string };
}) {
  const success = attempt.state === "passed";
  const expired = attempt.state === "expired";
  const obtained = percent(attempt.points ?? 0, attempt.maximum);
  const elapsed = attempt.finished
    ? Math.max(
        0,
        Math.floor(
          (Date.parse(attempt.finished) - Date.parse(attempt.started)) / 1000,
        ),
      )
    : 0;
  return (
    <div className="exam-result">
      <section
        className={`exam-result-hero ${success ? "is-pass" : "is-fail"}`}
      >
        <div>
          <span className="exam-eyebrow">
            {success ? (
              <CheckCircle2 size={19} />
            ) : expired ? (
              <Clock3 size={19} />
            ) : (
              <Compass size={19} />
            )}{" "}
            {attempt.rules.courseTitle}
          </span>
          <h1>
            {success
              ? "Podejście zaliczone"
              : expired
                ? "Czas podejścia minął"
                : "Jeszcze jeden krok do zaliczenia"}
          </h1>
          <p>
            {success
              ? "Sprawdź rozkład punktów lub wróć do nauki."
              : expired
                ? "Zapisane odpowiedzi zostały ocenione. Sprawdź warunki kolejnego podejścia."
                : "Zobacz, które moduły warto powtórzyć przed kolejnym podejściem."}
          </p>
          <span className="exam-pill">
            {attempt.rules.title} · podejście {attempt.number} · wersja{" "}
            {attempt.rules.edition}
          </span>
        </div>
        <div className="exam-score" aria-label="Wynik procentowy">
          <strong>{obtained}%</strong>
          <span>
            {attempt.points ?? 0} z {attempt.maximum} pkt
          </span>
        </div>
      </section>
      <dl className="exam-metrics result-metrics">
        <div>
          <dt>Próg zaliczenia</dt>
          <dd>{attempt.rules.passPercent}%</dd>
        </div>
        <div>
          <dt>Poprawne</dt>
          <dd>{attempt.correct ?? 0}</dd>
        </div>
        <div>
          <dt>Błędne</dt>
          <dd>{(attempt.answered ?? 0) - (attempt.correct ?? 0)}</dd>
        </div>
        <div>
          <dt>Bez odpowiedzi</dt>
          <dd>{attempt.total - (attempt.answered ?? 0)}</dd>
        </div>
        <div>
          <dt>Czas pracy</dt>
          <dd>
            {Math.floor(elapsed / 60)} min {elapsed % 60} s
          </dd>
        </div>
      </dl>
      <section className="exam-card exam-analysis" aria-label="Analiza wyniku">
        <h2>
          <ChartNoAxesColumn size={23} /> Wyniki według modułów
        </h2>
        <p>
          Wróć do materiałów z modułów, w których pozostały punkty do zdobycia.
        </p>
        {attempt.modules?.map((row) => (
          <article key={row.module}>
            <div>
              <strong>{row.title}</strong>
              <span>
                {row.earned} / {row.maximum} pkt
              </span>
            </div>
            <progress
              value={row.earned}
              max={row.maximum}
              aria-label={`Punkty · ${row.title}`}
            />
            {row.lesson && row.earned < row.maximum && (
              <Link
                className="exam-link"
                href={`/nauka/${attempt.rules.course}/${row.lesson}`}
              >
                Powtórz materiał <ArrowRight size={15} />
              </Link>
            )}
          </article>
        ))}
      </section>
      {attempt.review && (
        <section className="exam-card exam-review">
          <h2>Odpowiedzi i wyjaśnienia</h2>
          {attempt.review.map((question) => {
            const labels = (
              item: typeof question.correct | typeof question.answer,
            ) =>
              item === null
                ? "Brak odpowiedzi"
                : (Array.isArray(item) ? item : [item])
                    .map(
                      (id) =>
                        question.choices.find((option) => option.id === id)
                          ?.text ?? id,
                    )
                    .join(", ");
            return (
              <details key={question.position}>
                <summary>
                  <span
                    className={`exam-pill ${question.ok ? "positive" : "negative"}`}
                  >
                    {question.ok ? "Poprawna" : "Do powtórzenia"}
                  </span>{" "}
                  {question.prompt}
                </summary>
                <p>Twoja odpowiedź · {labels(question.answer)}</p>
                <p>Poprawna odpowiedź · {labels(question.correct)}</p>
                <p>{question.explanation}</p>
              </details>
            );
          })}
        </section>
      )}
      {success && attempt.rules.certificate && (
        <section className="exam-card exam-claim">
          <h2>
            <Award size={22} /> Certyfikat ukończenia kursu
          </h2>
          {certificate?.existing ? (
            <Link
              className="exam-button"
              href={certificateHref(certificate.existing)}
            >
              Otwórz certyfikat
            </Link>
          ) : certificate?.eligible ? (
            <>
              <p>Potwierdź dane, które zostaną zapisane na dokumencie.</p>
              <ClaimCertificateForm
                attempt={attempt.id}
                first={name.first}
                last={name.last}
              />
            </>
          ) : (
            <p>
              Wydanie dokumentu będzie możliwe po spełnieniu wymagań kursu i
              zatwierdzeniu danych wystawcy.
            </p>
          )}
        </section>
      )}
      <div className="exam-button-row">
        <Link className="exam-button secondary" href="/panel/egzaminy">
          Historia podejść
        </Link>
        <Link
          className="exam-button"
          href={examHref(attempt.rules.course, attempt.rules.slug)}
        >
          {success ? "Wróć do zasad" : "Zobacz warunki ponownego podejścia"}
        </Link>
      </div>
    </div>
  );
}
