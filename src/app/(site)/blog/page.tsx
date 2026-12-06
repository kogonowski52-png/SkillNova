import { blogMetadata, BlogListing, type BlogQuery } from "@/components/blog";

type Props = { searchParams: Promise<BlogQuery> };

export async function generateMetadata({ searchParams }: Props) {
  return blogMetadata(await searchParams);
}

export default async function BlogPage({ searchParams }: Props) {
  return <BlogListing query={await searchParams} />;
}
