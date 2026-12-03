import { notFound } from "next/navigation";
import { z } from "zod";
import { pageMeta, publicContent } from "@/lib/website";
const schema = z.object({ title: z.string(), body: z.string() });
const getDocument = async (slug: string) => {
  const [entry] = await publicContent("policy", slug);
  return schema.safeParse(entry?.data);
};
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await getDocument(slug);
  if (!result.success) notFound();
  return pageMeta(
    result.data.title,
    "Informacje dla użytkowników Kursavio.",
    "/informacje/" + slug,
  );
}
export default async function DocumentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const result = await getDocument((await params).slug);
  if (!result.success) notFound();
  return (
    <article className="section container prose-page">
      <h1>{result.data.title}</h1>
      {result.data.body.split(/\r?\n\s*\r?\n/).map((text, index) => (
        <p key={index}>{text}</p>
      ))}
    </article>
  );
}
