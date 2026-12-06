import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Award, BarChart, BookOpen, Clock3 } from "lucide-react";
import { getCatalog } from "@/lib/catalog";
import {
  availability,
  duration,
  levels,
  priceLabel,
  type Course,
} from "@/domain/course";
import { FavoriteButton } from "./favorites";
import { categoryStyle } from "./category-visual";

export function coverSource(art: number, asset?: string) {
  if (asset) return `/images/courses/${asset}.webp`;
  return `/images/cover-${String(art).padStart(2, "0")}.webp`;
}

export function CourseCover({
  art,
  variant = 0,
  asset,
  priority = false,
  source,
}: {
  art: number;
  variant?: number;
  asset?: string;
  priority?: boolean;
  source?: string;
}) {
  return (
    <div
      className={
        asset ? "course-cover" : `course-cover cover-variation-${variant}`
      }
    >
      <Image
        src={source ?? coverSource(art, asset)}
        alt=""
        fill
        sizes="(max-width: 550px) 90vw, (max-width: 900px) 45vw, 360px"
        preload={priority}
      />
    </div>
  );
}

export async function CourseCard({ course }: { course: Course }) {
  const category = (await getCatalog()).categoryById[course.category];
  if (!category) return null;
  const published = course.status === "published";
  const sample = published && course.access === "public_sample";
  return (
    <article className="course-card" style={categoryStyle(category)}>
      <div className="course-art">
        <CourseCover {...course.cover} />
        <span className={`course-status ${published ? "is-live" : ""}`}>
          {sample
            ? "Lekcja próbna"
            : published
              ? "Opublikowano"
              : availability.coming_soon}
        </span>
      </div>
      <FavoriteButton slug={course.slug} title={course.title} />
      <div className="course-body">
        <span className="course-category">{category.short}</span>
        <h3>
          <Link
            href={`/kursy/${course.slug}`}
            className="course-link"
            data-analytics-selection="item"
          >
            {course.title}
          </Link>
        </h3>
        <p>{course.summary}</p>
        <div className="course-facts">
          <span>
            <BarChart size={14} />
            {levels[course.level]}
          </span>
          <span>
            <Clock3 size={14} />
            {duration(course.minutes)}
          </span>
          <span>
            <BookOpen size={14} />
            {course.lessonCount}{" "}
            {course.lessonCount === 1 ? "lekcja" : "lekcji"}
          </span>
          {course.certificate && (
            <span>
              <Award size={14} />
              {published ? "Certyfikat" : "Certyfikat w planie"}
            </span>
          )}
        </div>
        <div className="course-card-bottom">
          <span>
            <small>{published ? "Dostęp" : "Cena planowana"}</small>
            <strong>
              {published && course.price === 0
                ? "Bezpłatnie"
                : priceLabel(course.price)}
            </strong>
          </span>
          <span className="card-discover">
            {published ? "Otwórz" : "Program"}{" "}
            <ArrowRight aria-hidden="true" size={17} />
          </span>
        </div>
      </div>
    </article>
  );
}
