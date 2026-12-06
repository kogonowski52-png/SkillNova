import { MarketingBanner } from "@/components/marketing/banner";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BookOpen, SearchX, X } from "lucide-react";
import { Breadcrumb } from "@/components/breadcrumb";
import { CatalogFilter } from "@/components/catalog-filter";
import { CourseCard } from "@/components/course-card";
import { Button } from "@/components/ui/button";
import { getCatalog } from "@/lib/catalog";
import {
  catalogHref,
  filterCourses,
  filterOptions,
  pageSize,
  parseFilters,
  type FilterKey,
  type SearchParams,
} from "@/domain/filters";
import { siteUrl, structuredData } from "@/lib/seo";
import { pageMeta } from "@/lib/website";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { courses, categoryById, mode } = await getCatalog();
  const names = Object.fromEntries(
    Object.values(categoryById).map(({ id, name }) => [id, name]),
  );
  const { strona, ...filters } = parseFilters(await searchParams, names);
  const number = Number(strona ?? 1);
  const filtered = Object.keys(filters).length > 0;
  const page = Math.min(
    number,
    Math.max(1, Math.ceil(courses.length / pageSize)),
  );
  const title =
    page > 1 && !filtered
      ? `Katalog kursów online – strona ${page}`
      : "Katalog kursów online";
  return pageMeta(
    title,
    "Przeglądaj programy kursów Kursavio według kategorii, ceny i poziomu. Wybierz zajęcia dopasowane do Twojego celu.",
    "/kursy",
    {
      index: !filtered && number === page && mode !== "unavailable",
      canonical: filtered
        ? false
        : page > 1
          ? `/kursy?strona=${page}`
          : undefined,
    },
  );
}

export default async function Catalog({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { courses: publicCourses, categories, mode } = await getCatalog();
  const categoryNames = Object.fromEntries(
    categories.map(({ id, name }) => [id, name]),
  );
  const filters = parseFilters(await searchParams, categoryNames);
  const courses = filterCourses(publicCourses, filters, categoryNames);
  const pages = Math.ceil(courses.length / pageSize);
  const page = Math.min(Number(filters.strona ?? 1), Math.max(pages, 1));
  const records = courses.slice((page - 1) * pageSize, page * pageSize);
  const chips = Object.entries(filters).filter(
    ([key]) => !["sort", "strona"].includes(key),
  );

  return (
    <>
      {records.length > 0 &&
        !Object.keys(filters).some((key) => key !== "strona") && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: structuredData({
                "@context": "https://schema.org",
                "@type": "ItemList",
                itemListElement: records.map((course, index) => ({
                  "@type": "ListItem",
                  position: (page - 1) * pageSize + index + 1,
                  name: course.title,
                  url: new URL(`/kursy/${course.slug}`, siteUrl).href,
                })),
              }),
            }}
          />
        )}
      <div className="page-banner">
        <div className="container">
          <Breadcrumb items={[["Kursy", "/kursy"]]} />
          <span className="eyebrow">
            <BookOpen size={16} /> Katalog Kursavio
          </span>
          <h1>Kursy online</h1>
          <p>
            Znajdź swój kierunek rozwoju. Przejrzyj planowane szkolenia i
            zacznij od bezpłatnej lekcji próbnej.
          </p>
        </div>
      </div>
      <section
        className="section container catalog-layout"
        aria-label="Wyniki katalogu"
      >
        <aside>
          <CatalogFilter
            key={JSON.stringify(filters)}
            values={filters}
            categoryNames={categoryNames}
          />
        </aside>
        <div className="catalog-results">
          <div className="result-header">
            <h2>
              Wyniki <span>{courses.length}</span>
            </h2>
            {!!records.length && (
              <span>
                Pozycje {(page - 1) * pageSize + 1}–
                {Math.min(page * pageSize, courses.length)} z {courses.length}
              </span>
            )}
          </div>
          {!!chips.length && (
            <div
              className="pill-row active-filters"
              aria-label="Aktywne filtry"
            >
              {chips.map(([key, value]) => {
                const names =
                  key === "kategoria"
                    ? categoryNames
                    : (filterOptions[key as keyof typeof filterOptions] as
                        Record<string, string> | undefined);
                const label =
                  key === "darmowe"
                    ? "Bezpłatne"
                    : key === "certyfikat"
                      ? "Certyfikat"
                      : (names?.[value] ?? value);
                return (
                  <Link
                    key={key}
                    className="pill"
                    aria-label={`Usuń filtr: ${label}`}
                    href={catalogHref(filters, {
                      [key as FilterKey]: undefined,
                    })}
                  >
                    {label}
                    <X size={14} />
                  </Link>
                );
              })}
              <Link className="text-link" href="/kursy">
                Wyczyść filtry
              </Link>
            </div>
          )}
          {records.length ? (
            <div className="course-grid catalog-grid">
              {records.map((course) => (
                <CourseCard course={course} key={course.id} />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <SearchX size={36} />
              <h3>
                {mode === "unavailable"
                  ? "Katalog chwilowo niedostępny"
                  : "Brak kursów dla tych filtrów"}
              </h3>
              <p>Zmień zapytanie lub usuń wybrane ograniczenia.</p>
              <Button asChild>
                <Link href="/kursy">Wyczyść filtry</Link>
              </Button>
            </div>
          )}
          {pages > 1 && (
            <nav aria-label="Strony wyników" className="pagination">
              {page > 1 && (
                <Link
                  className="pill"
                  aria-label="Poprzednia strona"
                  href={catalogHref(filters, { strona: String(page - 1) })}
                >
                  <ArrowLeft size={17} />
                </Link>
              )}
              {Array.from({ length: pages }, (_, index) => index + 1)
                .filter(
                  (value) =>
                    value === 1 ||
                    value === pages ||
                    Math.abs(value - page) <= 1,
                )
                .map((value) => (
                  <Link
                    className="pill"
                    key={value}
                    href={catalogHref(filters, { strona: String(value) })}
                    aria-current={page === value ? "page" : undefined}
                    aria-label={`Strona ${value}`}
                  >
                    {value}
                  </Link>
                ))}
              {page < pages && (
                <Link
                  className="pill"
                  aria-label="Następna strona"
                  href={catalogHref(filters, { strona: String(page + 1) })}
                >
                  <ArrowRight size={17} />
                </Link>
              )}
            </nav>
          )}
        </div>
      </section>
      <MarketingBanner place="catalog" />
    </>
  );
}
