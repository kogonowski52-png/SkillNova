import { notFound } from "next/navigation";
import Link from "next/link";
import { Breadcrumb } from "@/components/breadcrumb";
import { CourseCover, coverSource } from "@/components/course-card";
import { articles } from "@/data/editorial";
import { meta, siteUrl, structuredData } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };
export function generateStaticParams() {
  return articles.map(({ slug }) => ({ slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const article = articles.find((item) => item.slug === slug);
  if (!article) notFound();
  return meta(article.title, article.description, `/blog/${slug}`, {
    image: coverSource(article.image),
    type: "article",
  });
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params;
  const article = articles.find((item) => item.slug === slug);
  if (!article) notFound();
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
            description: article.description,
            image: new URL(coverSource(article.image), siteUrl).href,
            author: {
              "@type": "Organization",
              name: "SkillNova",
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
      <CourseCover art={article.image} priority />
      {article.sections.map(([title, text]) => (
        <section key={title}>
          <h2>{title}</h2>
          <p>{text}</p>
        </section>
      ))}
      <Link className="text-link" href="/blog">
        Wróć do bloga
      </Link>
    </article>
  );
}
