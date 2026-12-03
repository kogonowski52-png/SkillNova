import { lessonContent, type LessonBlock } from "@/domain/learning";

export type BlockType = LessonBlock["type"];
export type EditableBlock = { type: BlockType; [key: string]: unknown };
export const lessonJsonLimit = 300_000;

export const blockTypes = {
  heading: ["Nagłówek", "Tekst"],
  paragraph: ["Akapit", "Tekst"],
  list: ["Lista", "Tekst"],
  quote: ["Cytat", "Tekst"],
  illustration: ["Ilustracja", "Wizualizacja"],
  gallery: ["Galeria", "Wizualizacja"],
  screenshot: ["Zrzut ekranu", "Wizualizacja"],
  definition: ["Definicja", "Wyjaśnienie"],
  tip: ["Wskazówka", "Wyjaśnienie"],
  important: ["Ważna informacja", "Wyjaśnienie"],
  warning: ["Ostrzeżenie", "Wyjaśnienie"],
  mistakes: ["Najczęstsze błędy", "Wyjaśnienie"],
  steps: ["Instrukcja krok po kroku", "Praktyka"],
  table: ["Tabela", "Wizualizacja"],
  chart: ["Wykres", "Wizualizacja"],
  diagram: ["Diagram", "Wizualizacja"],
  concept: ["Karta pojęcia", "Wyjaśnienie"],
  flashcard: ["Fiszka", "Praktyka"],
  reveal: ["Rozwijana odpowiedź", "Praktyka"],
  compare: ["Porównanie", "Wyjaśnienie"],
  example: ["Przykład", "Praktyka"],
  code: ["Kod", "Narzędzia"],
  formula: ["Formuła Excel", "Narzędzia"],
  prompt: ["Prompt AI", "Narzędzia"],
  checklist: ["Checklista", "Praktyka"],
  task: ["Zadanie praktyczne", "Praktyka"],
  solution: ["Rozwiązanie", "Praktyka"],
  download: ["Plik do pobrania", "Multimedia"],
  audio: ["Audio", "Multimedia"],
  video: ["Wideo", "Multimedia"],
  summary: ["Podsumowanie", "Tekst"],
  exercise: ["Ćwiczenie interaktywne", "Praktyka"],
  simulator: ["Symulator", "Narzędzia"],
} satisfies Record<BlockType, readonly [string, string]>;

export const blockKeys = Object.keys(blockTypes) as BlockType[];
export const exerciseModes = [
  ["single", "Jednokrotny wybór"],
  ["multiple", "Wielokrotny wybór"],
  ["boolean", "Prawda lub fałsz"],
  ["fill", "Uzupełnianie"],
  ["match", "Dopasowanie"],
  ["order", "Kolejność"],
  ["response", "Odpowiedź do samodzielnego porównania"],
] as const;
type Mode = (typeof exerciseModes)[number][0];

export function newExercise(mode: Mode) {
  const basic = { mode, question: "", explanation: "" };
  switch (mode) {
    case "single":
    case "multiple":
      return { ...basic, options: ["", ""], answer: [0] };
    case "boolean":
      return { ...basic, answer: true };
    case "fill":
      return { ...basic, answers: [""] };
    case "match":
      return {
        ...basic,
        pairs: [
          { left: "", right: "" },
          { left: "", right: "" },
        ],
      };
    case "order":
      return { ...basic, steps: ["", ""] };
    case "response":
      return { ...basic, sample: "", style: "text" };
  }
}

export function newBlock(type: BlockType): EditableBlock {
  switch (type) {
    case "heading":
      return { type, text: "", level: 2 };
    case "paragraph":
    case "formula":
      return { type, text: "" };
    case "quote":
      return { type, text: "" };
    case "list":
      return { type, ordered: false, items: [""] };
    case "mistakes":
    case "steps":
    case "checklist":
    case "summary":
      return { type, items: [""] };
    case "illustration":
    case "screenshot":
      return { type, source: "", alt: "" };
    case "gallery":
      return {
        type,
        images: [
          { source: "", alt: "" },
          { source: "", alt: "" },
        ],
      };
    case "definition":
    case "concept":
      return { type, term: "", text: "" };
    case "tip":
    case "important":
    case "warning":
      return { type, text: "" };
    case "reveal":
    case "example":
    case "prompt":
    case "task":
    case "solution":
      return { type, title: "", text: "" };
    case "table":
      return { type, caption: "", columns: ["", ""], rows: [["", ""]] };
    case "chart":
      return { type, title: "", unit: "", values: [{ label: "", value: 0 }] };
    case "diagram":
      return { type, title: "", nodes: ["", ""] };
    case "flashcard":
      return { type, front: "", back: "" };
    case "compare":
      return { type, leftTitle: "", left: "", rightTitle: "", right: "" };
    case "code":
      return { type, language: "", text: "" };
    case "download":
      return { type, material: "" };
    case "audio":
    case "video":
      return { type, title: "", material: "", transcript: "" };
    case "exercise":
      return { type, exercise: newExercise("single") };
    case "simulator":
      return { type, name: "spreadsheet" };
  }
}

export function validateDocument(document: unknown) {
  const size = new TextEncoder().encode(JSON.stringify(document)).byteLength;
  if (size > lessonJsonLimit)
    return { error: "Treść przekracza limit 300 kB." } as const;
  const parsed = lessonContent.safeParse(document);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const index =
      issue.path[0] === "blocks" && typeof issue.path[1] === "number"
        ? issue.path[1] + 1
        : null;
    return {
      error: index
        ? "Uzupełnij lub popraw blok " + index + "."
        : issue.path[0] === "goals"
          ? "Wpisz od jednego do ośmiu krótkich celów."
          : "Dodaj i uzupełnij co najmniej jeden blok.",
    } as const;
  }
  return { data: parsed.data } as const;
}

export const lessonTemplates = [
  [
    "teoria",
    "Lekcja teoretyczna",
    ["heading", "paragraph", "definition", "example", "summary"],
  ],
  [
    "instrukcja",
    "Instrukcja krok po kroku",
    ["paragraph", "steps", "tip", "task", "solution", "summary"],
  ],
  [
    "excel",
    "Lekcja Excel",
    ["paragraph", "table", "formula", "example", "exercise", "summary"],
  ],
  [
    "kod",
    "Lekcja programowania",
    ["paragraph", "code", "steps", "task", "solution"],
  ],
  [
    "ai",
    "Lekcja AI",
    ["paragraph", "prompt", "compare", "exercise", "summary"],
  ],
  [
    "grafika",
    "Lekcja graficzna",
    ["paragraph", "illustration", "steps", "task", "checklist"],
  ],
  [
    "studium",
    "Studium przypadku",
    ["paragraph", "table", "compare", "task", "reveal"],
  ],
  [
    "warsztat",
    "Warsztat praktyczny",
    ["paragraph", "steps", "task", "solution", "checklist"],
  ],
  [
    "powtorzenie",
    "Powtórzenie wiedzy",
    ["summary", "flashcard", "exercise", "mistakes"],
  ],
  [
    "projekt",
    "Projekt końcowy",
    ["paragraph", "task", "steps", "checklist", "solution"],
  ],
] as const satisfies readonly (readonly [
  string,
  string,
  readonly BlockType[],
])[];

export const courseTemplates = [
  [
    "podstawowy",
    "Kurs podstawowy",
    ["Start", "Podstawowe pojęcia", "Praca z przykładami", "Projekt"],
  ],
  [
    "sredni",
    "Kurs średniozaawansowany",
    ["Diagnoza umiejętności", "Techniki", "Scenariusze", "Projekt"],
  ],
  [
    "zaawansowany",
    "Kurs zaawansowany",
    [
      "Wstęp i założenia",
      "Przypadki brzegowe",
      "Optymalizacja",
      "Weryfikacja projektu",
    ],
  ],
  ["mini", "Minikurs", ["Jedna konkretna umiejętność", "Próba samodzielna"]],
  [
    "warsztat",
    "Warsztat praktyczny",
    ["Przygotowanie", "Próba z instrukcją", "Samodzielna praca"],
  ],
  [
    "projekt",
    "Kurs projektowy",
    ["Założenia", "Prototyp", "Testowanie", "Oddanie projektu"],
  ],
  [
    "zawodowy",
    "Kurs zawodowy",
    ["Kontekst pracy", "Procesy", "Studium przypadku", "Zadanie zawodowe"],
  ],
  [
    "narzedzie",
    "Kurs narzędziowy",
    ["Środowisko", "Podstawowy przepływ", "Zadania i skróty", "Projekt"],
  ],
] as const;
