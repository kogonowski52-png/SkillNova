import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Breadcrumb } from "@/components/breadcrumb";
import { Button } from "@/components/ui/button";
import {
  catalogReader,
  getPublicSample,
  getEntitledLesson,
} from "@/lib/catalog";
import { getOutline, learningHref } from "@/lib/lms/server";
import { meta } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const course = await catalogReader.findBySlug(slug);
  if (course?.status !== "published" || course.access !== "public_sample") {
    return { title: "Lekcja", robots: { index: false, follow: false } };
  }
  return meta(
    "Bezpłatna lekcja próbna",
    course.summary,
    `/kursy/${slug}/lekcja`,
    { index: false },
  );
}

export default async function Lesson({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const course = await catalogReader.findBySlug(slug);
  if (course?.status !== "published") notFound();
  const sample = course.access === "public_sample";
  if (!sample && (await getOutline(slug))) redirect(learningHref(slug));
  const lesson = await (sample
    ? getPublicSample(slug)
    : getEntitledLesson(slug));
  if (!lesson) notFound();
  return (
    <article className="section container prose-page">
      <Breadcrumb
        items={[
          ["Kursy", "/kursy"],
          [course.title, `/kursy/${slug}`],
          [sample ? "Lekcja próbna" : "Lekcja", `/kursy/${slug}/lekcja`],
        ]}
        jsonLd={false}
      />
      <span className="eyebrow">
        {sample ? "Darmowa lekcja · 15 min" : course.title}
      </span>
      {lesson
        .split("\n\n")
        .map((paragraph) =>
          paragraph.startsWith("## ") ? (
            <h2 key={paragraph}>{paragraph.slice(3)}</h2>
          ) : paragraph.startsWith("# ") ? (
            <h1 key={paragraph}>{paragraph.slice(2)}</h1>
          ) : (
            <p key={paragraph}>{paragraph}</p>
          ),
        )}
      <Button asChild>
        <Link href="/kursy?kategoria=ai">Zobacz programy kursów AI</Link>
      </Button>
    </article>
  );
}
