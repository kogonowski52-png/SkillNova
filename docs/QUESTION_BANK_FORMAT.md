# Import i standard banku pytań

Bank JSON składa się z `course` (np. `SN-901`), semantycznej `version` kursu, tytułu banku i tablicy `questions`. Każde pytanie przechodzi pełną walidację z `src/domain/assessment.ts`. Dane banków i pliki importu przechowuj prywatnie. Jawne przykłady w repozytorium dotyczą wyłącznie lokalnych pilotaży.

```json
{
  "course": "SN-901",
  "version": "1.0.0",
  "title": "Bank ćwiczeniowy",
  "questions": [
    {
      "code": "znak-odchylenia",
      "edition": 1,
      "module": 2,
      "topic": "Kontrola budżetu",
      "objective": "Rozpoznaj znak odchylenia względem planu.",
      "difficulty": 1,
      "points": 1,
      "kind": "single",
      "prompt": "Jakie jest odchylenie po wydaniu 110 zł przy planie 100 zł?",
      "data": { "context": { "kind": "formula", "text": "Wydano − plan" } },
      "choices": [
        { "id": "a", "text": "+10 zł" },
        { "id": "b", "text": "−10 zł" }
      ],
      "correct": "a",
      "explanation": "110 − 100 wynosi +10 zł.",
      "quality": "reviewed",
      "published": true
    }
  ]
}
```

Rodzaje interakcji obejmują `single`, `multiple`, `boolean`, `fill`, `match` i `order`. Pojedyncza odpowiedź to identyfikator wariantu. Wiele odpowiedzi to zestaw identyfikatorów. Typ `boolean` wymaga wariantów `true` i `false`. Przy dopasowaniu kolejność kluczy odpowiada liście `data.left`, a przy porządkowaniu kolejności etapów. Dla uzupełniania podaj listę dopuszczalnych zapisów. Domyślna normalizacja wykorzystuje NFC, usuwa skrajne spacje, redukuje wewnętrzne białe znaki i ignoruje wielkość liter. Konfiguracja `caseSensitive` i `collapseSpaces` zmienia odpowiednie kroki. Porównanie zachowuje polskie znaki.

Pole `data.context.kind` przyjmuje `plain`, `scenario`, `image`, `table`, `code` i `formula`. Ilustracja wymaga lokalnej ścieżki pod `/images/`, tekstu alternatywnego i podpisu. Tabela wymaga podpisu, nagłówków i spójnych wierszy. Kod i formuły są renderowane jako tekst. Wariantu odpowiedzi nie oznaczaj w kontekście ani typografią.

Sprawdź JSON poleceniem `npm run assessments:validate -- bank.json`. Opcja `--sql` generuje transakcyjny import. Import aktualizuje zakres przez dodanie nowej wersji, pozostawiając istniejące wersje w bazie. Po imporcie administrator jawnie wiąże konfigurację z wybranymi wersjami pytań. Pełny edytor ma osobny zakres.

## Kontrola jakości

Opracuj pytania od celów edukacyjnych. Dobierz wiarygodne dystraktory, które odzwierciedlają konkretne pomyłki, i wyjaśnij różnicę. Testuj klucz na niezależnym przykładzie. Unikaj sztucznych duplikatów i udziału tego samego pytania w publicznie omawianym quizie i egzaminie. Poziomy 1–3 odpowiadają kolejno podstawie, zastosowaniu i złożonemu scenariuszowi. Ustaw `expert-pending` do rzeczywistej recenzji, a `expert-approved` wraz ze źródłem po zatwierdzeniu. Publikacja wymaga stanu `reviewed` lub `expert-approved`. Sprawdź kurs na realnym koncie, w tym małe ekrany oraz klawiaturę.
