import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BookOpen, LockKeyhole } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { coursePicture } from "@/components/lms/outline";
import { lmsSlug } from "@/domain/learning";
import { requireAccount } from "@/lib/auth/session";
import { enrollLearning } from "@/lib/lms/actions";
import { getOutline, learningHref } from "@/lib/lms/server";

export default async function LearningEntry({
  params,
  searchParams,
}: {
  params: Promise<{ course: string }>;
  searchParams: Promise<{ zapis?: string }>;
}) {
  const { course } = await params;
  if (!lmsSlug.safeParse(course).success) notFound();
  await requireAccount(learningHref(course));
  const outline = await getOutline(course);
  if (!outline) notFound();
  const lesson = outline.last ?? outline.next;
  if (outline.allowed && lesson) redirect(learningHref(course, lesson));
  const free = outline.access === "account_free" && !outline.enrolled;
  return (
    <main className="lms-entry">
      <Link href="/panel/kursy" className="text-link">
        <ArrowLeft size={17} /> Moje kursy
      </Link>
      <section>
        <Image
          src={coursePicture(outline.cover)}
          alt=""
          width={528}
          height={296}
          priority
        />
        <div>
          <span className="lms-component-label">
            {free ? <BookOpen size={18} /> : <LockKeyhole size={18} />}{" "}
            {free ? "Bezpłatny kurs na koncie" : "Dostęp do nauki"}
          </span>
          <h1>{outline.title}</h1>
          {outline.summary && <p>{outline.summary}</p>}
          {free ? (
            <form action={enrollLearning}>
              <input type="hidden" name="course" value={course} />
              <button className="lms-button">
                Zapisz się bezpłatnie <ArrowRight size={17} />
              </button>
            </form>
          ) : (
            <p className="lms-callout">
              Dostęp do kursu jest obecnie niedostępny. Zapisany postęp
              znajdziesz w panelu kursanta.
            </p>
          )}
          {(await searchParams).zapis && (
            <p className="lms-feedback" role="status">
              Nie udało się zapisać na kurs. Sprawdź, czy zapis jest nadal
              dostępny.
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
