import { notFound } from "next/navigation";
import { cache } from "react";
import { blogMetadata, BlogListing, type BlogQuery } from "@/components/blog";
import { articleTopic, blogTopics } from "@/data/blog-topics";
import { getArticles } from "@/lib/website";

type Props = {
  params: Promise<{ topic: string }>;
  searchParams: Promise<BlogQuery>;
};

const getTopic = cache(async (slug: string) => {
  const topic = blogTopics.find((item) => item.slug === slug);
  if (
    !topic ||
    !(await getArticles()).some(
      ({ category }) => articleTopic(category) === topic,
    )
  )
    notFound();
  return topic;
});

export async function generateMetadata({ params, searchParams }: Props) {
  return blogMetadata(await searchParams, await getTopic((await params).topic));
}

export default async function TopicPage({ params, searchParams }: Props) {
  return (
    <BlogListing
      query={await searchParams}
      topic={await getTopic((await params).topic)}
    />
  );
}
