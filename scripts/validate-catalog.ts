import { readFile } from "node:fs/promises";
import { allCourses } from "../src/data/catalog";
import { catalogSchema } from "../src/domain/course";

async function main() {
  const file = process.argv[2];
  const content = file ? await readFile(file, "utf8") : null;
  const source = file?.endsWith(".md")
    ? content?.match(/^```json\s*\r?\n([^]*?)\r?\n```\s*$/m)?.[1]
    : content;
  if (file && !source)
    throw new Error(
      "Plik Markdown musi zawierać blok json z tablicą rekordów.",
    );
  const data = source ? JSON.parse(source) : allCourses;
  const courses = catalogSchema.parse(data);
  console.log(`Katalog zgodny ze schematem. Rekordy: ${courses.length}.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
