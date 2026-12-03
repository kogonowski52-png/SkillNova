import { notFound } from "next/navigation";
import Link from "next/link";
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
      <CourseCover source={article.imagePath} art={article.image} priority />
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
