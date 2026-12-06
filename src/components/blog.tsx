import Link from "next/link";
import { Breadcrumb } from "@/components/breadcrumb";
import { CourseCover } from "@/components/course-card";
import { Signup } from "@/components/marketing/public";
import { articleTopic, blogTopics, type BlogTopic } from "@/data/blog-topics";
import { normalize } from "@/domain/text";
import { getArticles, pageMeta } from "@/lib/website";

export type BlogQuery = Record<string, string | string[] | undefined>;
const pageSize = 9;

async function listing(query: BlogQuery, topic?: BlogTopic) {
  const articles = await getArticles();
  const search =
    typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const terms = normalize(search).split(/\s+/).filter(Boolean);
  const items = articles.filter((article) => {
    if (topic && articleTopic(article.category) !== topic) return false;
    const searchable = normalize(
      [
        article.title,
        article.description,
        article.category,
        ...(article.tags ?? []),
      ].join(" "),
    );
    return terms.every((term) => searchable.includes(term));
  });
  const requestedPage =
    typeof query.strona === "string" && /^[1-9]\d{0,5}$/.test(query.strona)
      ? Number(query.strona)
      : 1;
  const pages = Math.max(1, Math.ceil(items.length / pageSize));
  const page = Math.min(requestedPage, pages);
  return { articles, items, search, requestedPage, pages, page };
}

export async function blogMetadata(query: BlogQuery, topic?: BlogTopic) {
  const { search, page, requestedPage, items } = await listing(query, topic);
  const path = topic ? `/blog/kategorie/${topic.slug}` : "/blog";
  const title = topic?.label ?? "Blog edukacyjny";
  return pageMeta(
    page > 1 ? `${title} – strona ${page}` : title,
    topic?.description ??
      "Poradniki Kursavio o AI, Excelu i rozwijaniu umiejętności zawodowych.",
    path,
    {
      index: !search && requestedPage === page && items.length > 0,
      canonical: search
        ? false
        : page > 1
          ? `${path}?strona=${page}`
          : undefined,
    },
  );
}

export async function BlogListing({
  query,
  topic,
}: {
  query: BlogQuery;
  topic?: BlogTopic;
}) {
  const { articles, items, search, pages, page } = await listing(query, topic);
  const path = topic ? `/blog/kategorie/${topic.slug}` : "/blog";
  const href = (number: number) => {
    const params = new URLSearchParams();
    if (search) params.set("q", search);
    if (number > 1) params.set("strona", String(number));
    return params.size ? `${path}?${params}` : path;
  };
  return (
    <>
      <div className="page-banner">
        <div className="container">
          <Breadcrumb
            items={
              topic
                ? [
                    ["Blog", "/blog"],
                    [topic.label, path],
                  ]
                : [["Blog", "/blog"]]
            }
          />
          <span className="eyebrow">Czytelnia Kursavio</span>
          <h1>{topic?.label ?? "Blog edukacyjny"}</h1>
          <p>
            {topic?.description ??
              "Praktyczne sposoby na rozwijanie umiejętności zawodowych."}
          </p>
        </div>
      </div>
      <section className="section container blog-directory">
        <nav className="pill-row" aria-label="Kategorie bloga">
          <Link
            className="pill"
            aria-current={!topic ? "page" : undefined}
            href="/blog"
          >
            Wszystkie artykuły
          </Link>
          {blogTopics
            .filter((option) =>
              articles.some(
                ({ category }) => articleTopic(category) === option,
              ),
            )
            .map((option) => (
              <Link
                className="pill"
                key={option.slug}
                aria-current={option === topic ? "page" : undefined}
                href={`/blog/kategorie/${option.slug}`}
              >
                {option.label}
              </Link>
            ))}
        </nav>
        <form
          action={path}
          className="blog-search"
          role="search"
          aria-label="Przeszukaj blog"
        >
          <label htmlFor="blog-search">Szukaj w poradnikach</label>
          <div>
            <input
              id="blog-search"
              type="search"
              name="q"
              maxLength={100}
              defaultValue={search}
            />
            <button type="submit" className="text-link">
              Szukaj
            </button>
          </div>
        </form>
        {items.length ? (
          <div className="three-grid">
            {items
              .slice((page - 1) * pageSize, page * pageSize)
              .map((article) => (
                <article className="editorial-card" key={article.slug}>
                  <CourseCover source={article.imagePath} art={article.image} />
                  <div>
                    <span className="eyebrow">
                      {article.category} · {article.minutes} min
                    </span>
                    <h2>
                      <Link
                        className="course-link"
                        href={`/blog/${article.slug}`}
                      >
                        {article.title}
                      </Link>
                    </h2>
                    <p>{article.description}</p>
                  </div>
                </article>
              ))}
          </div>
        ) : (
          <p role="status">
            Brak poradników pasujących do wyszukiwania.{" "}
            <Link className="text-link" href={path}>
              Wyczyść wyszukiwanie
            </Link>
          </p>
        )}
        {pages > 1 && (
          <nav aria-label="Strony bloga" className="pagination">
            {page > 1 && (
              <Link className="pill" href={href(page - 1)}>
                Poprzednia
              </Link>
            )}
            <span>
              Strona {page} z {pages}
            </span>
            {page < pages && (
              <Link className="pill" href={href(page + 1)}>
                Następna
              </Link>
            )}
          </nav>
        )}
        <div className="marketing-narrow">
          <Signup />
        </div>
      </section>
    </>
  );
}
