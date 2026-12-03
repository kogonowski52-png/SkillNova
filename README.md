# Kursavio

Akademia Kompetencji Online. Wiedza, która otwiera możliwości. Katalog obejmuje 100 zapowiedzi oraz bezpłatną lekcję próbną. Po konfiguracji Supabase można założyć konto, synchronizować ulubione i korzystać z prywatnego panelu.

## Uruchomienie

Wymagany jest Node.js 24. Wersję wybiera też plik `.nvmrc`.

```bash
npm ci
npm run dev
```

W lokalnej przeglądarce otwórz `http://localhost:3000`. Zmienne środowiskowe są opcjonalne w trybie lokalnym. Domyślna domena kanoniczna to `https://kursavio.pl`. Zobacz `.env.example`.

```bash
npm run lint
npm run typecheck
npm test
npm run catalog:validate
npm run build
npx playwright install chromium
npm run test:e2e
npm run screenshots
```

Playwright domyślnie buduje aplikację i uruchamia własny serwer produkcyjny na porcie 3100. Możesz wskazać uruchomioną aplikację przez `PLAYWRIGHT_BASE_URL` i systemową przeglądarkę przez `PLAYWRIGHT_CHROMIUM`. Aktualne zrzuty są zapisywane w [docs/screenshots/stage-1b](docs/screenshots/stage-1b/).

## Trasy

| Trasa                                                             | Zawartość                                         |
| ----------------------------------------------------------------- | ------------------------------------------------- |
| `/`                                                               | Strona główna akademii                            |
| `/kursy`                                                          | Wyszukiwanie, filtry w URL, sortowanie, paginacja |
| `/kursy/[slug]`                                                   | Zapowiedź szkolenia lub opis dostępnej lekcji     |
| `/kursy/pierwsze-polecenie-dla-ai/lekcja`                         | Bezpłatna treść i ćwiczenie bez konta             |
| `/kategorie/[id]`                                                 | Dziesięć stron kategorii                          |
| `/sciezki`, `/sciezki/[slug]`                                     | Osiem planowanych programów                       |
| `/pakiety`, `/pakiety/[slug]`                                     | Sześć planowanych pakietów                        |
| `/ulubione`                                                       | Kursy zapisane w przeglądarce                     |
| `/blog`, `/blog/[slug]`                                           | Czytelnia i trzy artykuły                         |
| `/panel`, `/panel/kursy`, `/panel/ustawienia`                     | Prywatne konto i ustawienia                       |
| `/panel-demo`                                                     | Demonstracja nauki                                |
| `/logowanie`, `/rejestracja`, `/zapomniane-haslo`, `/reset-hasla` | Autoryzacja i odzyskiwanie dostępu                |
| `/administracja`                                                  | Operacje dostępne dla administratorów             |
| `/akademia`                                                       | Informacje o akademii i status dostępności usług  |

## Struktura

- `src/app` zawiera trasy, metadane, sitemapę i obsługę błędów.
- `src/components` zawiera interfejs i komponent Button oparty na wzorcu shadcn/ui.
- `src/data` zawiera plany kursów, kategorie, ceny, pakiety, ścieżki i artykuły.
- `src/domain` zawiera schematy, filtry i kontrakty przyszłych integracji.
- `scripts/validate-catalog.ts` waliduje katalog i pliki importu.
- `public/images` zawiera zasoby wizualne WebP.
- `tests` przechowuje testy Vitest i Playwright.

Więcej informacji znajdziesz w [architekturze](docs/ARCHITECTURE.md), [instrukcji wdrażania](docs/DEPLOYMENT.md), [planie](PLAN.md) i [raporcie postępu](PROGRESS.md).

## Etap 2

W produkcji używaj skonfigurowanej bazy. `npm run --silent catalog:seed` generuje powtarzalny import, a `npm run test:supabase` i `npm run screenshots:stage2` wymagają lokalnych usług i dokumentów testowych. Dla odtwarzania testów ustaw `KURSAVIO_TEST_AUTH=true` i adres Mailpit w `KURSAVIO_TEST_MAILPIT_URL`. Aktualne zrzuty Etapu 2 są w `docs/screenshots/stage-2/`. [Konfiguracja Supabase](docs/SUPABASE_SETUP.md) · [Baza danych](docs/DATABASE.md) · [Autoryzacja](docs/AUTHENTICATION.md)

## Etap 3

Po zalogowaniu otwórz „Moje kursy”, aby dołączyć do dostępnej nauki. Interfejs lekcji działa pod `/nauka/[course]/[lesson]`. Prywatne notatki i zakładki znajdziesz pod `/panel/notatki` oraz `/panel/zakladki`. Podręczniki i dwa pilotaże przygotowuje się poleceniami opisanymi w [LMS](docs/LMS.md). Aktualne zrzuty znajdują się w [Etapie 3](docs/screenshots/stage-3/).

## Etap 4

Quizy i egzaminy są dostępne z programu kursu pod `/egzaminy/[course]`. Historia znajduje się pod `/panel/egzaminy`, dokumenty pod `/panel/certyfikaty`, a publiczny rejestr pod `/weryfikacja`. Lokalne banki przygotowuje `npm run assessments:seed`. Produkcyjne wydawanie dokumentów wymaga zatwierdzonego wystawcy, domeny weryfikacyjnej i serwerowego klucza prywatnego Storage. [Egzaminy](docs/ASSESSMENTS.md) · [Certyfikaty](docs/CERTIFICATES.md) · [Zrzuty](docs/screenshots/stage-4/)

## Etap 5 · administracja

Panel `/administracja` ma oddzielną nawigację, raporty i operacje katalogowe, egzaminacyjne, obsługowe i redakcyjne. Wymaga aktualnych migracji, potwierdzonego konta z przypisaną rolą i MFA przy krytycznych zapisach. [Instrukcja administratora](docs/ADMINISTRATION.md) · [Macierz uprawnień](docs/ADMIN_PERMISSIONS.md)

Testy Etapu 5 uruchamia się z lokalnym Supabase i `KURSAVIO_TEST_ADMIN=true` po ustawieniu lokalnego kontenera PostgreSQL i atestacji plików. `npm run screenshots:stage5` zapisuje widoki w [docs/screenshots/stage-5](docs/screenshots/stage-5/). Skrypt `scripts/admin/benchmark.sql` mierzy wyszukiwanie i gotowość na 1200 tymczasowych szkicach w lokalnej transakcji.

## Kursavio Studio

Produkcja kursów, edycja 33 bloków, import ZIP i prywatne podręczniki korzystają z lokalnego Supabase. Punkt wejścia to `/administracja/studio`. Instrukcje operatora są w [opisie Studia](docs/COURSE_STUDIO.md), a wymagania procesu do importu i PDF w [instrukcji workera](docs/CONTENT_WORKER.md).
