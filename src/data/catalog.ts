import { catalogSchema, isPublic, type Course } from "../domain/course";
import { toSlug } from "../domain/text";
import plans from "./course-plans.json";
import { categories } from "./categories";
import { pricing } from "./pricing";

const groupSizes = [
  [3, 5, 2, 5],
  [4, 4, 7],
  [4, 3, 3],
  [2, 3, 5],
  [4, 2, 4],
  [2, 5, 3],
  [3, 4, 3],
  [5, 2, 3],
  [1, 4],
  [2, 3],
];
const aud = [
  "Osoby wykorzystujące narzędzia cyfrowe w codziennej pracy",
  "Osoby przygotowujące dokumenty, arkusze i raporty",
  "Twórcy materiałów cyfrowych i osoby rozwijające portfolio",
  "Osoby pracujące nad komunikacją marki lub promocją usług",
  "Sprzedawcy internetowi i osoby planujące uruchomienie sklepu",
  "Osoby organizujące dokumenty i pracę biurową",
  "Osoby tworzące albo samodzielnie utrzymujące strony internetowe",
  "Przedsiębiorcy i osoby odpowiedzialne za organizację pracy zespołu",
  "Osoby, które chcą świadomie rozwijać swoje nawyki zawodowe",
  "Osoby planujące kolejny krok zawodowy",
];
const freePlans = new Set([1, 16, 31, 46, 61, 71, 91, 96]);
const expert = new Set([66, 67, 81, 83, 84]);
const medium = new Set([
  2, 3, 5, 6, 9, 10, 12, 13, 14, 17, 19, 20, 21, 22, 27, 30, 32, 35, 36, 37, 41,
  42, 48, 50, 53, 56, 57, 60, 63, 66, 67, 70, 77, 80, 83, 84, 85, 86, 88, 89,
]);
const advanced = new Set([11, 18, 25]);
const artById: Record<number, number> = {
  1: 0,
  16: 1,
  31: 2,
  46: 3,
  51: 4,
  61: 5,
  71: 6,
  82: 7,
  91: 8,
  96: 9,
  20: 10,
  38: 11,
  14: 12,
  15: 13,
  37: 14,
  30: 15,
};
const featuredIds = [
  1, 16, 31, 46, 51, 61, 71, 82, 91, 96, 20, 38, 14, 15, 37, 30,
];

const firstSummaries: Record<number, string> = {
  1: "Naucz się pisać skuteczne polecenia, sprawdzać odpowiedzi i świadomie korzystać z ChatGPT w pracy.",
  16: "Od pierwszej tabeli do arkusza wydatków. Poznaj formuły, odwołania i formatowanie w praktyce.",
  31: "Zaprojektuj spójne grafiki do internetu i przygotuj właściwe pliki do publikacji.",
  46: "Poznaj intencje użytkowników i naucz się sprawdzać widoczność stron w wyszukiwarkach.",
};
const thematicArt = [
  [13, 0, 12],
  [15, 10, 1],
  [2, 14, 11],
  [3, 10, 7],
  [4, 5, 10],
  [5, 1, 15],
  [6, 13, 12],
  [7, 10, 5],
  [8, 11, 14],
  [9, 5, 8],
];

let offset = 0;
const plannedCourses = categories.flatMap((category, categoryIndex) =>
  groupSizes[categoryIndex].flatMap((size, subjectIndex) =>
    Array.from({ length: size }, (_, i) => {
      const row = plans[offset];
      const id = ++offset;
      const [title, focus, ...goals] = row;
      const subject = category.subjects[subjectIndex];
      const level = advanced.has(id)
        ? "zaawansowany"
        : medium.has(id)
          ? "sredni"
          : "podstawowy";
      const modules = [
        {
          title: "Punkt wyjścia i zakres pracy",
          lessons: [
            `Wprowadzenie: ${focus}`,
            "Przygotowanie środowiska lub materiałów",
            "Analiza przypadku do ćwiczeń",
            "Kryteria oceny wyniku",
          ],
        },
        ...goals.map((goal) => ({
          title: goal,
          lessons: [
            `Analiza: ${goal.toLocaleLowerCase("pl")}`,
            "Przykład z omówieniem decyzji",
            "Ćwiczenie na nowych danych",
            "Sprawdzenie i omówienie wyniku",
          ],
        })),
        {
          title: "Samodzielny projekt i sprawdzenie wiedzy",
          lessons: [
            `Projekt: ${focus}`,
            "Przegląd wyniku według kryteriów",
            "Sprawdzenie wiedzy na scenariuszu",
            "Dalsze kroki i materiały uzupełniające",
          ],
        },
      ];
      return {
        id: `SN-${String(id).padStart(3, "0")}`,
        slug: toSlug(title),
        title,
        summary:
          firstSummaries[id] ??
          `Zakres kursu to ${focus}. Program opiera się na zadaniach praktycznych.`,
        description: `Główny temat kursu to ${focus}. Na konkretnym przykładzie przejdziesz od zdefiniowania zadania do oceny rezultatu. Program pozwoli Ci przećwiczyć trzy zadania. ${goals.join(". ")}. Ostatni moduł przewiduje samodzielne zadanie z kryteriami oceny.`,
        category: category.id,
        subject,
        level,
        price: freePlans.has(id)
          ? pricing.free
          : level === "zaawansowany"
            ? pricing.extended[i % 2]
            : id % 7 === 0
              ? pricing.mini[i % 2]
              : pricing.standard[i % 2],
        goals,
        audience: [aud[categoryIndex]],
        prerequisites:
          level === "podstawowy"
            ? []
            : [`Praktyczna znajomość podstaw obszaru „${subject}”.`],
        modules,
        moduleCount: modules.length,
        lessonCount: modules.reduce(
          (count, module) => count + module.lessons.length,
          0,
        ),
        minutes: 180 + (id % 8) * 30 + (level === "zaawansowany" ? 120 : 0),
        formats: [
          "tekst",
          "cwiczenia",
          "quiz",
          ...(id % 3 !== 0 ? ["pdf"] : []),
          ...(id % 2 === 0 ? ["wideo"] : []),
          ...(id % 5 === 0 ? ["pliki"] : []),
          ...(id % 7 === 0 ? ["audio"] : []),
        ],
        cover: {
          asset: toSlug(title),
          art:
            artById[id] ??
            thematicArt[categoryIndex][i % thematicArt[categoryIndex].length],
          variant: artById[id] === undefined ? 1 + (id % 9) : 0,
        },
        tags: [
          subject,
          category.short,
          ...title.split(/\s+/).filter((word) => word.length > 2),
        ],
        seo: {
          title: `${title} — plan kursu`,
          description: `Sprawdź program kursu „${title}”. Plan szkolenia Kursavio obejmuje ${focus}.`,
        },
        status: "coming_soon",
        certificate: id % 7 !== 0,
        expertReview: expert.has(id),
        version: "0.1.0",
      };
    }),
  ),
);

const sampleCourse = {
  id: "SN-101",
  slug: "pierwsze-polecenie-dla-ai",
  title: "Pierwsze polecenie dla AI",
  summary:
    "Przećwicz napisanie skutecznego polecenia i sprawdź, jak ocenić trafność odpowiedzi.",
  description:
    "Bezpłatna lekcja próbna pokazuje, jak zdefiniować zadanie, dołączyć kontekst i ocenić odpowiedź modelu. Do ćwiczenia wystarczą własne notatki. Przykład można również wypróbować w wybranym narzędziu AI.",
  category: "ai",
  subject: "Modele językowe",
  level: "podstawowy",
  price: pricing.free,
  goals: [
    "Zapisz cel, kontekst i oczekiwany format",
    "Sprawdź, czy odpowiedź opiera się na podanych danych",
  ],
  audience: ["Osoby rozpoczynające pracę z asystentami AI"],
  prerequisites: [],
  modules: [
    {
      title: "Cel, kontekst i format",
      lessons: ["Od niejasnej prośby do użytecznego polecenia"],
    },
  ],
  moduleCount: 1,
  lessonCount: 1,
  minutes: 15,
  formats: ["tekst", "cwiczenia"],
  cover: { art: 12, variant: 2 },
  tags: ["AI", "prompt", "lekcja próbna"],
  seo: {
    title: "Pierwsze polecenie dla AI — darmowa lekcja",
    description:
      "Ułóż pierwsze skuteczne polecenie dla asystenta AI. Bezpłatna lekcja Kursavio dostępna bez konta.",
  },
  status: "published",
  publishedAt: "2026-12-03",
  version: "1.0.0",
  certificate: false,
  expertReview: false,
};

export const allCourses: Course[] = catalogSchema.parse([
  ...plannedCourses,
  sampleCourse,
]);
export const featuredCourses = featuredIds
  .map((id) => allCourses[id - 1])
  .filter(isPublic);
export const publicCourses = [
  ...new Set([
    allCourses[allCourses.length - 1],
    ...featuredCourses,
    ...allCourses,
  ]),
].filter(isPublic);
export const publishedCourses = publicCourses
  .filter((course) => course.status === "published")
  .sort((left, right) => right.publishedAt!.localeCompare(left.publishedAt!));
export const findCourse = (slug: string) =>
  publicCourses.find((course) => course.slug === slug);

export function sampleLesson(slug: string): string | null {
  return slug === sampleCourse.slug
    ? `# Od niejasnej prośby do użytecznego polecenia

Wyobraź sobie, że organizujesz spotkanie w małym zespole. Masz trzy notatki: przegląd postępów, decyzja o terminie i podział zadań. Chcesz przygotować agendę na 25 minut.

## 1. Nazwij wynik

„Ułóż agendę 25-minutowego spotkania zespołu” określa wynik i czas. „Pomóż mi ze spotkaniem” zostawia decyzję o wyniku modelowi.

## 2. Dodaj kontekst i format

„Uwzględnij przegląd postępów, decyzję o terminie i podział zadań. Zwróć trzy punkty z czasem i oczekiwanym wynikiem. Nie wymyślaj nazwisk ani decyzji.”

## 3. Sprawdź odpowiedź

Zsumuj minuty. Zweryfikuj, czy wszystkie tematy znalazły się w agendzie i czy model nie dodał nieznanych faktów. Jeśli znajdziesz błąd, opisz go w kolejnym poleceniu i poproś o poprawę konkretnego fragmentu.

## Ćwiczenie

Ułóż własne polecenie do zadania o podobnej skali. Podkreśl cel, kontekst i format. Oceń je według trzech kryteriów: czy cel jest jednoznaczny, czy dostępne dane wystarczają i czy można sprawdzić wynik? Użyj danych przykładowych bez informacji poufnych.`
    : null;
}
