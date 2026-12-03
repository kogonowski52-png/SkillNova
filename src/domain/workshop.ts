export const budget = [
  ["Jedzenie", 730, 810],
  ["Transport", 240, 195],
  ["Zakupy domowe", 330, 280],
  ["Kultura", 180, 155],
] as const;

export function spreadsheetResult(formula: string) {
  const cleaned = formula.trim().toLocaleUpperCase("pl").replace(/\s/g, "");
  const sum =
    /^=(SUMA|SUM|ŚREDNIA|AVERAGE|MIN|MAX)\(([BC])([2-5]):([BC])([2-5])\)$/.exec(
      cleaned,
    );
  if (sum) {
    const [, name, column, from, lastColumn, to] = sum;
    if (column !== lastColumn || Number(from) > Number(to)) return null;
    const values = budget
      .slice(Number(from) - 2, Number(to) - 1)
      .map((row) => row[column === "B" ? 1 : 2]);
    const total = values.reduce((a, b) => a + b, 0);
    if (name === "MIN") return Math.min(...values);
    if (name === "MAX") return Math.max(...values);
    return name === "SUMA" || name === "SUM" ? total : total / values.length;
  }
  const operation = /^=([BC])([2-5])([+\-])([BC])([2-5])$/.exec(cleaned);
  if (!operation) return null;
  const [, left, from, sign, right, to] = operation;
  const a = budget[Number(from) - 2][left === "B" ? 1 : 2];
  const b = budget[Number(to) - 2][right === "B" ? 1 : 2];
  return sign === "+" ? a + b : a - b;
}

export const promptChoices = [
  {
    title: "Cel",
    options: [
      "Ułóż tygodniowy plan nauki",
      "Przygotuj pytania do rozmowy",
      "Uporządkuj pomysły do prezentacji",
    ],
  },
  {
    title: "Kontekst",
    options: [
      "Odbiorca zaczyna od podstaw",
      "Odbiorca ma 30 minut dziennie",
      "Odbiorca pracuje samodzielnie",
    ],
  },
  {
    title: "Ograniczenia",
    options: [
      "Używaj prostego języka",
      "Pracuj wyłącznie na podanych danych",
      "W każdym punkcie podaj jeden przykład",
    ],
  },
  {
    title: "Format odpowiedzi",
    options: [
      "Tabela z trzema kolumnami",
      "Lista pięciu kroków",
      "Checklista do odhaczenia",
    ],
  },
] as const;
