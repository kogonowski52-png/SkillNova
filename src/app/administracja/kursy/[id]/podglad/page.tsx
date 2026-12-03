import { notFound } from "next/navigation";
import { PageTitle, Card, Empty, ReadProblem } from "@/components/admin/ui";
import { need, obj, param, readAdmin, str, type Query } from "@/lib/admin/data";
import { LessonBlocks } from "@/components/lms/blocks";
import { lessonContent } from "@/domain/learning";

export default async function LessonPreview({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Query>;
}) {
  await need("academy");
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const version = param(query, "wersja"),
    modulePosition = param(query, "modul"),
    lesson = param(query, "lekcja");
  if (
    !/^\d+\.\d+\.\d+$/.test(version) ||
    !/^\d{1,4}$/.test(modulePosition) ||
    !/^\d{1,4}$/.test(lesson)
  )
    notFound();
  const response = await readAdmin("admin_catalog", "preview", {
    id,
    version,
    module: modulePosition,
    lesson,
  });
  if (response.failed) return <ReadProblem />;
  if (!response.data) notFound();
  const data = obj(response.data),
    parsed = lessonContent.safeParse(data.content);
  return (
    <>
      <PageTitle
        title={str(data.title)}
        kicker="Prywatny podgląd redaktora"
        description={id + " · wersja " + version}
      />
      <Card>
        <div className="adm-card-body">
          {parsed.success ? (
            <LessonBlocks blocks={parsed.data.blocks} materials={[]} />
          ) : str(data.markdown) ? (
            <p className="adm-legal-preview">{str(data.markdown)}</p>
          ) : (
            <Empty>W tej lekcji zapisano wyłącznie metadane.</Empty>
          )}
        </div>
      </Card>
    </>
  );
}
