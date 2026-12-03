import type { ExamCard } from "@/domain/assessment";
import { examHref } from "@/lib/assessment/server";
import Image from "next/image";
import Link from "next/link";
import {
  AudioLines,
  BookOpen,
  Check,
  ClipboardList,
  ClipboardCheck,
  Film,
  LockKeyhole,
} from "lucide-react";
import { progressPercent } from "@/domain/learning";
import { learningHref, type LearningOutline } from "@/lib/lms/server";

const symbols = {
  reading: BookOpen,
  practice: ClipboardList,
  audio: AudioLines,
  video: Film,
};
const formatLabel = {
  reading: "Lekcja do czytania",
  practice: "Lekcja z ćwiczeniem",
  audio: "Lekcja audio",
  video: "Lekcja wideo",
};
export function coursePicture(cover: string | null) {
  return cover && /^\/images\/courses\/[a-z\d-]+\.webp$/.test(cover)
    ? cover
    : "/images/courses/chatgpt-od-podstaw.webp";
}

export function Outline({
  course,
  current,
  exams = [],
}: {
  course: LearningOutline;
  current: string;
  exams?: ExamCard[];
}) {
  return (
    <>
      <div className="lms-outline-head">
        <Image
          src={coursePicture(course.cover)}
          width={528}
          height={296}
          sizes="260px"
          alt=""
        />
        <h2>{course.title}</h2>
        <div className="lms-outline-progress">
          <progress
            value={course.completed}
            max={Math.max(course.total, 1)}
            aria-label="Wymagane lekcje ukończone"
          />
          <div>
            <span>
              {course.completed} z {course.total} ukończonych
            </span>
            <strong>{progressPercent(course.completed, course.total)}%</strong>
          </div>
        </div>
      </div>
      <nav aria-label="Program lekcji" className="lms-outline">
        {course.modules.map((module, index) => {
          const active = module.lessons.some((item) => item.slug === current);
          const required = module.lessons.filter(
            (item) => item.available && item.required,
          );
          const done = required.filter((item) => item.completed).length;
          return (
            <details
              key={module.number}
              open={
                active ||
                (index === 0 &&
                  !course.modules.some((entry) =>
                    entry.lessons.some((item) => item.slug === current),
                  ))
              }
              className="lms-module"
            >
              <summary>
                <span className="lms-module-number" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span>
                  {module.title}
                  <small>
                    {done}/{required.length} ukończonych
                  </small>
                </span>
              </summary>
              <ol>
                {module.lessons.map((lesson) => {
                  const Icon = !lesson.available
                    ? LockKeyhole
                    : lesson.completed
                      ? Check
                      : symbols[lesson.format];
                  const label = (
                    <>
                      <Icon size={16} aria-hidden="true" />
                      <span>
                        {lesson.title}
                        <small>
                          {!lesson.available
                            ? "Niedostępna"
                            : `${lesson.minutes} min · ${lesson.completed ? "Ukończona" : formatLabel[lesson.format]}`}
                        </small>
                      </span>
                    </>
                  );
                  return (
                    <li key={lesson.slug}>
                      {lesson.available ? (
                        <Link
                          href={learningHref(course.slug, lesson.slug)}
                          prefetch={false}
                          aria-current={
                            lesson.slug === current ? "page" : undefined
                          }
                        >
                          {label}
                        </Link>
                      ) : (
                        <span className="lms-locked">{label}</span>
                      )}
                    </li>
                  );
                })}
              </ol>
              {exams
                .filter((exam) => exam.module === module.number)
                .map((exam) => (
                  <Link
                    className="lms-assessment"
                    key={exam.slug}
                    href={examHref(course.slug, exam.slug)}
                  >
                    <ClipboardCheck size={16} />
                    <span>
                      {exam.title}
                      <small>
                        {exam.passed
                          ? `Zaliczone · ${exam.best ?? 0}%`
                          : exam.resume
                            ? "W trakcie"
                            : exam.requiredQuiz
                              ? "Wymagany do egzaminu"
                              : "Do rozpoczęcia"}
                      </small>
                    </span>
                  </Link>
                ))}
            </details>
          );
        })}
        {exams
          .filter((exam) => exam.module === null)
          .map((exam) => (
            <Link
              className="lms-assessment"
              key={exam.slug}
              href={examHref(course.slug, exam.slug)}
            >
              <ClipboardCheck size={16} />
              <span>
                {exam.title}
                <small>
                  {exam.passed
                    ? `Zaliczone · ${exam.best ?? 0}%`
                    : exam.lessonsReady && exam.quizzesReady
                      ? "Możesz rozpocząć"
                      : "Sprawdź wymagania"}
                </small>
              </span>
            </Link>
          ))}
      </nav>
    </>
  );
}
