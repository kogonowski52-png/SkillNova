import Link from "next/link";
import { categoryGuides } from "@/data/category-guides";
import { blogTopics, articleTopic } from "@/data/blog-topics";
import { getArticles } from "@/lib/website";
import { notFound } from "next/navigation";
import { Breadcrumb } from "@/components/breadcrumb";
import { CategoryIcon, categoryStyle } from "@/components/category-visual";
import { CourseCard } from "@/components/course-card";
import { Accordion, SectionIntro } from "@/components/sections";
import { getCatalog } from "@/lib/catalog";
import Image from "next/image";
import { pageMeta, redirectOldPath } from "@/lib/website";

type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const { categoryById, courses } = await getCatalog();
  const category = categoryById[id];
  if (!category) {
    await redirectOldPath("/kategorie/" + id);
    notFound();
  }
  return pageMeta(
    category.seo?.title || category.name,
    category.seo?.description ||
      categoryGuides[id]?.intro ||
      category.description,
    `/kategorie/${id}`,
    {
      index: courses.some((course) => course.category === id),
      image: category.image ?? undefined,
    },
  );
}

export default async function CategoryPage({ params }: Props) {
  const { id } = await params;
  const catalog = await getCatalog();
  const category = catalog.categoryById[id];
  if (!category) {
    await redirectOldPath("/kategorie/" + id);
    notFound();
  }
  const courses = catalog.courses.filter((item) => item.category === id);
  const guide = Object.hasOwn(categoryGuides, id)
    ? categoryGuides[id]
    : undefined;
  const topic = blogTopics.find((item) => item.category === id);
  const articles = topic
    ? (await getArticles())
        .filter((item) => articleTopic(item.category) === topic)
        .slice(0, 3)
    : [];
  const starting = courses
    .filter((course) => course.level === "podstawowy")
    .slice(0, 3);
  const bundles = catalog.bundles.filter((offer) => offer.category === id);
  const paths = catalog.paths.filter((offer) => offer.category === id);
  return (
    <>
      <div className="page-banner">
        <div className="container">
          <Breadcrumb
            items={[
              ["Kursy", "/kursy"],
              [category.name, `/kategorie/${id}`],
            ]}
          />
          <span className="eyebrow" style={categoryStyle(category)}>
            <CategoryIcon category={category} /> Kategoria
          </span>
          <h1>{category.name}</h1>
          <p>{guide?.intro ?? category.description}</p>
          {category.image && (
            <Image src={category.image} alt="" width={300} height={180} />
          )}
        </div>
      </div>
      {guide && courses.length > 0 && (
        <section className="section container">
          <SectionIntro title="Jak zacząć i co ćwiczyć dalej" />
          <div className="three-grid">
            <div className="editorial-card">
              <div>
                <h3>Podstawy</h3>
                <ul>
                  {starting.map((course) => (
                    <li key={course.slug}>
                      <Link
                        href={`/kursy/${course.slug}`}
                        className="text-link"
                      >
                        {course.title}
                      </Link>
                    </li>
                  ))}
                </ul>
                {!starting.length && (
                  <Link href={`/kursy?kategoria=${id}`}>
                    Przejrzyj poziomy dostępne w katalogu
                  </Link>
                )}
              </div>
            </div>
            <div className="editorial-card">
              <div>
                <h3>Dalsza nauka</h3>
                <p>{guide.next}</p>
                <ul>
                  {bundles.map((offer) => (
                    <li key={offer.slug}>
                      <Link
                        className="text-link"
                        href={`/pakiety/${offer.slug}`}
                      >
                        {offer.title}
                      </Link>
                    </li>
                  ))}
                  {paths.map((offer) => (
                    <li key={offer.slug}>
                      <Link
                        className="text-link"
                        href={`/sciezki/${offer.slug}`}
                      >
                        {offer.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="editorial-card">
              <div>
                <h3>Najważniejsze kompetencje</h3>
                <ul>
                  {category.subjects.map((subject) => (
                    <li key={subject}>{subject}</li>
                  ))}
                </ul>
                {articles.map((article) => (
                  <p key={article.slug}>
                    <Link className="text-link" href={`/blog/${article.slug}`}>
                      {article.title}
                    </Link>
                  </p>
                ))}
              </div>
            </div>
          </div>
          <Accordion items={[[guide.question, guide.answer]]} />
        </section>
      )}
      <section className="section container">
        <SectionIntro
          title="Kursy w tej kategorii"
          action={["Filtruj kursy", `/kursy?kategoria=${id}`]}
        />
        <div className="course-grid">
          {courses.map((course) => (
            <CourseCard key={course.id} course={course} />
          ))}
        </div>
      </section>
    </>
  );
}
