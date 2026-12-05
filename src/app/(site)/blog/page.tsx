import { Signup } from "@/components/marketing/public";
import Link from "next/link";
import { Breadcrumb } from "@/components/breadcrumb";
import { CourseCover } from "@/components/course-card";
import { getArticles, pageMeta } from "@/lib/website";

export const generateMetadata = () =>
  pageMeta(
    "Blog edukacyjny",
    "Praktyczne poradniki Kursavio o AI, Excelu i nauce w pracy.",
    "/blog",
  );

export default async function BlogPage() {
  const articles = await getArticles();
  return (
    <>
      <div className="page-banner">
        <div className="container">
          <Breadcrumb items={[["Blog", "/blog"]]} />
          <span className="eyebrow">Czytelnia Kursavio</span>
          <h1>Blog edukacyjny</h1>
          <p>Praktyczne sposoby na rozwijanie umiejętności zawodowych.</p>
        </div>
      </div>
      <section className="section container three-grid">
        {articles.map((article) => (
          <article className="editorial-card" key={article.slug}>
            <CourseCover source={article.imagePath} art={article.image} />
            <div>
              <span className="eyebrow">
                {article.category} · {article.minutes} min
              </span>
              <h2>
                <Link className="course-link" href={`/blog/${article.slug}`}>
                  {article.title}
                </Link>
              </h2>
              <p>{article.description}</p>
            </div>
          </article>
        ))}
        <div className="marketing-narrow">
          <Signup />
        </div>
      </section>
    </>
  );
}
