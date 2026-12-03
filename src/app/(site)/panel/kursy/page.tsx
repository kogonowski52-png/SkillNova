import Link from "next/link";
import { BookOpen } from "lucide-react";
import { AccountShell } from "@/components/account/shell";
import { CourseCard } from "@/components/course-card";
import { LearningCard, learningState } from "@/components/lms/library";
import { Button } from "@/components/ui/button";
import { requireAccount } from "@/lib/auth/session";
import { catalogReader } from "@/lib/catalog";
import { getLearningLibrary } from "@/lib/lms/server";
import { meta } from "@/lib/seo";
import { authDatabase } from "@/lib/supabase/server";

export const metadata = meta(
  "Moje kursy",
  "Dostępne materiały i Twoje zapisy.",
  "/panel/kursy",
  { index: false },
);
const filters = [
  ["wszystkie", "Wszystkie"],
  ["nierozpoczete", "Nierozpoczęte"],
  ["w-trakcie", "W trakcie"],
  ["ukonczone", "Ukończone materiały"],
  ["wygasle", "Wygasły dostęp"],
] as const;
export default async function MyCourses({
  searchParams,
}: {
  searchParams: Promise<{ stan?: string }>;
}) {
  const account = await requireAccount("/panel/kursy");
  const [library, result] = await Promise.all([
    getLearningLibrary(),
    (await authDatabase())
      ?.from("enrollments")
      .select("course_id")
      .eq("user_id", account.id),
  ]);
  const query = (await searchParams).stan;
  const filter = filters.find(([key]) => key === query)?.[0] ?? "wszystkie";
  const enrolled = library.courses.filter((course) => course.enrolled);
  const available = library.courses.filter((course) => !course.enrolled);
  const selected = enrolled.filter(
    (course) => filter === "wszystkie" || learningState(course) === filter,
  );
  const registeredIds = new Set(result?.data?.map((row) => row.course_id));
  for (const course of enrolled) registeredIds.delete(course.id);
  const legacy =
    filter === "wszystkie" && registeredIds.size
      ? (await catalogReader.list()).filter(
          (course) =>
            course.status === "published" && registeredIds.has(course.id),
        )
      : [];
  return (
    <AccountShell
      current="/panel/kursy"
      title="Moje kursy"
      name={account.profile.first_name}
      intro="Tutaj znajdziesz kursy przypisane do Twojego konta."
    >
      <nav className="learning-filters" aria-label="Stan kursu">
        {filters.map(([key, label]) => (
          <Link
            key={key}
            aria-current={key === filter ? "page" : undefined}
            href={
              key === "wszystkie" ? "/panel/kursy" : `/panel/kursy?stan=${key}`
            }
          >
            {label}
          </Link>
        ))}
      </nav>
      {library.unavailable || result?.error ? (
        <p className="auth-message" role="status">
          Lista kursów jest chwilowo niedostępna.
        </p>
      ) : selected.length ? (
        <div className="learning-card-grid">
          {selected.map((course) => (
            <LearningCard key={course.id} course={course} />
          ))}
        </div>
      ) : (
        !legacy.length && (
          <div className="account-empty">
            <BookOpen size={26} />
            <h2>
              {filter === "wszystkie"
                ? "Nie masz jeszcze kursów"
                : "Brak kursów w tym widoku"}
            </h2>
            <p>Możesz od razu skorzystać z ogólnodostępnej lekcji próbnej.</p>
            <Button asChild variant="outline">
              <Link href="/kursy">Przeglądaj katalog</Link>
            </Button>
          </div>
        )
      )}
      {!!legacy.length && (
        <div className="course-grid account-course-grid">
          {legacy.map((course) => (
            <CourseCard key={course.id} course={course} />
          ))}
        </div>
      )}
      {!!available.length && (
        <section className="learning-section">
          <h2>Bezpłatne kursy z zapisem</h2>
          <div className="learning-card-grid">
            {available.map((course) => (
              <LearningCard key={course.id} course={course} />
            ))}
          </div>
        </section>
      )}
      <article className="account-card learning-section" id="darmowa-lekcja">
        <h2>Darmowa lekcja</h2>
        <p>Przygotuj pierwsze skuteczne polecenie dla AI.</p>
        <Link
          className="text-link"
          href="/kursy/pierwsze-polecenie-dla-ai/lekcja"
        >
          Pierwsze polecenie dla AI
        </Link>
      </article>
    </AccountShell>
  );
}
