import Image from "next/image";
import Link from "next/link";
import {
  Award,
  Check,
  ClipboardList,
  Clock3,
  ListChecks,
  LockKeyhole,
} from "lucide-react";
import { notFound } from "next/navigation";
import { StartExamButton } from "@/components/assessment/forms";
import { ExamShell } from "@/components/assessment/shell";
import { coursePicture } from "@/components/lms/outline";
import { requireAccount } from "@/lib/auth/session";
import { attemptHref, getCourseExams } from "@/lib/assessment/server";

export default async function ExamStart({
  params,
}: {
  params: Promise<{ course: string; exam: string }>;
}) {
  const { course, exam } = await params;
  await requireAccount(`/egzaminy/${course}/${exam}`);
  const program = await getCourseExams(course);
  const assessment = program?.assessments.find((entry) => entry.slug === exam);
  if (!program || !assessment) notFound();
  const waiting = assessment.retryPending;
  const ready = assessment.lessonsReady && assessment.quizzesReady;
  const exhausted =
    assessment.maxAttempts !== null &&
    assessment.attempts >= assessment.maxAttempts;
  const label =
    assessment.kind === "final"
      ? "Egzamin końcowy"
      : assessment.kind === "knowledge"
        ? "Test wiedzy"
        : "Quiz oceniany";
  return (
    <ExamShell title={program.title} back={`/nauka/${course}`}>
      <div className="exam-start-grid">
        <section className="exam-card exam-intro">
          <span className="exam-eyebrow">
            <ClipboardList size={19} /> {label} · wersja {assessment.edition}
          </span>
          <h1>{assessment.title}</h1>
          <p className="exam-intro-course">{program.title}</p>
          <p>{assessment.summary}</p>
          <dl className="exam-metrics">
            <div>
              <dt>Pytania</dt>
              <dd>{assessment.count}</dd>
            </div>
            <div>
              <dt>Próg zaliczenia</dt>
              <dd>{assessment.passPercent}%</dd>
            </div>
            <div>
              <dt>
                <Clock3 size={15} /> Limit czasu
              </dt>
              <dd>
                {assessment.minutes === null
                  ? "Bez limitu"
                  : `${assessment.minutes} min`}
              </dd>
            </div>
          </dl>
          <h2>Zasady podejścia</h2>
          <ul className="exam-rule-list">
            <li>
              Odpowiedzi zapisują się podczas pracy. Możesz wznowić podejście w
              wyznaczonym czasie.
            </li>
            <li>
              {assessment.maxAttempts === null
                ? "Liczba podejść jest nielimitowana."
                : `Limit to ${assessment.maxAttempts} podejść w tej wersji.`}
              {assessment.cooldown > 0 &&
                ` Przerwa przed kolejnym podejściem wynosi ${assessment.cooldown} min.`}
            </li>
            <li>
              {assessment.review
                ? "Po zakończeniu zobaczysz odpowiedzi z wyjaśnieniami."
                : "Po zakończeniu zobaczysz ocenę i podział punktów według modułów."}
            </li>
          </ul>
          <div className="exam-start-action">
            {assessment.resume ? (
              <Link
                className="exam-button"
                href={attemptHref(assessment.resume)}
              >
                Wznów podejście
              </Link>
            ) : (
              <StartExamButton
                course={course}
                exam={exam}
                disabled={!ready || waiting || exhausted}
              />
            )}
            {!assessment.resume && waiting && (
              <p>
                Przerwa do{" "}
                {new Intl.DateTimeFormat("pl-PL", {
                  timeStyle: "short",
                  timeZone: "Europe/Warsaw",
                }).format(new Date(assessment.retryAfter!))}
                .
              </p>
            )}
            {!assessment.resume && exhausted && (
              <p>Limit podejść w tej wersji został wykorzystany.</p>
            )}
          </div>
        </section>
        <aside className="exam-card exam-start-aside">
          <Image
            alt=""
            src={coursePicture(program.cover)}
            width={528}
            height={296}
            priority
          />
          <div>
            <h2>
              <ListChecks size={20} /> Gotowość do podejścia
            </h2>
            {assessment.requiresLessons && (
              <p className="exam-requirement">
                {assessment.lessonsReady ? (
                  <Check size={17} />
                ) : (
                  <LockKeyhole size={17} />
                )}{" "}
                Wymagane lekcje ·{" "}
                {assessment.lessonsReady ? "ukończone" : "do ukończenia"}
              </p>
            )}
            {assessment.kind === "final" && (
              <p className="exam-requirement">
                {assessment.quizzesReady ? (
                  <Check size={17} />
                ) : (
                  <LockKeyhole size={17} />
                )}{" "}
                Wymagane quizy ·{" "}
                {assessment.quizzesReady ? "zaliczone" : "do zaliczenia"}
              </p>
            )}
            {assessment.certificate && (
              <div className="exam-context">
                <strong>
                  <Award size={18} /> Certyfikat Kursavio
                </strong>
                <p>
                  Po zaliczeniu i spełnieniu wymagań potwierdzisz imię i
                  nazwisko na dokumencie.
                </p>
              </div>
            )}
            {!ready && (
              <Link className="exam-link" href={`/egzaminy/${course}`}>
                Przejdź do quizów i zakresu
              </Link>
            )}
            {assessment.best !== null && (
              <p>
                Najlepszy wynik w tej wersji <strong>{assessment.best}%</strong>
              </p>
            )}
          </div>
        </aside>
      </div>
    </ExamShell>
  );
}
