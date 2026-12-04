export const pathPrograms: Record<
  string,
  { project: string; next: string; order?: number[] }
> = {
  "specjalista-ai": {
    order: [1, 15, 3, 11],
    project:
      "Zaprojektuj obieg pracy na przykładowych danych, sprawdź odpowiedzi modelu i opisz miejsca, w których decyzję podejmuje człowiek.",
    next: "Rozwiń wybrany przypadek w obszarze marketingu, analizy lub pracy biurowej.",
  },
  "specjalista-microsoft-excel": {
    order: [16, 17, 19, 20, 18],
    project:
      "Zbuduj analizę na danych sprzedażowych, sprawdź formuły oraz wynik tabeli przestawnej i przekaż czytelny raport.",
    next: "Przejdź do Power Query i Power BI, jeśli chcesz automatyzować przygotowanie i wizualizację danych.",
  },
  "grafik-komputerowy": {
    order: [31, 33, 35, 37, 38],
    project:
      "Opracuj znak, spójną identyfikację i prosty zestaw zdjęć produktowych do wykorzystania w materiałach marki.",
    next: "Rozwiń pracę z prototypami w Figmie albo przygotuj zestaw kreacji reklamowych.",
  },
};
