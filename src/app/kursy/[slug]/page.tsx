import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  Award,
  BookOpen,
  Check,
  Clock3,
  Layers3,
  LockKeyhole,
} from "lucide-react";
import { Breadcrumb } from "@/components/breadcrumb";
import { CourseCard, CourseCover, coverSource } from "@/components/course-card";
import { Accordion, SectionIntro } from "@/components/sections";
import { Button } from "@/components/ui/button";
import { findCourse, publicCourses } from "@/data/catalog";
import { categoryById } from "@/data/categories";
import { bundles } from "@/data/offers";
import { duration, formats, levels, priceLabel } from "@/domain/course";
import { meta } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };
export function generateStaticParams() {
  return publicCourses.map(({ slug }) => ({ slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const course = findCourse(slug);
  if (!course) notFound();
  return meta(course.seo.title, course.seo.description, `/kursy/${slug}`, {
    index: course.status === "published",
    image: coverSource(course.cover.art),
  });
}

export default async function CoursePage({ params }: Props) {
  const { slug } = await params;
  const course = findCourse(slug);
  if (!course) notFound();
  const published = course.status === "published";
  const category = categoryById[course.category];
  const related = publicCourses
    .filter((item) => item.category === course.category && item.slug !== slug)
    .slice(0, 4);
  const relatedBundles = bundles.filter((bundle) =>
    bundle.courses.includes(Number(course.id.slice(3))),
  );
  const courseFaq = published
    ? [
        [
          "Czy potrzebuję konta?",
          "Darmowa lekcja i ćwiczenie są dostępne bez logowania.",
        ],
        [
          "Czy otrzymam certyfikat?",
          "Ta lekcja próbna nie kończy się certyfikatem.",
        ],
      ]
    : [
        [
          "Kiedy kurs będzie dostępny?",
          "Program i cena są planowane. Materiały zostaną udostępnione po opracowaniu i przeglądzie.",
        ],
        [
          "Czy mogę kupić kurs?",
          "Kurs jest w przygotowaniu. Wpłaty i rezerwacje będą możliwe po uruchomieniu sprzedaży.",
        ],
        [
          "Czy kurs obejmuje certyfikat?",
          course.certificate
            ? "Certyfikat ukończenia akademii jest przewidziany w programie."
            : "Obecny plan kursu nie obejmuje certyfikatu.",
        ],
      ];
  return (
    <>
      <div className="page-banner detail-banner">
        <div className="container">
          <Breadcrumb
            items={[
              ["Kursy", "/kursy"],
              [category.short, `/kategorie/${category.id}`],
              [course.title, `/kursy/${slug}`],
            ]}
            jsonLd={published}
          />
          <span className="eyebrow">
            {published ? "Darmowa lekcja próbna" : "Kurs w przygotowaniu"}
          </span>
          <h1>{course.title}</h1>
          <p>{course.summary}</p>
          <div className="detail-meta">
            <span>
              <Layers3 size={17} />
              {levels[course.level]}
            </span>
            <span>
              <BookOpen size={17} />
              {course.lessonCount} {published ? "lekcja" : "planowanych lekcji"}
            </span>
            <span>
              <Clock3 size={17} />
              {duration(course.minutes)}
            </span>
            {course.certificate && (
              <span>
                <Award size={17} />
                Certyfikat w planie
              </span>
            )}
          </div>
        </div>
      </div>
      <section className="section container detail-layout">
        <div className="detail-main">
          <section>
            <h2>O {published ? "lekcji" : "kursie"}</h2>
            <p>{course.description}</p>
            {course.expertReview && (
              <p className="notice">
                Publikacja wymaga weryfikacji eksperckiej.
              </p>
            )}
          </section>
          <section className="notice goal-box">
            <h2>Czego się nauczysz?</h2>
            <ul>
              {course.goals.map((goal) => (
                <li key={goal}>
                  <Check size={18} />
                  {goal}
                </li>
              ))}
            </ul>
          </section>
          <div className="two-grid">
            <section>
              <h2>Dla kogo?</h2>
              <p>{course.audience.join(". ")}.</p>
            </section>
            <section>
              <h2>Wymagania wstępne</h2>
              <p>
                {course.prerequisites.join(" ") ||
                  "Możesz zacząć bez wcześniejszego doświadczenia."}
              </p>
            </section>
          </div>
          <section>
            <h2>{published ? "Program lekcji" : "Planowany program"}</h2>
            <p>
              {course.moduleCount}{" "}
              {course.moduleCount === 1 ? "moduł" : "modułów"} ·{" "}
              {duration(course.minutes)}
            </p>
            <Accordion
              items={course.modules.map((module, index) => [
                `${index + 1}. ${module.title}`,
                <ol key={module.title}>
                  {module.lessons.map((lesson) => (
                    <li key={lesson}>{lesson}</li>
                  ))}
                </ol>,
              ])}
            />
          </section>
          <section>
            <h2>
              {published ? "Materiały" : "Planowane materiały i zaliczenie"}
            </h2>
            <ul className="pill-row tag-list">
              {course.formats.map((format) => (
                <li className="pill" key={format}>
                  {formats[format]}
                </li>
              ))}
            </ul>
            <p>
              {course.certificate
                ? "Program przewiduje końcowe sprawdzenie wiedzy i certyfikat ukończenia wydawany przez SkillNova."
                : published
                  ? "Lekcja zawiera przykład i zadanie do samodzielnego wykonania."
                  : "Plan przewiduje sprawdzenie wiedzy na praktycznym scenariuszu."}
            </p>
          </section>
          {!!relatedBundles.length && (
            <section>
              <h2>Powiązane pakiety</h2>
              <ul className="related-links">
                {relatedBundles.map((bundle) => (
                  <li key={bundle.slug}>
                    <Link
                      className="text-link"
                      href={`/pakiety/${bundle.slug}`}
                    >
                      {bundle.title}
                      <ArrowRight size={16} />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section>
            <h2>Pytania i odpowiedzi</h2>
            <Accordion
              items={courseFaq.map(([question, answer]) => [question, answer])}
            />
          </section>
        </div>
        <aside>
          <div className="purchase-panel">
            <CourseCover {...course.cover} priority />
            <div>
              <span className="eyebrow">
                {published ? "Dostęp bez konta" : "Cena planowana"}
              </span>
              <strong className="purchase-price">
                {course.price ? priceLabel(course.price) : "Bezpłatnie"}
              </strong>
              {published ? (
                <Button asChild>
                  <Link href={`/kursy/${slug}/lekcja`}>
                    Otwórz lekcję <ArrowRight size={16} />
                  </Link>
                </Button>
              ) : (
                <>
                  <Button disabled>
                    <LockKeyhole size={16} /> Zakup niedostępny
                  </Button>
                  <p>Program jest w przygotowaniu.</p>
                </>
              )}
              <ul className="purchase-facts">
                <li>
                  <Check size={15} />
                  {category.name}
                </li>
                <li>
                  <Check size={15} />
                  {course.subject}
                </li>
                <li>
                  <Check size={15} />
                  {published ? "Dostęp od razu" : "Zapowiedź programu"}
                </li>
              </ul>
            </div>
          </div>
        </aside>
      </section>
      <section className="section section-tinted">
        <div className="container">
          <SectionIntro
            title="Podobne kursy"
            action={["Wszystkie z kategorii", `/kategorie/${category.id}`]}
          />
          <div className="course-grid">
            {related.map((item) => (
              <CourseCard key={item.id} course={item} />
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
