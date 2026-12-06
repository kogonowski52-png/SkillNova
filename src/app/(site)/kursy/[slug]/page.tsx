import { MarketingBanner } from "@/components/marketing/banner";
import { Signup } from "@/components/marketing/public";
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
  FileText,
  Play,
} from "lucide-react";
import { AddProduct } from "@/components/commerce/cart";
import { sellableProduct } from "@/lib/commerce/server";
import { gross } from "@/lib/commerce/model";
import { Breadcrumb } from "@/components/breadcrumb";
import { CourseCard, CourseCover, coverSource } from "@/components/course-card";
import { Accordion, SectionIntro } from "@/components/sections";
import { Button } from "@/components/ui/button";
import { catalogReader, getCatalog } from "@/lib/catalog";
import { categoryStyle } from "@/components/category-visual";
import { duration, formats, levels, priceLabel } from "@/domain/course";
import { courseIndexable, siteUrl, structuredData } from "@/lib/seo";
import { pageMeta, redirectOldPath } from "@/lib/website";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const course = await catalogReader.findBySlug(slug);
  if (!course) {
    await redirectOldPath("/kursy/" + slug);
    notFound();
  }
  return pageMeta(course.seo.title, course.seo.description, `/kursy/${slug}`, {
    index: courseIndexable(course),
    image: coverSource(course.cover.art, course.cover.asset),
  });
}

export default async function CoursePage({ params }: Props) {
  const { slug } = await params;
  const course = await catalogReader.findBySlug(slug);
  if (!course) {
    await redirectOldPath("/kursy/" + slug);
    notFound();
  }
  const { courses: publicCourses, categoryById, bundles } = await getCatalog();
  const live = course.status === "published";
  const published = live && course.access === "public_sample";
  const freeCourse = live && course.access === "account_free";
  const category = categoryById[course.category];
  const product =
    live && course.access === "paid" ? await sellableProduct(slug) : null;
  const related = publicCourses
    .filter((item) => item.category === course.category && item.slug !== slug)
    .slice(0, 4);
  const relatedBundles = bundles.filter((bundle) =>
    bundle.courses.includes(Number(course.id.slice(3))),
  );
  const courseFaq =
    live && !published
      ? [
          [
            "Jak otworzyć kurs?",
            freeCourse
              ? "Zaloguj się i zapisz na kurs w panelu nauki."
              : product
                ? "W symulacji zamówienia dostęp pojawi się po potwierdzeniu płatności testowej."
                : "Zaloguj się na konto z aktywnym dostępem. Sprzedaż kursów pozostaje wyłączona.",
          ],
          [
            "Jak uzyskam certyfikat?",
            course.certificate
              ? "Ukończ wymagane lekcje, zalicz egzamin i potwierdź dane do dokumentu."
              : "Program nie obejmuje certyfikatu.",
          ],
        ]
      : published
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
      {courseIndexable(course) && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: structuredData({
              "@context": "https://schema.org",
              "@type": "Course",
              name: course.title,
              description: course.summary,
              inLanguage: "pl",
              url: new URL(`/kursy/${slug}`, siteUrl).href,
              image: new URL(
                coverSource(course.cover.art, course.cover.asset),
                siteUrl,
              ).href,
              provider: {
                "@type": "Organization",
                name: "Kursavio",
                url: siteUrl.origin,
              },
            }),
          }}
        />
      )}
      <section className="course-stage" style={categoryStyle(category)}>
        <div className="container">
          <Breadcrumb
            items={[
              ["Kursy", "/kursy"],
              [category.short, `/kategorie/${category.id}`],
              [course.title, `/kursy/${slug}`],
            ]}
            jsonLd={published}
          />
          <div className="course-stage-grid">
            <div className="course-stage-copy">
              <Link
                className="course-stage-category"
                href={`/kategorie/${category.id}`}
              >
                {category.short}
              </Link>
              <h1>{course.title}</h1>
              <p>{course.summary}</p>
              <div className="detail-meta">
                <span>
                  <Layers3 size={17} />
                  {levels[course.level]}
                </span>
                <span>
                  <BookOpen size={17} />
                  {course.lessonCount}{" "}
                  {published
                    ? "lekcja"
                    : live
                      ? "lekcji"
                      : "planowanych lekcji"}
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
              <a className="text-link course-stage-program" href="#program">
                Przejrzyj program <ArrowRight size={17} />
              </a>
            </div>
            <aside
              className="course-stage-aside"
              aria-label="Cena i dostęp do kursu"
            >
              <div className="purchase-panel">
                <div className="course-stage-cover">
                  <CourseCover {...course.cover} priority />
                  <span className={`course-status ${live ? "is-live" : ""}`}>
                    {published
                      ? "Dostępna lekcja"
                      : live
                        ? "Kurs opublikowany"
                        : "W przygotowaniu"}
                  </span>
                </div>
                <div className="course-purchase-info">
                  <div className="course-purchase-price">
                    <div>
                      <span className="eyebrow">
                        {published
                          ? "Dostęp bez konta"
                          : freeCourse
                            ? "Dostęp po zalogowaniu"
                            : live
                              ? "Cena kursu"
                              : "Planowana cena kursu"}
                      </span>
                      <strong className="purchase-price">
                        {published || freeCourse
                          ? "Bezpłatnie"
                          : product
                            ? gross(product.amount)
                            : priceLabel(course.price)}
                      </strong>
                    </div>
                    {published ? (
                      <Button asChild>
                        <Link href={`/kursy/${slug}/lekcja`}>
                          <Play size={16} /> Otwórz lekcję
                        </Link>
                      </Button>
                    ) : product ? (
                      <AddProduct product={product} />
                    ) : live ? (
                      <Button asChild>
                        <Link href={`/nauka/${slug}`}>
                          <BookOpen size={16} /> Otwórz panel nauki
                        </Link>
                      </Button>
                    ) : (
                      <Button disabled>
                        <LockKeyhole size={16} /> Zakup niedostępny
                      </Button>
                    )}
                  </div>
                  <h2>
                    {published
                      ? "W lekcji znajdziesz"
                      : live
                        ? "W programie kursu"
                        : "Co przewiduje cena?"}
                  </h2>
                  <ul className="purchase-facts">
                    {course.formats.map((format) => (
                      <li key={format}>
                        <FileText size={14} />
                        {formats[format]}
                      </li>
                    ))}
                    {course.certificate && (
                      <li>
                        <Award size={14} />
                        Certyfikat po zaliczeniu
                      </li>
                    )}
                  </ul>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>
      <nav className="course-jump" aria-label="Na stronie kursu">
        <div className="container">
          <a href="#cele">Czego się nauczysz</a>
          <a href="#program">Program</a>
          <a href="#materialy">Materiały i zaliczenie</a>
        </div>
      </nav>
      <section className="section container course-detail-content">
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
          <section className="notice goal-box" id="cele">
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
          <section id="program">
            <h2>
              {published
                ? "Program lekcji"
                : live
                  ? "Program kursu"
                  : "Planowany program"}
            </h2>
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
          <section id="materialy">
            <h2>
              {live
                ? "Materiały i zaliczenie"
                : "Planowane materiały i zaliczenie"}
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
                ? live
                  ? "Ukończ wymagane lekcje i zalicz egzamin, aby otrzymać certyfikat Kursavio."
                  : "Aby otrzymać certyfikat Kursavio, po uruchomieniu programu ukończ lekcje i zalicz końcowe sprawdzenie wiedzy."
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
      {course.status === "coming_soon" && (
        <div className="container marketing-narrow">
          <Signup course={course.id} />
        </div>
      )}
      <MarketingBanner place="course" />
    </>
  );
}
