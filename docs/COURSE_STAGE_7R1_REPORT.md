# Etap 7R.1 · Odbiór bramki Partii 01

**Produkcja wstrzymana przed SN-016.** Wykonano kontrole przygotowawcze i laboratoryjne. Odbiór kopii przez właściciela pozostaje otwarty. Stan początkowy `main` to `8fcff6be8ad64759766aa0ef62d6c6c7a004fa64`. Wersję tego raportu podaje `git log -1 --format=%H -- docs/COURSE_STAGE_7R1_REPORT.md`.

## Dowody i stan bramki

| Warunek | Wynik |
| --- | --- |
| Repozytorium i narzędzia | Zweryfikowano bazowy commit lokalnie i na `origin/main`. Sprawdzono instrukcje kursów i wcześniejsze odbiory oraz istniejące generatory materiałów XLSX, podręczników PDF, banków pytań, importu i obsługi zadań w Studio. |
| Pobranie syntetyczne | Z działającego serwera Kursavio w Cloud pobrano ZIP do nowego katalogu roboczego. Rozmiar wyniósł 259 590 bajtów. Suma SHA-256 ZIP to `e2c5aa6c56019c738110fe6dde4b4903e1bb8b06d810dc51c0495aaf50c353c0`. Właściciel musi potwierdzić pobranie z własnego komputera. |
| Odszyfrowanie i odtworzenie syntetyczne | Suma CMS była zgodna. `sealed-bundle.py recover` odtworzył próbkę SN-99070 z pobranego pliku przy użyciu certyfikatu testowego. Zgadzały się wszystkie 11 sum plików i całe drzewo, a dry run pokazał jeden moduł, jedną lekcję i zero ostrzeżeń. PDF miał pięć stron. Próba z certyfikatem właściciela oczekuje na certyfikat publiczny X.509. |
| Trwały magazyn prywatny | W konfiguracji Cloud brak powiązania ze wskazanym magazynem właściciela. Oczekuje potwierdzenie lokalizacji, możliwości zapisu i odczytu oraz dostępnego miejsca w magazynie. |
| Druga kopia i odbiór | Weryfikacja dwóch kopii poza Codex Cloud oraz potwierdzenie ich odczytu wymagają udziału właściciela. Kopie robocze i odtworzenie laboratoryjne są w tym samym środowisku Cloud. |
| Przestrzeń robocza | `/workspace` miał 566 448 128 bajtów wolnego miejsca, ok. 540 MiB. Pięć ZIP przy limicie Studio może zająć łącznie 200 MiB, a ich rozwinięta zawartość do 480 MiB. To granice formatu. Nie obejmują pozostałych źródeł, osobnych mediów, renderów QA ani szyfrogramu odbiorczego. Zapas wymaga potwierdzenia po oszacowaniu tych pozycji i wskazaniu docelowego miejsca. Dla pracy sekwencyjnej zmierz najwyższe jednoczesne zużycie przy przygotowaniu wydania, odtworzeniu i scaleniu partii. |

Przeszły ESLint, TypeScript, build Next.js, 146 testów jednostkowych i 12 testów publicznych tras w Chromium. Testy importu, LMS, egzaminów i certyfikatów nowych wydań oczekują na powstanie właściwego materiału.

[Zasady kopii](COURSE_BACKUP_POLICY.md) · [Format i limity ZIP](COURSE_PACKAGE_FORMAT.md) · [Import Studio](COURSE_IMPORT.md)

## Status kursów

Odczyt lokalnego PostgreSQL zwrócił dla wszystkich pięciu ID tylko zapowiedź `coming_soon` w wersji `0.1.0`, z wyłączonym LMS. Liczby historyczne są zapisane w osobnych raportach. Poniżej są wyłącznie wyniki **nowych wydań 7R.1**. Kreska oznacza brak nowego artefaktu lub pomiaru.

| Kolejność · Kurs | Wersja 7R.1 | Moduły / lekcje / strony PDF | Ćwiczenia / pytania / materiały / media | Walidacja / import / Chromium | Niezależna recenzja | Rozmiar ZIP / SHA-256 | Trwałe kopie i odbiór właściciela |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 · SN-016 Excel od podstaw | — | — | — | Oczekuje | Oczekuje | — | Oczekuje na bramkę |
| 2 · SN-001 ChatGPT od podstaw | — | — | — | Oczekuje | Oczekuje | — | Oczekuje na ukończenie SN-016 |
| 3 · SN-031 Canva od podstaw | — | — | — | Oczekuje | Oczekuje | — | Oczekuje na ukończenie SN-001 |
| 4 · SN-015 Bezpieczne korzystanie ze sztucznej inteligencji | — | — | — | Oczekuje | Oczekuje | — | Oczekuje na ukończenie SN-031 |
| 5 · SN-019 Formuły i funkcje Excel | — | — | — | Oczekuje | Oczekuje | — | Oczekuje na ukończenie SN-015 |

Po zamknięciu bramki najpierw powstanie SN-016. Sprawdzenie kolizji wersji obejmie rzeczywistą bazę i udokumentowaną historię. Każdy gotowy kurs otrzyma zweryfikowany punkt odtworzenia w trwałym magazynie przed rozpoczęciem następnego. Lokalny odbiór pełnej partii i wcześniejsze blokery pozostają otwarte. [Rejestr kursów](COURSE_PRODUCTION_TRACKER.md) · [Historia wydań](LAUNCH_READINESS_FIRST_40.md)

## Czynności właściciela potrzebne do startu

1. Pobierz `Kursavio-7R0-proba-pobrania.zip` na własny komputer z rozmowy Codex. Porównaj SHA-256 z powyższą wartością. Na Linuksie użyj `sha256sum Kursavio-7R0-proba-pobrania.zip`, na macOS `shasum -a 256 Kursavio-7R0-proba-pobrania.zip`, na Windows `Get-FileHash .\Kursavio-7R0-proba-pobrania.zip -Algorithm SHA256` w PowerShell. Zachowaj plik w prywatnym magazynie i w drugim, niezależnym miejscu. Odczytaj każdą kopię i sprawdź jej sumę.
2. Potwierdź pobranie na własne urządzenie, zgodną sumę obu kopii, datę kontroli oraz oznaczenia dwóch miejsc i ich dostępne miejsce. Magazyn może być wskazany opisem lub prywatnym dostępem zezwalającym na sprawdzenie pliku. Przekaż **wyłącznie publiczny certyfikat X.509** w `.pem` lub `.crt`. Klucz prywatny pozostaje na Twoim urządzeniu. Jeżeli nie masz jeszcze pary, utwórz ją lokalnie poleceniem `openssl req -x509 -newkey rsa:3072 -days 730 -subj '/CN=Kursavio Backup Owner' -keyout kursavio-klucz.pem -out kursavio-certyfikat.pem`. Zabezpiecz klucz hasłem i potwierdź odcisk certyfikatu zgodnie z polityką kopii.
3. Po otrzymaniu certyfikatu operator zaszyfruje syntetyczny materiał dla właściciela i przekaże nowy CMS wraz z oczekiwaną sumą. Właściciel pobiera plik, sprawdza jego SHA-256 po zapisie do obu miejsc i odczytuje kopię. Lokalnie uruchamia istniejący skrypt `python3 scripts/ops/sealed-bundle.py recover PLIK_CMS NOWY_KATALOG kursavio-certyfikat.pem kursavio-klucz.pem` i porównuje `SHA256SUMS` odtworzonych plików. Właściciel przekazuje wynik odtworzenia i potwierdzenie obu kopii. Ten dowód zamyka warunek startu. [Instrukcja kopii](COURSE_BACKUP_POLICY.md#przekazanie-i-bezpieczne-odtworzenie)
