import Link from "next/link";
import {
  Award,
  BookOpen,
  ClipboardCheck,
  Bookmark,
  Heart,
  NotebookPen,
  ShoppingBag,
} from "lucide-react";
import { AccountShell } from "@/components/account/shell";
import { LearningCard, ResumeLearning } from "@/components/lms/library";
import { Button } from "@/components/ui/button";
import { requireAccount } from "@/lib/auth/session";
import { getLearningLibrary } from "@/lib/lms/server";
import {
  certificateHref,
  examHref,
  getAssessmentOverview,
  getCertificates,
} from "@/lib/assessment/server";
import { meta } from "@/lib/seo";

export const metadata = meta(
  "Panel kursanta",
  "Twoje konto Kursavio.",
  "/panel",
  { index: false },
);
export default async function Panel() {
  const { profile } = await requireAccount();
  const [{ courses, unavailable }, exams, certificates] = await Promise.all([
    getLearningLibrary(),
    getAssessmentOverview(),
    getCertificates(),
  ]);
  const latest = certificates.find((item) => !item.revoked);
  const nextExam = exams.find(
    ({ final }) => !final.passed && final.lessonsReady && final.quizzesReady,
  );
  const enrolled = courses.filter((course) => course.enrolled);
  const recent = [...enrolled]
    .filter((course) => course.activity)
    .sort((a, b) => (b.activity ?? "").localeCompare(a.activity ?? ""));
  const active =
    recent.find(
      (course) => course.allowed && course.completed < course.total,
    ) ?? recent.find((course) => course.allowed);
  const available = courses.filter((course) => !course.enrolled);
  const recommendations = [...available]
    .sort(
      (a, b) =>
        Number(b.category === active?.category) -
        Number(a.category === active?.category),
    )
    .slice(0, 2);
  return (
    <AccountShell
      current="/panel"
      title={
        profile.first_name ? `Witaj, ${profile.first_name}` : "Twój pulpit"
      }
      name={profile.first_name}
      intro={
        active
          ? "Wróć do ostatniej lekcji lub przejdź do kolejnego zadania."
          : "Zacznij od dostępnej lekcji albo zaplanuj, czego chcesz się nauczyć."
      }
    >
      {unavailable && (
        <p className="auth-message" role="status">
          Postępy są chwilowo niedostępne.
        </p>
      )}
      {active ? (
        <ResumeLearning course={active} />
      ) : (
        <article className="account-feature">
          <BookOpen size={24} />
          <span className="eyebrow">Dostępna bezpłatnie</span>
          <h2>Pierwsze polecenie dla AI</h2>
          <p>
            Jedna lekcja i ćwiczenie. Zobacz, jak przygotować polecenie z
            konkretnym celem i kontekstem.
          </p>
          <Button asChild>
            <Link href="/kursy/pierwsze-polecenie-dla-ai/lekcja">
              Otwórz lekcję
            </Link>
          </Button>
        </article>
      )}
      <div
        className="learning-stats"
        id="postepy"
        aria-label="Rzeczywiste postępy"
      >
        <div>
          <strong>{enrolled.length}</strong>
          <span>Moje kursy</span>
        </div>
        <div>
          <strong>{enrolled.reduce((sum, c) => sum + c.completed, 0)}</strong>
          <span>Ukończone lekcje</span>
        </div>
        <div>
          <strong>
            {
              enrolled.filter((c) => c.total > 0 && c.completed >= c.total)
                .length
            }
          </strong>
          <span>Ukończone kursy</span>
        </div>
      </div>
      {!!recent.length && (
        <section className="learning-section">
          <h2>Ostatnio otwierane kursy</h2>
          <div className="learning-card-grid">
            {recent.slice(0, 3).map((course) => (
              <LearningCard key={course.id} course={course} />
            ))}
          </div>
        </section>
      )}
      {!!recommendations.length && (
        <section className="learning-section">
          <h2>
            {active &&
            recommendations.some(
              (course) => course.category === active.category,
            )
              ? "Zobacz też w tej kategorii"
              : "Dostępne kursy bezpłatne"}
          </h2>
          <div className="learning-card-grid">
            {recommendations.map((course) => (
              <LearningCard key={course.id} course={course} />
            ))}
          </div>
        </section>
      )}
      <div className="account-summary-grid">
        <section className="account-card">
          <h2>
            <ClipboardCheck size={20} /> Sprawdź swoją wiedzę
          </h2>
          <p>
            {exams.filter(({ final }) => final.passed).length} zaliczonych
            egzaminów · {exams.filter(({ final }) => !final.passed).length} do
            ukończenia
          </p>
          <Link
            className="text-link"
            href={
              nextExam
                ? examHref(nextExam.course, nextExam.final.slug)
                : "/panel/egzaminy"
            }
          >
            {nextExam
              ? `Rozpocznij egzamin · ${nextExam.title}`
              : "Egzaminy i wyniki"}
          </Link>
        </section>
        <section className="account-card">
          <h2>
            <Heart size={20} /> Ulubione
          </h2>
          <p>Twoja lista kursów z katalogu.</p>
          <Link className="text-link" href="/ulubione">
            Otwórz ulubione
          </Link>
        </section>
        <section className="account-card">
          <h2>
            <NotebookPen size={20} /> Notatki i zakładki
          </h2>
          <p>Wróć do własnych zapisków i zapisanych lekcji.</p>
          <Link className="text-link" href="/panel/notatki">
            Notatki
          </Link>{" "}
          ·{" "}
          <Link className="text-link" href="/panel/zakladki">
            <Bookmark size={14} /> Zakładki
          </Link>
        </section>
        <section id="certyfikaty" className="account-card">
          <h2>
            <Award size={20} /> Certyfikaty
          </h2>
          <p>
            {latest
              ? `Ostatnie osiągnięcie · ${latest.title}`
              : "Po zaliczeniu egzaminu dokument pojawi się w sekcji certyfikatów."}
          </p>
          <Link
            className="text-link"
            href={latest ? certificateHref(latest.id) : "/panel/certyfikaty"}
          >
            {latest ? "Otwórz ostatni certyfikat" : "Moje certyfikaty"}
          </Link>
        </section>
        <section id="zamowienia" className="account-card">
          <h2>
            <ShoppingBag size={20} /> Zamówienia
          </h2>
          <p>Sprawdź status płatności, zakupione produkty i dokumenty.</p>
          <Link className="text-link" href="/panel/zamowienia">
            Moje zamówienia
          </Link>
        </section>
      </div>
    </AccountShell>
  );
}
