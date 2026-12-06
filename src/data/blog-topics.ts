import { normalize } from "@/domain/text";

export const blogTopics = [
  {
    slug: "excel",
    label: "Excel i Microsoft Office",
    aliases: ["Excel"],
    category: "excel",
    description:
      "Arkusze, dokumenty i prezentacje, na których można oprzeć codzienną pracę.",
  },
  {
    slug: "ai",
    label: "Sztuczna inteligencja",
    aliases: [],
    category: "ai",
    description:
      "Przykłady pracy z modelami językowymi i sposoby sprawdzania ich odpowiedzi.",
  },
  {
    slug: "grafika",
    label: "Grafika i projektowanie",
    aliases: [],
    category: "grafika",
    description:
      "Warsztat projektowy od pierwszego szkicu po przygotowanie pliku do publikacji.",
  },
  {
    slug: "rozwoj",
    label: "Rozwój zawodowy",
    aliases: [],
    category: "kariera",
    description:
      "Planowanie nauki i praktyka umiejętności potrzebnych w pracy.",
  },
];

export type BlogTopic = (typeof blogTopics)[number];

export function articleTopic(category: string) {
  const name = normalize(category);
  return blogTopics.find(({ label, aliases }) =>
    [label, ...aliases].some((value) => normalize(value) === name),
  );
}
