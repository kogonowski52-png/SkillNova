import { notFound } from "next/navigation";
import { redirectOldPath } from "@/lib/website";
export async function generateMetadata() {
  return { robots: { index: false, follow: false } };
}
export default async function MovedPage({
  params,
}: {
  params: Promise<{ path: string[] }>;
}) {
  const { path } = await params;
  if (path.length <= 5) await redirectOldPath("/" + path.join("/"));
  notFound();
}
