# Kursavio

Akademia Kompetencji Online. Wiedza, która otwiera możliwości. Początkowa wersja katalogu zawiera 100 zapowiedzi kursów i jedną dostępną lekcję próbną. Uczestnik może przeszukiwać katalog, zachować ulubione lokalnie i wypróbować interaktywny podgląd panelu kursanta.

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

| Trasa                                     | Zawartość                                         |
| ----------------------------------------- | ------------------------------------------------- |
| `/`                                       | Strona główna akademii                            |
| `/kursy`                                  | Wyszukiwanie, filtry w URL, sortowanie, paginacja |
| `/kursy/[slug]`                           | Zapowiedź szkolenia lub opis dostępnej lekcji     |
| `/kursy/pierwsze-polecenie-dla-ai/lekcja` | Bezpłatna treść i ćwiczenie bez konta             |
| `/kategorie/[id]`                         | Dziesięć stron kategorii                          |
| `/sciezki`, `/sciezki/[slug]`             | Osiem planowanych programów                       |
| `/pakiety`, `/pakiety/[slug]`             | Sześć planowanych pakietów                        |
| `/ulubione`                               | Kursy zapisane w przeglądarce                     |
| `/blog`, `/blog/[slug]`                   | Czytelnia i trzy artykuły                         |
| `/panel`                                  | Interaktywny podgląd panelu kursanta              |
| `/akademia`                               | Informacje o akademii i status dostępności usług  |

## Struktura

- `src/app` zawiera trasy, metadane, sitemapę i obsługę błędów.
- `src/components` zawiera interfejs i komponent Button oparty na wzorcu shadcn/ui.
- `src/data` zawiera plany kursów, kategorie, ceny, pakiety, ścieżki i artykuły.
- `src/domain` zawiera schematy, filtry i kontrakty przyszłych integracji.
- `scripts/validate-catalog.ts` waliduje katalog i pliki importu.
- `public/images` zawiera zasoby wizualne WebP.
- `tests` przechowuje testy Vitest i Playwright.

Więcej informacji znajdziesz w [architekturze](docs/ARCHITECTURE.md), [instrukcji wdrażania](docs/DEPLOYMENT.md), [planie](PLAN.md) i [raporcie postępu](PROGRESS.md).
