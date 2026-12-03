import { z } from "zod";
import {
  csv,
  makeDocument,
  makePresentation,
  makeWorkbook,
} from "../../../scripts/courses/materials";

const cell = z.union([
  z.string().max(2500),
  z.number().finite(),
  z
    .object({
      formula: z.string().max(500),
      value: z.union([z.number().finite(), z.string().max(2500)]).optional(),
    })
    .strict(),
]);
const rows = z.array(z.array(cell).max(64)).max(5000);
export const buildSpec = z
  .object({
    workbooks: z
      .array(
        z.object({
          name: z.string(),
          sheets: z.array(z.object({ title: z.string(), rows })).max(30),
        }),
      )
      .max(25)
      .default([]),
    csv: z
      .array(z.object({ name: z.string(), rows }))
      .max(20)
      .default([]),
    documents: z
      .array(
        z.object({
          name: z.string(),
          title: z.string(),
          sections: z.array(
            z.object({
              title: z.string(),
              paragraphs: z.array(z.string()),
              table: z.array(z.array(z.string())).optional(),
            }),
          ),
        }),
      )
      .max(20)
      .default([]),
    slides: z
      .array(
        z.object({
          name: z.string(),
          title: z.string(),
          slides: z.array(
            z.object({ title: z.string(), lines: z.array(z.string()) }),
          ),
        }),
      )
      .max(20)
      .default([]),
  })
  .strict();

export async function* materialFiles(input: unknown) {
  const specification = buildSpec.parse(input);
  const seen = new Set<string>();
  function safeName(name: string, type: string) {
    const path = name + "." + type;
    if (!/^[a-z0-9][a-z0-9-]{0,80}$/.test(name) || seen.has(path)) {
      throw new Error("Niedozwolona lub powtórzona nazwa materiału.");
    }
    seen.add(path);
    return path;
  }
  for (const item of specification.workbooks) {
    yield {
      name: safeName(item.name, "xlsx"),
      bytes: await makeWorkbook(item.sheets),
    };
  }
  for (const item of specification.csv) {
    yield { name: safeName(item.name, "csv"), bytes: csv(item.rows) };
  }
  for (const item of specification.documents) {
    yield {
      name: safeName(item.name, "docx"),
      bytes: await makeDocument(item.title, item.sections),
    };
  }
  for (const item of specification.slides) {
    yield {
      name: safeName(item.name, "pptx"),
      bytes: await makePresentation(item.title, item.slides),
    };
  }
}
