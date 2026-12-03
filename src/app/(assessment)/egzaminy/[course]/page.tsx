import Link from "next/link";
import { ClipboardCheck, ChevronRight } from "lucide-react";
import { notFound } from "next/navigation";
import { ExamShell } from "@/components/assessment/shell";
import { requireAccount } from "@/lib/auth/session";
import { examHref, getCourseExams } from "@/lib/assessment/server";
export default async function CourseAssessments({
  params,
}: {
  params: Promise<{ course: string }>;
}) {
  const { course } = await params;
  await requireAccount(`/egzaminy/${course}`);
  const info = await getCourseExams(course);
  if (!info) notFound();
  return (
    <ExamShell title={info.title} back={`/nauka/${course}`}>
      <header className="exam-page-heading">
        <span className="exam-eyebrow">
          <ClipboardCheck size={18} /> Sprawdź wiedzę
        </span>
        <h1>{info.title}</h1>
        <p>Wybierz quiz albo egzamin przypisany do tej wersji kursu.</p>
      </header>
      <div className="exam-list">
        {info.assessments.map((exam) => (
          <Link
            className="exam-card exam-list-row"
            href={examHref(course, exam.slug)}
            key={exam.slug}
          >
            <div>
              <span className="exam-eyebrow">
                {exam.kind === "final"
                  ? "Egzamin końcowy"
                  : exam.requiredQuiz
                    ? "Wymagany quiz"
                    : "Quiz"}
              </span>
              <h2>{exam.title}</h2>
              <p>
                {exam.count} pyt. · próg {exam.passPercent}%
                {exam.best !== null ? ` · najlepszy wynik ${exam.best}%` : ""}
              </p>
            </div>
            <span className={`exam-pill ${exam.passed ? "positive" : ""}`}>
              {exam.passed
                ? "Zaliczone"
                : exam.resume
                  ? "W trakcie"
                  : "Do rozpoczęcia"}
            </span>
            <ChevronRight size={17} />
          </Link>
        ))}
        {!info.assessments.length && (
          <p className="exam-card exam-empty">
            Program tej wersji nie obejmuje ocenianych quizów.
          </p>
        )}
      </div>
    </ExamShell>
  );
}
