# Format lekcji

Pojedynczy dokument w `lesson_bodies.lms_content` ma wersję formatu `1`, od 1 do 8 celów lekcji i od 1 do 120 bloków. Maksymalny rozmiar JSON w bazie to 300 kB. Format dokumentu, wersja kursu i wersje plików to niezależne pola. Identyfikację lekcji i dostęp rozstrzyga PostgreSQL, a pełny schemat Zod definiuje `src/domain/learning.ts`.

```json
{
  "version": 1,
  "goals": ["Wyjaśnisz, czym jest zakres komórek."],
  "blocks": [
    { "type": "heading", "text": "Adres i zakres", "level": 2 },
    {
      "type": "paragraph",
      "text": "**Zakres** obejmuje komórki od pierwszego do ostatniego adresu."
    },
    { "type": "formula", "text": "=SUMA(C2:C5)" },
    {
      "type": "exercise",
      "exercise": {
        "mode": "single",
        "question": "Który zapis opisuje zakres?",
        "options": ["C2:C5", "Wydatki"],
        "answer": [0],
        "explanation": "Adresy komórek rozdzielone dwukropkiem tworzą zakres."
      }
    },
    {
      "type": "summary",
      "items": ["Sprawdź, czy obie granice należą do właściwej kolumny."]
    }
  ]
}
```

| Grupa           | Typy bloków                                                                  | Kluczowe pola                                                                                                |
| --------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Tekst           | `heading`, `paragraph`, `list`, `quote`                                      | `text`, `level`, `items`, `ordered`, `author`                                                                |
| Obraz           | `illustration`, `gallery`, `screenshot`                                      | `source`, `alt`, `caption` lub tablica `images`                                                              |
| Wyjaśnienie     | `definition`, `tip`, `important`, `warning`, `mistakes`, `concept`           | `term`, `title`, `text` lub `items`                                                                          |
| Przebieg i dane | `steps`, `table`, `chart`, `diagram`, `compare`                              | `items`, `caption`, `columns`, `rows`, `values`, `unit`, `nodes`, `leftTitle`, `left`, `rightTitle`, `right` |
| Praktyka        | `flashcard`, `reveal`, `example`, `checklist`, `task`, `solution`, `summary` | `front`, `back`, `title`, `text`, `items`, opcjonalnie `material`                                            |
| Kod i polecenia | `code`, `formula`, `prompt`                                                  | `language`, `text`, `title`                                                                                  |
| Pliki           | `download`, `audio`, `video`                                                 | `material` jako UUID bieżącej lekcji oraz `title` i `transcript` dla mediów                                  |
| Interakcje      | `exercise`, `simulator`                                                      | `exercise.mode` i odpowiedź, albo `name` równy `spreadsheet` lub `prompt`                                    |

Dostępne tryby ćwiczeń to `single`, `multiple`, `boolean`, `fill`, `match`, `order` i `response`. Indeksy odpowiedzi zaczynają się od zera. Każde ćwiczenie zawiera wyjaśnienie. W trybie `response` podaj `sample` i `style` (`text`, `formula` lub `code`). Dopasowywanie korzysta z pól wyboru, a zmiana kolejności z przycisków, co pozwala pracować bez przeciągania.

Renderer rozpoznaje pogrubienie i kod w tekście. Treść Markdown ze starszych rekordów zachowuje akapity, nagłówki i proste listy. Złożone formatowanie, surowy HTML, wykonanie kodu oraz osadzanie dowolnych adresów URL są poza formatem. Ilustracje przyjmują zatwierdzoną lokalną ścieżkę pod `/images/` lub UUID uprawnionego pliku bieżącej lekcji. Odpowiedzi ćwiczeń są częścią lekcji samodzielnej i dostępne dla uczestnika. Klucze egzaminacyjne wymagają odrębnego mechanizmu serwerowego.

## Przygotowanie importu

1. Nadaj stały identyfikator kursu `SN-xxx`, nową wersję kursu i stabilne slugi lekcji. Ustal numer modułu, numer lekcji, czas, format i pole `required`.
2. Przepuść każdą treść przez `lessonContent.parse`. Sprawdź wszystkie odwołania do plików, podpisy ilustracji i poprawność ćwiczeń.
3. Prześlij pliki do prywatnego Storage przez zaufany mechanizm i sprawdź MIME, sygnaturę i rozmiar. Zapisz metadane `materials` powiązane z tą samą wersją i lekcją.
4. W transakcji wstaw wersję kursu, program oraz treść. Publikuj konkretne lekcje dopiero po recenzji. Zmiana kolejności lub znaczenia lekcji wymaga nowej wersji kursu.
5. Otwórz wersję na uprawnionym lokalnym koncie, przejdź program i sprawdź pliki. Skrypt `scripts/lms/seed-pilots.ts` pokazuje strukturę importu testowego.
