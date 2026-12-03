import { z } from "zod";
import { notFound } from "next/navigation";
import { LessonEditor, StudioForm } from "@/components/studio/editor";
import { Drawer, Field, Hidden } from "@/components/admin/forms";
import { LinkButton, PageTitle, ReadProblem } from "@/components/admin/ui";
import {
  lessonContent,
  lmsSlug,
  markdownBlocks,
  materialSchema,
} from "@/domain/learning";
import { can } from "@/lib/admin/access";
import {
  adminDate,
  list,
  need,
  num,
  obj,
  param,
  str,
  type Query,
} from "@/lib/admin/data";
import { studioCourse, studioRead, teachingPath } from "@/lib/studio/data";

export default async function StudioLessonPage({
  params,
  searchParams,
}: {
  params: Promise<{ course: string; lesson: string }>;
  searchParams: Promise<Query>;
}) {
  const [{ course: id, lesson: slug }, query, { account }] = await Promise.all([
    params,
    searchParams,
    need("academy"),
  ]);
  if (!lmsSlug.safeParse(slug).success) notFound();
  const course = await studioCourse(id, param(query, "wersja"));
  if (course.failed) return <ReadProblem />;
  const version = str(course.version.version);
  const result = await studioRead("lesson", {
    course: id,
    version,
    lesson: slug,
  });
  if (result.failed) return <ReadProblem />;
  if (!result.data) notFound();
  const row = obj(result.data),
    lesson = obj(row.lesson),
    parsed = lessonContent.safeParse(row.content);
  const materials = list(row.materials).flatMap((data) => {
    const checked = materialSchema.safeParse(data);
    return checked.success ? [checked.data] : [];
  });
  const revision = num(lesson.studio_revision);
  const notes = z
    .array(
      z.object({
        id: z.uuid(),
        block: z.number(),
        revision: z.number(),
        body: z.string(),
        status: z.string(),
      }),
    )
    .safeParse(row.notes);
  return (
    <>
      <PageTitle
        title="Edytor lekcji"
        kicker={id + " · Kursavio Studio"}
        action={
          <>
            <LinkButton href={teachingPath(id, "program", version)} secondary>
              Program kursu
            </LinkButton>
            {row.locked !== true && (
              <Drawer title="Powiel lekcję roboczą" button="Powiel lekcję">
                <StudioForm mode="duplicate" label="Utwórz kopię szkicu">
                  <Hidden
                    values={{ course: id, version, lesson: slug, revision }}
                  />
                  <Field
                    name="title"
                    label="Tytuł kopii"
                    value={str(lesson.outline_title) + " (kopia)"}
                    required
                  />
                  <Field
                    name="slug"
                    label="Adres kopii"
                    value={slug + "-kopia"}
                    required
                  />
                </StudioForm>
              </Drawer>
            )}
          </>
        }
      />
      <LessonEditor
        key={id + "/" + version + "/" + slug}
        course={id}
        version={version}
        slug={slug}
        courseTitle={str(course.version.title)}
        initial={{
          title: str(lesson.outline_title),
          minutes: num(lesson.minutes, 5),
          required: lesson.required === true,
          format: str(lesson.format, "reading"),
          goals: parsed.success ? parsed.data.goals.join("\n") : "",
          blocks: parsed.success
            ? parsed.data.blocks
            : markdownBlocks(str(row.markdown)).slice(0, 120),
        }}
        revision={revision}
        locked={row.locked === true}
        materials={materials}
        history={list(row.history).map((entry) => ({
          revision: num(entry.revision),
          date: adminDate(entry.saved_at, true),
        }))}
        notes={notes.success ? notes.data : []}
        mayReview={can(account.role, "publish")}
        units={course.program.map((module) => ({
          title: str(module.title),
          lessons: list(module.lessons).map((item) => ({
            title: str(item.title),
            ready: item.ready === true,
            href: item.slug
              ? teachingPath(id, "lekcje/" + str(item.slug), version)
              : null,
          })),
        }))}
      />
    </>
  );
}
