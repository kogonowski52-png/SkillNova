import Link from "next/link";
import { Breadcrumb } from "@/components/breadcrumb";
import { CourseCover } from "@/components/course-card";
import { articles } from "@/data/editorial";
import { meta } from "@/lib/seo";

export const metadata = meta(
  "Blog edukacyjny",
  "Praktyczne poradniki SkillNova o AI, Excelu i nauce w pracy.",
  "/blog",
);

export default function BlogPage() {
  return (
    <>
      <div className="page-banner">
        <div className="container">
          <Breadcrumb items={[["Blog", "/blog"]]} />
          <span className="eyebrow">Czytelnia SkillNova</span>
          <h1>Blog edukacyjny</h1>
          <p>Praktyczne sposoby na rozwijanie umiejętności zawodowych.</p>
        </div>
      </div>
      <section className="section container three-grid">
        {articles.map((article) => (
          <article className="editorial-card" key={article.slug}>
            <CourseCover art={article.image} />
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
      </section>
    </>
  );
}
