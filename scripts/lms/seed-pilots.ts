import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { pilotFiles, pilots } from "./pilots";

const sql = (value: string | number | boolean) =>
  typeof value === "string"
    ? "'" + value.replaceAll("'", "''") + "'"
    : String(value);
function insert(
  table: string,
  columns: string,
  values: (string | number | boolean)[],
) {
  return `insert into public.${table}(${columns}) values (${values.map(sql).join(",")}) on conflict do nothing;`;
}
const version = "1.0.0";
async function seed() {
  const url = new URL(
    process.env.KURSAVIO_SUPABASE_URL ?? "http://127.0.0.1:54321",
  );
  const service = process.env.KURSAVIO_TEST_SERVICE_KEY;
  if (
    process.env.KURSAVIO_TEST_LMS !== "true" ||
    !service ||
    url.protocol !== "http:" ||
    !["localhost", "127.0.0.1"].includes(url.hostname)
  )
    throw new Error("Pilotaże uruchamiaj wyłącznie w lokalnym Supabase.");
  const supabase = createClient(url.origin, service, {
    auth: { persistSession: false },
  });
  const output = [
    `begin;
set local standard_conforming_strings=on;
do $$ begin
  if current_setting('kursavio.fixture_target',true) is distinct from 'disposable-local' then
    raise exception 'Expected a disposable local database';
  end if;
end $$;`,
  ];
  for (const [index, course] of pilots.entries()) {
    output.push(
      insert(
        "courses",
        "id,slug,category_id,subject,status,access,current_version,published_at,position",
        [
          course.id,
          course.slug,
          course.category,
          course.subject,
          "published",
          "account_free",
          version,
          "2026-12-03",
          900 + index,
        ],
      ),
    );
    output.push(
      insert(
        "course_versions",
        "course_id,version,title,level,catalog_fields,lms_enabled",
        [
          course.id,
          version,
          course.title,
          "podstawowy",
          JSON.stringify({
            summary: course.summary,
            cover: { asset: course.cover },
          }),
          true,
        ],
      ),
    );
    for (const [m, module] of course.modules.entries()) {
      output.push(
        insert("modules", "course_id,version,position,outline_title", [
          course.id,
          version,
          m + 1,
          module.title,
        ]),
      );
      for (const [n, lesson] of module.lessons.entries()) {
        output.push(
          insert(
            "lessons",
            "course_id,version,module_position,position,outline_title,lms_slug,lms_published,minutes,format",
            [
              course.id,
              version,
              m + 1,
              n + 1,
              lesson.title,
              lesson.slug,
              true,
              lesson.minutes,
              lesson.format,
            ],
          ),
        );
        output.push(
          insert(
            "lesson_bodies",
            "course_id,version,module_position,position,markdown,lms_content",
            [
              course.id,
              version,
              m + 1,
              n + 1,
              "",
              JSON.stringify(lesson.content),
            ],
          ),
        );
      }
    }
  }
  for (const file of pilotFiles) {
    const data = await readFile(join("docs/materialy-testowe", file.suffix));
    const key = `pilots/${file.course.id}/${version}/${file.suffix}`;
    const result = await supabase.storage
      .from("kursavio-private-materials")
      .upload(key, data, { contentType: file.mime, upsert: true });
    if (result.error)
      throw new Error(
        `Nie udało się przesłać pliku ${file.suffix}: ${result.error.message}`,
      );
    output.push(
      insert(
        "materials",
        "id,course_id,version,module_position,lesson_position,kind,object_key,published,display_name,description,file_version,content_type,byte_size",
        [
          file.id,
          file.course.id,
          version,
          file.module,
          file.lesson,
          file.kind,
          key,
          true,
          file.name,
          file.description,
          version,
          file.mime,
          data.length,
        ],
      ).replace(
        "on conflict do nothing",
        "on conflict (id) do update set byte_size=excluded.byte_size where materials.object_key=excluded.object_key",
      ),
    );
  }
  output.push("commit;");
  process.stdout.write(output.join("\n") + "\n");
}
seed().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
