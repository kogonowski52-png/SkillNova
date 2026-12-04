import { BookOpen, Clock3, Flag } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { LessonBlocks } from "@/components/lms/blocks";
import { LessonTools } from "@/components/lms/lesson-tools";
import { Outline } from "@/components/lms/outline";
import { LessonCompletion, Workspace } from "@/components/lms/workspace";
import { lmsSlug } from "@/domain/learning";
import { requireAccount } from "@/lib/auth/session";
import {
  getCourseExams,
  getCertificates,
  examHref,
} from "@/lib/assessment/server";
import Link from "next/link";
import { listProjectPackages } from "@/lib/projects/server";
import { getLesson, getOutline, learningHref } from "@/lib/lms/server";

export default async function LessonPage({
  params,
}: {
  params: Promise<{ course: string; lesson: string }>;
}) {
  const { course, lesson } = await params;
  if (!lmsSlug.safeParse(course).success || !lmsSlug.safeParse(lesson).success)
    notFound();
  const account = await requireAccount(learningHref(course, lesson));
  const outline = await getOutline(course);
  if (!outline) notFound();
  if (!outline.allowed) redirect(learningHref(course));
  const lessons = outline.modules.flatMap((module) =>
    module.lessons
      .filter((item) => item.available)
      .map((item) => ({
        ...item,
        module: module.number,
        moduleTitle: module.title,
      })),
  );
  const index = lessons.findIndex((item) => item.slug === lesson);
  if (index < 0) notFound();
  const current = lessons[index];
  const key = {
    target: outline.id,
    edition: outline.version,
    section: current.module,
    item: current.number,
  };
  const [entry, program, projects] = await Promise.all([
    getLesson(key),
    getCourseExams(course),
    listProjectPackages(key),
  ]);
  const certificates = program?.assessments.some(
    (exam) => exam.passed && exam.certificate,
  )
    ? await getCertificates()
    : [];
  const earned = certificates.find(
    (document) =>
      !document.revoked &&
      document.courseId === outline.id &&
      document.version === outline.version,
  );
  if (!entry) notFound();
  const neighbor = (i: number) =>
    lessons[i]
      ? { href: learningHref(course, lessons[i].slug), title: lessons[i].title }
      : null;
  const headings = entry.content.blocks.flatMap((block, i) =>
    block.type === "heading" ? [{ id: `sekcja-${i}`, title: block.text }] : [],
  );
  return (
    <Workspace
      title={outline.title}
      name={account.profile.first_name}
      done={outline.completed}
      total={outline.total}
      sidebar={
        <Outline
          course={outline}
          current={lesson}
          exams={program?.assessments}
        />
      }
      tools={
        <LessonTools
          key={`${outline.version}/${lesson}`}
          lesson={key}
          files={entry.materials}
          note={entry.note}
          revision={entry.revision}
          marked={entry.bookmark}
          headings={headings}
        />
      }
    >
      <article className="lms-article">
        <header className="lms-lesson-head">
          <div className="lms-lesson-context">
            <BookOpen size={17} /> Moduł {current.module} <span>·</span>{" "}
            {current.moduleTitle}
          </div>
          <h1>{current.title}</h1>
          <div className="lms-lesson-meta">
            <span>
              Lekcja {index + 1} z {lessons.length}
            </span>
            <span>
              <Clock3 size={15} /> {current.minutes} min
            </span>
            {!current.required && <span>Materiał dodatkowy</span>}
          </div>
        </header>
        {!!entry.content.goals.length && (
          <section className="lms-goals" aria-labelledby="cele-lekcji">
            <Flag size={20} />
            <div>
              <h2 id="cele-lekcji">Po tej lekcji</h2>
              <ul>
                {entry.content.goals.map((goal) => (
                  <li key={goal}>{goal}</li>
                ))}
              </ul>
            </div>
          </section>
        )}
        <LessonBlocks
          blocks={entry.content.blocks}
          materials={entry.materials}
        />
        {projects.map((project) => (
          <a
            className="lms-assessment"
            href={`/projekty/${project.id}`}
            download
            key={project.id}
          >
            Pobierz projekt · {project.file_name}
          </a>
        ))}
        {program?.assessments
          .filter(
            (exam) =>
              exam.module === current.module && exam.lesson === current.number,
          )
          .map((exam) => (
            <Link
              className="lms-assessment"
              key={exam.slug}
              href={examHref(course, exam.slug)}
            >
              {exam.title} · {exam.passed ? "zaliczony" : "przejdź do quizu"}
            </Link>
          ))}
        {earned && (
          <Link
            className="lms-assessment"
            href={`/panel/certyfikaty/${earned.id}`}
          >
            Certyfikat tego kursu jest gotowy
          </Link>
        )}
        <LessonCompletion
          key={`${outline.version}/${lesson}`}
          lesson={key}
          complete={current.completed}
          previous={neighbor(index - 1)}
          next={neighbor(index + 1)}
        />
      </article>
    </Workspace>
  );
}
