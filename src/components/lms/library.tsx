import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BookOpen, Clock3, LockKeyhole } from "lucide-react";
import { progressPercent } from "@/domain/learning";
import { learningHref, type LearningCourse } from "@/lib/lms/server";
import { coursePicture } from "./outline";

export const activityDate = (time: string) =>
  new Intl.DateTimeFormat("pl-PL", {
    dateStyle: "medium",
    timeZone: "Europe/Warsaw",
  }).format(new Date(time));
export function learningState(course: LearningCourse) {
  if (!course.allowed) return "wygasle";
  if (course.total > 0 && course.completed >= course.total) return "ukonczone";
  return course.started ? "w-trakcie" : "nierozpoczete";
}

export function LearningCard({ course }: { course: LearningCourse }) {
  const started = Boolean(course.started);
  const state = learningState(course);
  const percent = progressPercent(course.completed, course.total);
  const action = !course.enrolled
    ? "Zobacz kurs"
    : state === "ukonczone"
      ? "Wróć do materiałów"
      : started
        ? "Kontynuuj naukę"
        : "Rozpocznij naukę";
  return (
    <article className="learning-card">
      <Image
        src={coursePicture(course.cover)}
        width={528}
        height={296}
        sizes="(max-width: 700px) 100vw, 350px"
        alt=""
      />
      <div>
        <span className="learning-status">
          {!course.enrolled
            ? "Bezpłatny kurs na koncie"
            : state === "wygasle"
              ? "Dostęp wygasł lub został cofnięty"
              : state === "ukonczone"
                ? "Materiały ukończone"
                : started
                  ? "W trakcie"
                  : "Nierozpoczęty"}
        </span>
        <h3>{course.title}</h3>
        {!course.enrolled && course.summary ? (
          <p>{course.summary}</p>
        ) : (
          <div className="learning-card-progress">
            <progress
              value={course.completed}
              max={Math.max(course.total, 1)}
              aria-label={`Postęp: ${course.title}`}
            />
            <small>
              {course.completed} z {course.total} wymaganych lekcji{" "}
              <strong>{percent}%</strong>
            </small>
          </div>
        )}
        {course.activity && (
          <p className="learning-activity">
            <Clock3 size={14} /> Ostatnia aktywność{" "}
            {activityDate(course.activity)}
          </p>
        )}
        {course.enrolled && !course.allowed ? (
          <p className="learning-lock">
            <LockKeyhole size={15} /> Postęp jest zapisany na koncie.
          </p>
        ) : (
          <Link
            className="text-link"
            prefetch={false}
            href={learningHref(
              course.slug,
              course.allowed ? (course.last ?? course.next) : undefined,
            )}
          >
            {action} <ArrowRight size={16} />
          </Link>
        )}
      </div>
    </article>
  );
}

export function ResumeLearning({ course }: { course: LearningCourse }) {
  return (
    <article className="learning-resume">
      <div>
        <span className="eyebrow">
          <BookOpen size={18} /> Kontynuuj naukę
        </span>
        <h2>{course.title}</h2>
        <p>
          {course.completed} z {course.total} wymaganych lekcji ukończonych
        </p>
        <progress
          value={course.completed}
          max={Math.max(course.total, 1)}
          aria-label="Postęp ostatniego kursu"
        />
        <div>
          <Link
            className="learning-resume-button"
            href={learningHref(course.slug, course.last ?? course.next)}
            prefetch={false}
          >
            Wróć do ostatniej lekcji <ArrowRight size={17} />
          </Link>
          {course.next && course.next !== course.last && (
            <Link
              className="learning-resume-next"
              href={learningHref(course.slug, course.next)}
              prefetch={false}
            >
              Następna wymagana lekcja
            </Link>
          )}
        </div>
      </div>
      <Image
        src={coursePicture(course.cover)}
        width={528}
        height={296}
        sizes="320px"
        alt=""
      />
    </article>
  );
}
