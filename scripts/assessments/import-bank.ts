import { readFile } from "node:fs/promises";
import { bankImport } from "../../src/domain/assessment";

export const sql = (value: string | number | boolean | null): string =>
  value === null
    ? "null"
    : typeof value === "string"
      ? "'" + value.replaceAll("'", "''") + "'"
      : String(value);
export const values = (...input: (string | number | boolean | null)[]) =>
  input.map(sql).join(",");
export function bankStatements(raw: unknown) {
  const bank = bankImport.parse(raw);
  const scope = values(bank.course, bank.version, bank.title);
  const selector = `(select id from app_private.question_banks where (course_id,course_version,title)=(${scope}))`;
  return [
    `insert into app_private.question_banks(course_id,course_version,title) values(${scope}) on conflict(course_id,course_version,title) do nothing;`,
    ...bank.questions.flatMap((q) => {
      const item = `(select id from app_private.question_items where bank_id=${selector} and code=${sql(q.code)})`;
      return [
        `insert into app_private.question_items(bank_id,code,module_position,topic,objective) values(${selector},${values(q.code, q.module, q.topic, q.objective)}) on conflict(bank_id,code) do nothing;`,
        `insert into app_private.question_editions(question_id,edition,kind,difficulty,points,prompt,content,choices,correct,normalizing,explanation,source,quality,published)
          values(${item},${values(q.edition, q.kind, q.difficulty, q.points, q.prompt, JSON.stringify(q.data), JSON.stringify(q.choices), JSON.stringify(q.correct), JSON.stringify(q.normalization ?? {}), q.explanation, q.source ?? null, q.quality, q.published)}) on conflict(question_id,edition) do nothing;`,
      ];
    }),
  ];
}

async function main() {
  const path = process.argv[2];
  if (!path) throw new Error("Podaj ścieżkę do banku pytań JSON.");
  const input = JSON.parse(await readFile(path, "utf8")) as unknown;
  const statements = bankStatements(input);
  if (process.argv.includes("--sql"))
    process.stdout.write(
      "begin;\nset local standard_conforming_strings=on;\n" +
        statements.join("\n") +
        "\ncommit;\n",
    );
  else console.log("Bank pytań jest zgodny ze schematem.");
}

if (process.argv[1]?.endsWith("import-bank.ts"))
  void main().catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
