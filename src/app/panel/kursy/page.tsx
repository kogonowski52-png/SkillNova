import Link from "next/link";
import { BookOpen } from "lucide-react";
import { AccountShell } from "@/components/account/shell";
import { CourseCard } from "@/components/course-card";
import { Button } from "@/components/ui/button";
import { requireAccount } from "@/lib/auth/session";
import { catalogReader } from "@/lib/catalog";
import { meta } from "@/lib/seo";
import { authDatabase } from "@/lib/supabase/server";

export const metadata = meta(
  "Moje kursy",
  "Dostępne materiały i Twoje zapisy.",
  "/panel/kursy",
  { index: false },
);
export default async function MyCourses() {
  const account = await requireAccount("/panel/kursy");
  const db = await authDatabase();
  const result = await db
    ?.from("enrollments")
    .select("course_id")
    .eq("user_id", account.id);
  const isEnrolled = new Set(result?.data?.map((row) => row.course_id));
  const courses = (await catalogReader.list()).filter(
    (course) => course.status === "published" && isEnrolled.has(course.id),
  );
  return (
    <AccountShell
      current="/panel/kursy"
      title="Moje kursy"
      name={account.profile.first_name}
      intro="Tutaj znajdziesz kursy przypisane do Twojego konta."
    >
      {result?.error ? (
        <p className="auth-message" role="status">
          Lista kursów jest chwilowo niedostępna.
        </p>
      ) : courses.length ? (
        <div className="course-grid account-course-grid">
          {courses.map((course) => (
            <CourseCard key={course.id} course={course} />
          ))}
        </div>
      ) : (
        <div className="account-empty">
          <BookOpen size={26} />
          <h2>Nie masz jeszcze kursów</h2>
          <p>Możesz od razu skorzystać z ogólnodostępnej lekcji próbnej.</p>
          <Button asChild variant="outline">
            <Link href="/kursy">Przeglądaj katalog</Link>
          </Button>
        </div>
      )}
      <article className="account-card" id="darmowa-lekcja">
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
