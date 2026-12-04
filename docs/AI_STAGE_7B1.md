# Etap 7B.1 · produkcja pięciu kursów AI

Pięć wydań trafiło kolejno do lokalnego Kursavio Studio jako prywatne szkice. Każde ma działający program, lekcję próbną, ofertę roboczą, projekt końcowy, wydanie podręcznika, materiały i dwa oddzielne banki. Katalog nadal pokazuje istniejące zapowiedzi w wersji `0.1.0` i dotychczasowe ceny. Pilotaż SN-001 `0.2.0` zachowano pod tym samym identyfikatorem. Etap 7B.1 podniósł zbiorczy stan produkcji do 20 ze 100 zapowiedzi, w tym 15 szkoleń Office.

| Kurs | Wersja | Moduły | Lekcje | Strony PDF | Ilustracje | Prompty | DOCX | XLSX | PPTX | Inne pliki | Ćwiczenia | Quiz | Bank egzaminu | Minuty | Cena planowana |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| SN-001 · ChatGPT od podstaw | 0.3.0 | 7 | 25 | 44 | 7 | 60 | 5 | 2 | 0 | 5 | 28 | 21 | 50 | 557 | 29,99 zł |
| SN-015 · Bezpieczne korzystanie ze sztucznej inteligencji | 0.2.0 | 6 | 20 | 37 | 6 | 14 | 7 | 2 | 0 | 5 | 23 | 18 | 50 | 443 | 29,99 zł |
| SN-003 · Sztuka tworzenia skutecznych promptów | 0.2.0 | 8 | 25 | 47 | 9 | 100 | 5 | 2 | 0 | 4 | 29 | 24 | 75 | 598 | 39,99 zł |
| SN-002 · ChatGPT dla zaawansowanych | 0.2.0 | 8 | 28 | 51 | 10 | 60 | 8 | 3 | 1 | 3 | 31 | 24 | 70 | 708 | 39,99 zł |
| SN-004 · AI w pracy biurowej | 0.2.0 | 7 | 25 | 45 | 8 | 80 | 21 | 2 | 1 | 3 | 28 | 21 | 51 | 566 | 29,99 zł |

Wszystkie pięć paczek zwalidowano bez ostrzeżeń, przyjęto z MFA, sprawdzono ponowne przyjęcie tego samego pliku i wygenerowano PDF przez workera. Każda recenzja pozostaje do rozstrzygnięcia przez niezależnego recenzenta. Egzaminy mają oddzielną pulę, próg 80% oraz wymaganie ukończenia obowiązkowych lekcji zgodnie z istniejącą konfiguracją certyfikatów. Certyfikat opisuje kompetencje w programie Kursavio.

## Kontrola merytoryczna i wizualna

| Wydanie | Próba rozstrzygająca |
| --- | --- |
| SN-001 | Zweryfikowano komplet rekordów i kontrolne 210 oraz 225 minut. Pilotaż jest zachowany oddzielnie. |
| SN-015 | Rozwiązano 20 scenariuszy Iskry Serwis. Potwierdzono regułę STOP dla flagi mimo niskiej punktacji, obie sumy kontrolne oraz zakres dokumentu po minimalizacji. |
| SN-003 | Odrzucono błędną składnię, niezgodne typy i trzy przypadki, które przechodzą schemat, lecz naruszają dane źródłowe. Korekta zmieniła sumę 75 na 70 minut. |
| SN-002 | SQLite odtworzył 1 620 zł netto w kwietniu, 1 940 zł w bazowym maju i 1 890 zł po korekcie. Sprawdzono wykres prezentacji i 5 aktywnych zapisów majowych. |
| SN-004 | Sprawdzono 17 edytowalnych szablonów, 6 unikalnych rekordów i korektę 100/160 na 105/165 minut. Edytowalny wykres ma wartości z bieżącej rewizji. |

Próby offline objęły 60 przygotowanych redakcyjnie wzorców i 60 kontrprzykładów. Wynik pochodzi ze sprawdzenia jawnych kryteriów i niezależnych rachunków. Liczba wykonanych wywołań zewnętrznego modelu wynosi 0. Oficjalne repozytoria OpenAI Cookbook, OpenAI Evals i OpenAI Python oraz opis Structured Outputs sprawdzono 3 grudnia 2026. W sprawach bezpieczeństwa sprawdzono projekt OWASP. OpenAI Help Center zwracał blokadę 403, więc aktualne poziomy dostępu, ustawienia i funkcje ChatGPT pozostają do sprawdzenia na zatwierdzonym koncie. Zagadnienia prawne SN-015 oczekują na odpowiednią niezależną recenzję. Nagrania nie wchodzą w zakres tych wydań.

Render 224 stron A4 obejmował kontrolę tekstu, granic układu i wewnętrznych odsyłaczy. Sprawdzono dokumenty w LibreOffice Writer i Impress oraz odtworzono wartości arkuszy w Calc. Podręczniki SN-003 i SN-002 mają 47 i 51 stron wobec orientacyjnych dolnych wielkości 50 i 55.

Chromium objął programy, próbki lekcji, prompty i rzeczywiste kopiowanie, warsztaty, porównania, ilustracje, pliki, podręczniki, egzaminy, oferty robocze, centrum gotowości, tryb ciemny oraz widoki 390 i 1440 px. Sprawdzono prywatny odczyt, odmowę dostępu i zachowanie wcześniejszych wersji. Porównanie treści i banków wobec 15 szkoleń Office nie wykryło identycznych nowych pytań, promptów ani istotnych fragmentów lekcji. Raport prywatny zawiera sześć historycznych zgodności pytań pomiędzy starszymi wydaniami Office.

## Końcowy przebieg testów

- Zaliczone ESLint, TypeScript, 30 testów Vitest i kompilacja produkcyjna.
- Zaliczone 12 scenariuszy publicznych Chromium i 27 scenariuszy z lokalnym Supabase, w tym LMS, egzaminy, certyfikaty i Studio.
- W każdym kursie sprawdzono pobranie materiałów przez właściciela oraz odmowę dla kursanta i osoby bez sesji dla wszystkich użytych formatów. Zapisano 80 zrzutów Chromium.
- Pobrano i sprawdzono pięć podręczników workera. Treść odpowiada plikom z CLI po pominięciu numeru rewizji i stopek. Wariant workera SN-004 ma 46 stron wobec 45 w pliku odbiorczym.
- LibreOffice Calc odczytał 11 skoroszytów i potwierdził 76 wyników formuł. Writer i Impress otworzyły wszystkie 46 dokumentów DOCX i obie prezentacje PPTX.

## Prywatny odbiór

Kopie wszystkich trzech archiwów Office sprawdzono po sumach SHA-256. Zbiorczy manifest obejmuje wersje, archiwa i sumy wydania dla 20 kursów. Archiwum 7B.1 znajduje się pod `/workspace/kursavio-private/stage-7b.1/Kursavio-7B1-prywatny-odbior.tar.gz` wraz z plikiem `SHA256SUMS-odbior.txt`. Z rozmowy Codex można pobrać pliki na prywatny dysk. Po pobraniu sprawdź sumę archiwum i zachowaj kopię poza środowiskiem chmurowym. Materiały komercyjne, klucze, zrzuty i przypadki nie są przechowywane w repozytorium.

Sprawdzono 6 istniejących pakietów oraz 8 ścieżek. W archiwum jest pięć propozycji sekwencji nauki wraz z grupą docelową, celami, wymaganiami i relacją do „AI i ChatGPT”, „Specjalista AI” oraz pozycji Office. Oferty publiczne zachowują istniejący stan.

[Standard treści](AI_CONTENT_STANDARD.md) · [Polityka aktualizacji](AI_CONTENT_UPDATE_POLICY.md) · [Checklista recenzji](AI_REVIEW_CHECKLIST.md)
