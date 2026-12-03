import { z } from "zod";

export const assessmentSlug = z
  .string()
  .max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const questionKind = z.enum([
  "single",
  "multiple",
  "boolean",
  "fill",
  "match",
  "order",
]);
const prose = z.string().trim().min(1).max(4000);
const short = z.string().trim().min(1).max(240);
export const choice = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,30}$/),
  text: short,
});
const plain = z.object({ kind: z.literal("plain") });
export const questionContext = z.discriminatedUnion("kind", [
  plain,
  z.object({ kind: z.literal("scenario"), title: short, text: prose }),
  z.object({
    kind: z.literal("image"),
    source: z
      .string()
      .regex(
        /^\/images\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.(?:webp|png|jpg|jpeg)$/,
      ),
    alt: short,
    caption: short,
  }),
  z.object({
    kind: z.literal("table"),
    caption: short,
    columns: z.array(short).min(2).max(8),
    rows: z.array(z.array(short).min(2).max(8)).min(1).max(20),
  }),
  z.object({ kind: z.literal("code"), language: short, text: prose }),
  z.object({ kind: z.literal("formula"), text: short }),
]);
export type QuestionContext = z.infer<typeof questionContext>;
export const answerValue = z.union([
  z.string().max(240),
  z.array(z.string().max(30)).max(12),
  z.null(),
]);
export type AnswerValue = z.infer<typeof answerValue>;
export const responseData = z.object({
  context: questionContext,
  left: z.array(short).max(12).optional(),
});

const normalizeForImport = (
  value: string,
  caseSensitive = false,
  collapse = true,
) => {
  const clean = (collapse ? value.replace(/\s+/gu, " ") : value)
    .trim()
    .normalize("NFC");
  return caseSensitive ? clean : clean.toLocaleLowerCase("pl");
};

export const authoredQuestion = z
  .object({
    code: assessmentSlug,
    edition: z.number().int().min(1).max(32767),
    module: z.number().int().min(1).max(9999),
    topic: short,
    objective: short,
    difficulty: z.number().int().min(1).max(3),
    points: z.number().int().min(1).max(100),
    kind: questionKind,
    prompt: prose,
    data: responseData,
    choices: z.array(choice).max(12),
    correct: z.union([short, z.array(short).min(1).max(12)]),
    explanation: prose,
    normalization: z
      .object({
        caseSensitive: z.boolean().default(false),
        collapseSpaces: z.boolean().default(true),
      })
      .optional(),
    source: z
      .url()
      .refine((value) => value.startsWith("https://"))
      .optional(),
    quality: z.enum(["draft", "reviewed", "expert-pending", "expert-approved"]),
    published: z.boolean(),
  })
  .strict()
  .superRefine((item, ctx) => {
    const error = (message: string, path: string) =>
      ctx.addIssue({ code: "custom", message, path: [path] });
    const ids = item.choices.map(({ id }) => id);
    if (
      new Set(ids).size !== ids.length ||
      new Set(item.choices.map(({ text }) => normalizeForImport(text))).size !==
        ids.length
    )
      error("Warianty odpowiedzi muszą być unikalne.", "choices");
    if (
      item.data.context.kind === "table" &&
      !item.data.context.rows.every(
        (row) =>
          row.length ===
          (item.data.context as Extract<QuestionContext, { kind: "table" }>)
            .columns.length,
      )
    )
      error("Niespójne kolumny tabeli.", "data");
    if (
      item.published &&
      !["reviewed", "expert-approved"].includes(item.quality)
    )
      error("Publikacja wymaga zatwierdzonej kontroli.", "quality");
    if (item.quality === "expert-approved" && !item.source)
      error("Zatwierdzenie eksperckie wymaga źródła.", "source");
    if (item.kind === "fill") {
      if (
        ids.length ||
        !Array.isArray(item.correct) ||
        new Set(
          item.correct.map((v) =>
            normalizeForImport(
              v,
              item.normalization?.caseSensitive,
              item.normalization?.collapseSpaces,
            ),
          ),
        ).size !== item.correct.length
      )
        error(
          "Uzupełnianie wymaga listy unikalnych odpowiedzi tekstowych.",
          "correct",
        );
    } else if (item.kind === "single" || item.kind === "boolean") {
      if (
        typeof item.correct !== "string" ||
        !ids.includes(item.correct) ||
        ids.length < 2 ||
        (item.kind === "boolean" &&
          (ids.length !== 2 || !ids.includes("true") || !ids.includes("false")))
      )
        error("Wybór musi wskazywać jeden prawidłowy wariant.", "correct");
    } else {
      if (
        !Array.isArray(item.correct) ||
        new Set(item.correct).size !== item.correct.length ||
        item.correct.some((key) => !ids.includes(key)) ||
        ids.length < 2 ||
        (item.kind !== "multiple" && item.correct.length !== ids.length)
      )
        error("Sprawdź zestaw i liczbę prawidłowych odpowiedzi.", "correct");
      if (
        item.kind === "match" &&
        (item.data.left?.length !== ids.length ||
          new Set(item.data.left).size !== ids.length)
      )
        error("Dopasowanie wymaga odrębnych par po obu stronach.", "data");
    }
    if (item.kind !== "match" && item.data.left)
      error("Lewa kolumna jest przeznaczona do dopasowań.", "data");
  });
export type AuthoredQuestion = z.infer<typeof authoredQuestion>;

export const bankImport = z
  .object({
    course: z.string().regex(/^SN-\d{3,15}$/),
    version: z.string().regex(/^\d+\.\d+\.\d+$/),
    title: short,
    questions: z.array(authoredQuestion).min(1).max(5000),
  })
  .strict()
  .superRefine((bank, ctx) => {
    const ids = new Set<string>();
    const prompts = new Map<string, string>();
    bank.questions.forEach((question, index) => {
      const id = `${question.code}/${question.edition}`;
      const duplicate =
        normalizeForImport(question.prompt) +
        JSON.stringify(question.data.context);
      if (
        ids.has(id) ||
        (prompts.has(duplicate) && prompts.get(duplicate) !== question.code)
      )
        ctx.addIssue({
          code: "custom",
          path: ["questions", index],
          message: "Duplikat wersji albo treści pytania.",
        });
      ids.add(id);
      prompts.set(duplicate, question.code);
    });
  });

export const attemptState = z.enum(["open", "passed", "failed", "expired"]);
export const assessmentKind = z.enum([
  "lesson",
  "module",
  "knowledge",
  "final",
]);
export const examCard = z.object({
  slug: assessmentSlug,
  edition: z.number(),
  kind: assessmentKind,
  title: z.string(),
  summary: z.string(),
  module: z.number().nullable(),
  lesson: z.number().nullable(),
  count: z.number(),
  passPercent: z.number(),
  minutes: z.number().nullable(),
  maxAttempts: z.number().nullable(),
  cooldown: z.number(),
  requiredQuiz: z.boolean(),
  requiresLessons: z.boolean(),
  certificate: z.boolean(),
  lessonsReady: z.boolean(),
  quizzesReady: z.boolean(),
  passed: z.boolean(),
  attempts: z.number(),
  resume: z.uuid().nullable(),
  best: z.number().nullable(),
  retryAfter: z.string().nullable(),
  retryPending: z.boolean(),
  review: z.boolean(),
});
export type ExamCard = z.infer<typeof examCard>;
export const courseExams = z.object({
  course: assessmentSlug,
  title: z.string(),
  cover: z.string().nullable(),
  version: z.string(),
  assessments: z.array(examCard),
});
export const examRules = z.object({
  passPercent: z.number(),
  review: z.boolean(),
  title: z.string(),
  kind: assessmentKind,
  edition: z.number(),
  certificate: z.boolean(),
  certificateScore: z.boolean(),
  cooldown: z.number(),
  maxAttempts: z.number().nullable(),
  courseTitle: z.string(),
  course: assessmentSlug,
  version: z.string(),
  slug: assessmentSlug,
});
export const assignedQuestion = z.object({
  position: z.number(),
  prompt: z.string(),
  kind: questionKind,
  context: responseData,
  choices: z.array(choice),
  points: z.number(),
  answer: answerValue,
  flagged: z.boolean(),
  revision: z.number(),
});
export type AssignedQuestion = z.infer<typeof assignedQuestion>;
export const attemptSchema = z.object({
  id: z.uuid(),
  rules: examRules,
  state: attemptState,
  started: z.string(),
  expires: z.string().nullable(),
  serverNow: z.string(),
  finished: z.string().nullable(),
  number: z.number(),
  points: z.number().nullable(),
  maximum: z.number(),
  correct: z.number().nullable(),
  answered: z.number().nullable(),
  total: z.number(),
  questions: z.array(assignedQuestion).optional(),
  modules: z
    .array(
      z.object({
        module: z.number(),
        title: z.string(),
        lesson: assessmentSlug.nullable(),
        maximum: z.number(),
        earned: z.number(),
      }),
    )
    .optional(),
  review: z
    .array(
      z.object({
        position: z.number(),
        prompt: z.string(),
        kind: questionKind,
        choices: z.array(choice),
        correct: z.union([z.string(), z.array(z.string())]),
        answer: answerValue,
        explanation: z.string(),
        ok: z.boolean(),
      }),
    )
    .optional(),
});
export type Attempt = z.infer<typeof attemptSchema>;
export const historyItem = z.object({
  id: z.uuid(),
  rules: examRules,
  state: attemptState,
  started: z.string(),
  number: z.number(),
  percent: z.number().nullable(),
  best: z.number().nullable(),
  attempts: z.number(),
});

export const certificateSchema = z.object({
  id: z.uuid(),
  courseId: z.string().optional(),
  serial: z.string().regex(/^KV-\d{4}-\d{6,}$/),
  token: z.uuid(),
  issued: z.string(),
  completed: z.string(),
  title: z.string(),
  version: z.string(),
  first: z.string().max(80),
  last: z.string().max(100),
  template: z.enum(["course-v1", "path-v1"]),
  revoked: z.string().nullable(),
  competencies: z.array(z.string().max(200)).min(1).max(5),
  estimated: z.number().nullable(),
  score: z.number().nullable(),
  issuer: z.string().max(120),
  issuerDetails: z.string().max(250),
  origin: z.url(),
  example: z.boolean(),
});
export type Certificate = z.infer<typeof certificateSchema>;
export const verificationSchema = z.object({
  serial: z.string(),
  title: z.string(),
  issuer: z.string(),
  issued: z.string(),
  status: z.enum(["valid", "revoked"]),
  example: z.boolean(),
});
export const verificationHref = (
  record: Pick<Certificate, "origin" | "token">,
) => new URL(`/weryfikacja/${record.token}`, record.origin).href;
export const stateNames = {
  open: "W trakcie",
  passed: "Zaliczone",
  failed: "Do powtórzenia",
  expired: "Czas minął",
} as const;
export type ExamState = z.infer<typeof attemptState>;
export const percent = (points: number, maximum: number) =>
  maximum ? Math.floor((points * 100) / maximum) : 0;
