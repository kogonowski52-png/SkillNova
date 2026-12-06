import { notFound } from "next/navigation";
import Link from "next/link";
import { ShareArticle } from "@/components/share-article";
import { articleTopic } from "@/data/blog-topics";
import { getCatalog } from "@/lib/catalog";
import { Breadcrumb } from "@/components/breadcrumb";
import { CourseCover, coverSource } from "@/components/course-card";
import { siteUrl, structuredData } from "@/lib/seo";
import { getArticles, pageMeta, redirectOldPath } from "@/lib/website";

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const article = (await getArticles()).find((item) => item.slug === slug);
  if (!article) {
    await redirectOldPath("/blog/" + slug);
    notFound();
  }
  return pageMeta(
    article.seoTitle ?? article.title,
    article.seoDescription ?? article.description,
    `/blog/${slug}`,
    {
      image: article.imagePath ?? coverSource(article.image),
      type: "article",
      modifiedTime: article.updated,
    },
  );
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params;
  const article = (await getArticles()).find((item) => item.slug === slug);
  if (!article) {
    await redirectOldPath("/blog/" + slug);
    notFound();
  }
  const topic = articleTopic(article.category);
  const url = new URL(`/blog/${slug}`, siteUrl).href;
  const updated =
    article.updated &&
    new Intl.DateTimeFormat("pl-PL", {
      dateStyle: "long",
      timeZone: "Europe/Warsaw",
    }).format(new Date(article.updated));
  const { courses } = await getCatalog();
  const relatedCourses = (
    article.relatedCourses?.length
      ? article.relatedCourses.flatMap(
          (slug) => courses.find((course) => course.slug === slug) ?? [],
        )
      : courses.filter((course) => course.category === topic?.category)
  ).slice(0, 3);
  const relatedArticles = (await getArticles())
    .filter(
      (item) =>
        item.slug !== slug && topic && articleTopic(item.category) === topic,
    )
    .slice(0, 3);
  return (
    <article className="section container prose-page">
      <Breadcrumb
        items={[
          ["Blog", "/blog"],
          [article.title, `/blog/${slug}`],
        ]}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: structuredData({
            "@context": "https://schema.org",
            "@type": "Article",
            headline: article.title,
            inLanguage: "pl",
            mainEntityOfPage: url,
            dateModified: article.updated,
            description: article.description,
            image: new URL(
              article.imagePath ?? coverSource(article.image),
              siteUrl,
            ).href,
            author: {
              "@type": "Organization",
              name: "Kursavio",
              url: siteUrl.origin,
            },
          }),
        }}
      />
      <span className="eyebrow">
        {article.category} · {article.minutes} min
      </span>
      <h1>{article.title}</h1>
      <p>{article.description}</p>
      <p>
        Wydawca: Kursavio
        {updated && article.updated && (
          <>
            {" "}
            · Zaktualizowano <time dateTime={article.updated}>{updated}</time>
          </>
        )}
      </p>
      <ShareArticle url={url} title={article.title} />
      <CourseCover source={article.imagePath} art={article.image} priority />
      <nav className="blog-toc" aria-labelledby="spis-tresci">
        <h2 id="spis-tresci">Spis treści</h2>
        <ol>
          {article.sections.map(([title], index) => (
            <li key={index}>
              <a href={`#sekcja-${index + 1}`}>{title}</a>
            </li>
          ))}
        </ol>
      </nav>
      {article.sections.map(([title, text], index) => (
        <section key={index} id={`sekcja-${index + 1}`}>
          <h2>{title}</h2>
          <p>{text}</p>
        </section>
      ))}
      {!!article.sources?.length && (
        <section>
          <h2>Źródła</h2>
          <ul>
            {article.sources.map(([label, link]) => (
              <li key={link}>
                <a href={link} rel="noreferrer">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!!relatedArticles.length && (
        <section>
          <h2>Powiązane poradniki</h2>
          <ul>
            {relatedArticles.map((item) => (
              <li key={item.slug}>
                <Link href={`/blog/${item.slug}`}>{item.title}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!!relatedCourses.length && (
        <section>
          <h2>Powiązane kursy</h2>
          <ul>
            {relatedCourses.map((course) => (
              <li key={course.slug}>
                <Link href={`/kursy/${course.slug}`}>{course.title}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Link
        className="text-link"
        href={topic ? `/blog/kategorie/${topic.slug}` : "/blog"}
      >
        Wróć do bloga
      </Link>
    </article>
  );
}
