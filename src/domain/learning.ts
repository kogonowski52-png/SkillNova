import { z } from "zod";

export const lmsSlug = z
  .string()
  .max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const lessonKey = z.object({
  target: z.string().regex(/^SN-\d{3,15}$/),
  edition: z
    .string()
    .max(32)
    .regex(/^\d+\.\d+\.\d+$/),
  section: z.number().int().positive(),
  item: z.number().int().positive(),
});
export type LessonKey = z.infer<typeof lessonKey>;

const text = z.string().trim().min(1).max(9000);
const short = z.string().trim().min(1).max(220);
const bullets = z.array(text).min(1).max(30);
const source = z.union([
  z
    .string()
    .regex(/^\/images\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.(?:webp|png|jpg|jpeg)$/),
  z.uuid(),
]);
const image = z.object({ source, alt: short, caption: short.optional() });
const table = z
  .object({
    columns: z.array(short).min(2).max(8),
    rows: z.array(z.array(short).min(2).max(8)).min(1).max(32),
  })
  .refine(
    (value) => value.rows.every((row) => row.length === value.columns.length),
    "Wiersze powinny mieć tyle pól, ile tabela ma kolumn.",
  );
const explanation = { question: short, explanation: text };
const options = z
  .array(short)
  .min(2)
  .max(8)
  .refine((values) => new Set(values).size === values.length);
const answer = z
  .array(z.number().int().min(0).max(7))
  .min(1)
  .max(8)
  .refine((values) => new Set(values).size === values.length);
const pair = z.object({ left: short, right: short });
const exercise = z
  .discriminatedUnion("mode", [
    z.object({ mode: z.literal("single"), ...explanation, options, answer }),
    z.object({ mode: z.literal("multiple"), ...explanation, options, answer }),
    z.object({
      mode: z.literal("boolean"),
      ...explanation,
      answer: z.boolean(),
    }),
    z.object({
      mode: z.literal("fill"),
      ...explanation,
      answers: z.array(short).min(1).max(10),
    }),
    z.object({
      mode: z.literal("match"),
      ...explanation,
      pairs: z
        .array(pair)
        .min(2)
        .max(8)
        .refine((pairs) =>
          ["left", "right"].every(
            (key) =>
              new Set(pairs.map((entry) => entry[key as keyof typeof entry]))
                .size === pairs.length,
          ),
        ),
    }),
    z.object({ mode: z.literal("order"), ...explanation, steps: options }),
    z.object({
      mode: z.literal("response"),
      ...explanation,
      sample: text,
      style: z.enum(["text", "code", "formula"]),
    }),
  ])
  .superRefine((value, context) => {
    if (
      (value.mode === "single" || value.mode === "multiple") &&
      ((value.mode === "single" && value.answer.length !== 1) ||
        value.answer.some((index) => index >= value.options.length))
    )
      context.addIssue({
        code: "custom",
        message: "Klucz ćwiczenia musi wskazywać istniejące odpowiedzi.",
        path: ["answer"],
      });
  });

export const lessonBlock = z
  .discriminatedUnion("type", [
    z.object({
      type: z.literal("heading"),
      text: short,
      level: z.union([z.literal(2), z.literal(3)]).default(2),
    }),
    z.object({ type: z.literal("paragraph"), text }),
    z.object({
      type: z.literal("list"),
      items: bullets,
      ordered: z.boolean().default(false),
    }),
    z.object({ type: z.literal("illustration"), ...image.shape }),
    z.object({
      type: z.literal("gallery"),
      images: z.array(image).min(2).max(6),
    }),
    z.object({ type: z.literal("screenshot"), ...image.shape }),
    z.object({ type: z.literal("quote"), text, author: short.optional() }),
    z.object({ type: z.literal("definition"), term: short, text }),
    z.object({ type: z.literal("tip"), title: short.optional(), text }),
    z.object({ type: z.literal("important"), title: short.optional(), text }),
    z.object({ type: z.literal("warning"), title: short.optional(), text }),
    z.object({ type: z.literal("mistakes"), items: bullets }),
    z.object({ type: z.literal("steps"), items: bullets }),
    z.object({
      type: z.literal("table"),
      caption: short,
      ...z.object({
        columns: options,
        rows: z.array(z.array(short).min(2).max(8)).min(1).max(32),
      }).shape,
    }),
    z.object({
      type: z.literal("chart"),
      title: short,
      unit: short,
      values: z
        .array(
          z.object({
            label: short,
            value: z.number().finite().min(0).max(1e9),
          }),
        )
        .min(1)
        .max(8),
    }),
    z.object({
      type: z.literal("diagram"),
      title: short,
      nodes: z.array(short).min(2).max(8),
    }),
    z.object({ type: z.literal("concept"), term: short, text }),
    z.object({ type: z.literal("flashcard"), front: short, back: text }),
    z.object({ type: z.literal("reveal"), title: short, text }),
    z.object({
      type: z.literal("compare"),
      leftTitle: short,
      left: text,
      rightTitle: short,
      right: text,
    }),
    z.object({ type: z.literal("example"), title: short, text }),
    z.object({ type: z.literal("code"), language: short, text }),
    z.object({ type: z.literal("formula"), text }),
    z.object({ type: z.literal("prompt"), title: short, text }),
    z.object({ type: z.literal("checklist"), items: bullets }),
    z.object({
      type: z.literal("task"),
      title: short,
      text,
      material: z.uuid().optional(),
    }),
    z.object({ type: z.literal("solution"), title: short, text }),
    z.object({ type: z.literal("download"), material: z.uuid() }),
    z.object({
      type: z.literal("audio"),
      title: short,
      material: z.uuid(),
      transcript: text,
    }),
    z.object({
      type: z.literal("video"),
      title: short,
      material: z.uuid(),
      transcript: text,
    }),
    z.object({ type: z.literal("summary"), items: bullets }),
    z.object({ type: z.literal("exercise"), exercise }),
    z.object({
      type: z.literal("simulator"),
      name: z.enum(["spreadsheet", "prompt"]),
    }),
  ])
  .superRefine((block, context) => {
    if (block.type === "table" && !table.safeParse(block).success)
      context.addIssue({
        code: "custom",
        message: "Niespójne kolumny tabeli.",
      });
  });
export type LessonBlock = z.infer<typeof lessonBlock>;
export type ExerciseData = z.infer<typeof exercise>;
export const lessonContent = z.object({
  version: z.literal(1),
  goals: z.array(short).min(1).max(8),
  blocks: z.array(lessonBlock).min(1).max(120),
});
export type LessonContent = z.infer<typeof lessonContent>;

export const inlineMaterialTypes = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "audio/mpeg",
  "video/mp4",
] as const;
export const materialSchema = z.object({
  id: z.uuid(),
  name: short,
  mime: short,
  bytes: z.number().int().positive().max(52_428_800),
  description: z.string().nullable(),
  version: short,
});
export type LearningMaterial = z.infer<typeof materialSchema>;

export function markdownBlocks(markdown: string): LessonBlock[] {
  return markdown
    .trim()
    .split(/\r?\n\s*\r?\n/)
    .flatMap((raw): LessonBlock[] => {
      const part = raw.trim();
      if (!part) return [];
      const heading = /^(#{1,6}) (.*)$/.exec(part);
      if (heading)
        return [
          {
            type: "heading",
            text: heading[2],
            level: heading[1].length > 2 ? 3 : 2,
          },
        ];
      const lines = part.split(/\r?\n/);
      const list = /^(?:[-*]|\d+\.) /;
      if (lines.every((line) => list.test(line)))
        return [
          {
            type: "list",
            ordered: /^\d/.test(part),
            items: lines.map((line) => line.replace(list, "")),
          },
        ];
      return [{ type: "paragraph", text: part }];
    });
}

export function progressPercent(completed: number, total: number) {
  return total ? Math.min(100, Math.floor((completed / total) * 100)) : 0;
}
