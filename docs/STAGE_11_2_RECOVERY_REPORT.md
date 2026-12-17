# Etap 11.2 · odzyskanie kursów i odbiór techniczny

Punkt wyjścia to `301a8a68458b6e8eb7f01ed03a45a5ab2b742f31` na `main`.

**Odbiór pozostaje otwarty. Odzyskano 0 z 40 prywatnych kursów oraz 0 z 8 historycznych archiwów.** Dostępna baza zawiera 40 wersji publicznych zapowiedzi `0.1.0`. Poprzedni raport sprawdzał tylko `0.2.0`. W tym przebiegu sprawdzono wszystkie dostępne wersje SN-001–SN-040 i powiązania z rekordami studia, lekcji, podręczników, materiałów, pytań i projektów.

## Zakres sprawdzenia

- Przeszukano autoryzowany workspace, katalog pobrań, katalog współdzielony, lokalne katalogi robocze i historię plików Git. Początkowa lista wolumenów obejmowała wyłącznie bieżącą bazę i bieżący Storage. Katalog `/workspace/kursavio-private/`, osiem oryginalnych archiwów, ich komplety manifestów i dwa oryginalne ZIP QA nie były dostępne. Załącznik Etapu 11.2 był instrukcją tekstową. Poprzednie prywatne rozmowy i magazyn kopii właściciela wymagają dostępu właściciela. Ścieżki, znane odnośniki źródłowe i frazy do wyszukiwania są w rejestrze. [Archiwa i procedura](PRIVATE_ARCHIVE_RECOVERY.md)
- W raporcie SQL każda wersja `0.1.0` miała wyłączony LMS. W sprawdzanym zakresie było 0 opublikowanych treści LMS, 0 prywatnych treści LMS, 0 podręczników, 0 materiałów, 0 banków pytań i 0 paczek projektowych. Publiczne zarysy programu są dostępne. Bieżący Storage przed ponownymi testami miał 17 syntetycznych obiektów w sześciu prywatnych zasobnikach, z czego 11 materiałów, 5 certyfikatów i 1 paczkę projektową poza zakresami odzyskiwanych wydań. [Zapytanie tylko do odczytu](../scripts/lab/course-inventory.sql)

## Weryfikacja techniczna

| Zakres | Zaliczone | Niezaliczone | Pominięte / niewykonane | Stan |
| --- | ---: | ---: | ---: | --- |
| Gateway | 0 | 0 | 9 niewykonanych | Utworzenie kontenera DB przerwane w Docker VFS |
| HotPay offline | 0 | 0 | 6 niewykonanych | Ten sam brak miejsca przed rozpoczęciem |
| Finance | 0 | 0 | 6 wymaganych niewykonanych | Brak odseparowanego PostgreSQL i API. Dodatkowa galeria również niewykonana. |
| Import oryginalnych paczek Studio | 0 | 0 | 1 pominięty | Fixture wymaga dwóch ZIP 0.2.0 i workera. Brak plików. |
| Weryfikacja i prywatny podpisany odczyt pliku | 2 | 0 | 0 | Rzeczywiste Supabase i Chromium po naprawie |
| npm run lint, typecheck, build | 3 polecenia | 0 | 0 | Przebiegi hosta |
| npm test | 143 | 0 | 0 | Vitest |
| Docker Compose `--check-config` | 2 deklaracje | 0 | 0 | Gateway i HotPay/Finance, bez uruchomienia ich usług |
| Kopia i odtwarzanie syntetyczne | 1 próba | 0 | 0 | Manifest, tar, nowe wolumeny, zgodność bajtów i uprawnień, uruchomione kopie PostgreSQL |

Cloud miał 1,7 GiB wolnego przed próbą uruchomienia osobnego projektu. Docker VFS zwrócił `no space left on device` w trakcie tworzenia warstwy katalogu obrazu PostgreSQL, zanim powstał kontener wymagany przez fixture. Odzyskano miejsce z jednego odtwarzalnego wpisu cache kompilacji, zachowując istniejące wolumeny. Sekwencyjny runner i deklaracja Compose automatyzują przygotowanie świeżych baz, seedy i uruchomienie istniejących scenariuszy na WSL2 lub testowym VPS. Pełnego startu nowych stosów w tej instancji nie udało się potwierdzić. [Instrukcja laboratoriów](INTEGRATION_TEST_ENVIRONMENTS.md)

## Storage i kopia

Log Docker Healthcheck pokazywał połączenie z proxy i HTTP 403. Bezpośrednie zapytanie do `127.0.0.1:5000/status` odpowiadało poprawnie. W działającym, lokalnym kontenerze naprawa ogranicza obejście proxy do dokładnego polecenia tego healthchecku. Pozostałe polecenia `wget` korzystają z normalnej konfiguracji. Deklaracja nowego laboratorium wyłącza proxy wprost dla lokalnego zapytania. Po naprawie i ponownym uruchomieniu Storage raportował `healthy`. Zaliczyły się autoryzowany odczyt, odmowy dla gościa i obcego konta oraz odrzucenie pliku o niewłaściwej sygnaturze. [Naprawa lokalnej instalacji CLI](../scripts/lab/fix-storage-health.sh)

Zatrzymano na czas kopii syntetyczny backend, zarchiwizowano PostgreSQL, jego konfigurację i plikowy Storage oraz zapisano SHA-256. Dwa nowe wolumeny po odtworzeniu miały zgodne pliki, uprawnienia i właścicieli. Kopię PostgreSQL dodatkowo uruchomiono na oddzielnym gnieździe Unix. Zapytania potwierdziły 40 zapowiedzi i 17 zapisów Storage z chwili kopii. Oddzielny stack z aplikacją i Storage z przywróconych wolumenów pozostaje nieuruchomiony w Cloud. Oryginalny lokalny zestaw uruchomiono ponownie i sprawdzono w Chromium. Kopia syntetyczna pozostała w prywatnym katalogu roboczym. [Skrypt kopii i przywracania](../scripts/lab/course-backup.sh)

Demo na porcie 3000 zwraca HTTP 200 z `noindex`. Kwalifikacja do wdrożenia wymaga dostarczenia oryginalnych paczek, odtworzenia prywatnych wydań i przeprowadzenia 21 brakujących prób. [Gotowość wydania](RELEASE_READINESS.md)

## Oczekiwane prywatne wydania i wynik audytu

Kolumna „Potwierdzona historia” zawiera wcześniejsze wersje wymienione w znanych raportach. Brak wcześniejszej wersji w raporcie nie rozstrzyga, czy jest w oryginalnym manifeście. Wszystkie wpisy `0.1.0` poniżej są zapowiedziami bez prywatnego wydania w dostępnej bazie. [Historyczne zestawienie 40 kursów](LAUNCH_READINESS_FIRST_40.md) Etap 7R.0 skorygował przypisanie pięciu pozycji AI do archiwów na podstawie pierwotnych raportów. [7B.1](AI_STAGE_7B1.md) · [7B.2](AI_STAGE_7B2.md) · [7B.3](AI_STAGE_7B3.md)

| Kurs | Partia | Oczekiwane wydanie | Potwierdzona historia | Dostępna wersja |
| --- | --- | --- | --- | --- |
| SN-001 ChatGPT od podstaw | 7B.1 | 0.3.0 | 0.2.0 (QA) | 0.1.0 |
| SN-002 ChatGPT dla zaawansowanych | 7B.1 | 0.2.0 | — | 0.1.0 |
| SN-003 Sztuka tworzenia skutecznych promptów | 7B.1 | 0.2.0 | — | 0.1.0 |
| SN-004 AI w pracy biurowej | 7B.1 | 0.2.0 | — | 0.1.0 |
| SN-005 AI w marketingu | 7B.2 | 0.2.0 | — | 0.1.0 |
| SN-006 AI dla przedsiębiorców | 7B.2 | 0.2.0 | — | 0.1.0 |
| SN-007 Google Gemini od podstaw | 7B.2 | 0.2.0 | — | 0.1.0 |
| SN-008 Claude AI od podstaw | 7B.2 | 0.2.1 | 0.2.0 | 0.1.0 |
| SN-009 Tworzenie grafik za pomocą AI | 7B.3 | 0.2.0 | — | 0.1.0 |
| SN-010 Tworzenie materiałów wideo z AI | 7B.3 | 0.2.0 | — | 0.1.0 |
| SN-011 Automatyzacja pracy z AI | 7B.3 | 0.2.0 | — | 0.1.0 |
| SN-012 Excel i sztuczna inteligencja | 7B.2 | 0.2.0 | — | 0.1.0 |
| SN-013 Tworzenie stron internetowych z AI | 7B.3 | 0.2.0 | — | 0.1.0 |
| SN-014 Tworzenie aplikacji z Codexem | 7B.3 | 0.2.0 | — | 0.1.0 |
| SN-015 Bezpieczne korzystanie ze sztucznej inteligencji | 7B.1 | 0.2.0 | — | 0.1.0 |
| SN-016 Excel od podstaw | 7A.1 | 0.2.3 | 0.2.0 (QA), 0.2.1 | 0.1.0 |
| SN-017 Excel średniozaawansowany | 7A.1 | 0.2.1 | — | 0.1.0 |
| SN-018 Excel zaawansowany | 7A.2 | 0.2.0 | — | 0.1.0 |
| SN-019 Formuły i funkcje Excel | 7A.1 | 0.2.1 | — | 0.1.0 |
| SN-020 Tabele przestawne | 7A.1 | 0.2.1 | — | 0.1.0 |
| SN-021 Wykresy i wizualizacja danych | 7A.2 | 0.2.0 | — | 0.1.0 |
| SN-022 Power Query | 7A.2 | 0.2.0 | — | 0.1.0 |
| SN-023 VBA od podstaw | 7A.2 | 0.2.0 | — | 0.1.0 |
| SN-024 Microsoft Word od podstaw | 7A.3 | 0.2.0 | — | 0.1.0 |
| SN-025 Microsoft Word zaawansowany | 7A.3 | 0.2.0 | — | 0.1.0 |
| SN-026 PowerPoint od podstaw | 7A.3 | 0.2.0 | — | 0.1.0 |
| SN-027 Profesjonalne prezentacje PowerPoint | 7A.3 | 0.2.0 | — | 0.1.0 |
| SN-028 Microsoft Outlook | 7A.3 | 0.2.0 | — | 0.1.0 |
| SN-029 Microsoft Teams | 7A.3 | 0.2.0 | — | 0.1.0 |
| SN-030 Power BI od podstaw | 7A.2 | 0.2.0 | — | 0.1.0 |
| SN-031 Canva od podstaw | 7C.1 | 0.2.0 | — | 0.1.0 |
| SN-032 Canva dla zaawansowanych | 7C.1 | 0.2.0 | — | 0.1.0 |
| SN-033 Photoshop od podstaw | 7C.1 | 0.2.0 | — | 0.1.0 |
| SN-034 Figma od podstaw | 7C.1 | 0.2.0 | — | 0.1.0 |
| SN-035 Projektowanie logo | 7C.1 | 0.2.0 | — | 0.1.0 |
| SN-036 Tworzenie grafik reklamowych | 7C.2 | 0.2.0 | — | 0.1.0 |
| SN-037 Identyfikacja wizualna marki | 7C.2 | 0.2.0 | — | 0.1.0 |
| SN-038 Fotografia produktowa | 7C.2 | 0.2.0 | — | 0.1.0 |
| SN-039 CapCut od podstaw | 7C.2 | 0.2.0 | — | 0.1.0 |
| SN-040 Projektowanie e-booków | 7C.2 | 0.2.0 | — | 0.1.0 |
