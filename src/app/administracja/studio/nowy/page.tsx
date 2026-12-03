import { CourseWizard } from "@/components/studio/course-tools";
import { PageTitle, listOfOptions } from "@/components/admin/ui";
import { list, readAdmin, str, strings } from "@/lib/admin/data";
import { studioRead } from "@/lib/studio/data";

export default async function StudioNew() {
  const [source, templates] = await Promise.all([
    readAdmin("admin_catalog", "categories"),
    studioRead("templates"),
  ]);
  return (
    <>
      <PageTitle
        title="Nowy kurs"
        kicker="Kursavio Studio"
        description="Przygotuj szkic. Treści i egzaminy opracujesz w stworzonym wydaniu."
      />
      <CourseWizard
        categories={list(source.data).map((row) => ({
          id: str(row.id),
          name: str(row.name),
          subjects: strings(row.subjects),
        }))}
        custom={listOfOptions(
          list(templates.data).filter((row) => row.kind === "course"),
          "id",
          "name",
        )}
      />
    </>
  );
}
