# Postęp projektu

## Etap 1B · 3 grudnia 2026

Zakończono zmianę marki na **Kursavio**. Hasło „Wiedza, która otwiera możliwości.” oraz podtytuł „Akademia Kompetencji Online” są spójne z logo, faviconą, stopką i metadanymi. Kanonicznym adresem produkcyjnym jest `https://kursavio.pl`. Konfiguracja pozostawia domyślną blokadę indeksowania do czasu wdrożenia. Repozytorium zachowało dotychczasową nazwę. Ulubione zapisane poprzednio w tej samej przeglądarce nadal się wyświetlają.

Przeprojektowano sekcję otwierającą, nagłówek, karty, strony kursów, strony ścieżek i pakietów oraz wzór certyfikatu. Zmieniono też odstępy w panelu demo. Po przeglądzie pierwszych zrzutów poprawiono łamanie hasła, czytelność ceny i położenie ilustracji na stronach ofertowych. Wszystkie 100 nowych okładek sprawdzono w atlasie według tematu, kadru i różnorodności. Każdy slug ma odrębny plik WebP.

| Kontrola                                  | Wynik                                  |
| ----------------------------------------- | -------------------------------------- |
| ESLint i TypeScript strict                | Zaliczone                              |
| Vitest                                    | 9 z 9                                  |
| Playwright w Chromium, wersja produkcyjna | 11 z 11                                |
| Walidacja katalogu                        | 101 rekordów z bezpłatną lekcją próbną |
| Kompilacja Next.js                        | Zaliczone                              |
| Zrzuty z Chromium                         | 11 z 11 w `docs/screenshots/stage-1b/` |

Sprawdzono stronę główną w widokach szerokim i mobilnym, pełną stronę, katalog, Excel, ChatGPT, mega menu, ścieżki, pakiety, panel i wzór certyfikatu. Na szerokościach 320 i 390 px panel z ceną pojawia się przed długim opisem. Aplikacja działa na porcie 3000 środowiska chmurowego i została otwarta w udostępnionym Chromium. Środowisko ma połączenie SSH i nie ma skonfigurowanego portalu HTTP. Zrzuty z Etapu 1 pozostają materiałem archiwalnym.

Autopay i HotPay opisano jako przyszłe adaptery. Sprawdzenie warunków przyjmowania płatności dla działalności nierejestrowanej należy do wyboru operatora. Funkcje Etapu 2 oraz płatności produkcyjne pozostają poza zakresem. [Audyt wizualny](docs/DESIGN_SYSTEM.md) · [Założenia integracji](docs/ARCHITECTURE.md#przyszłe-płatności-autopay-i-hotpay)

## Etap 1 · 3 grudnia 2026

Kursavio uruchamia się jako aplikacja Next.js App Router. Strona główna, wyszukiwarka z podpowiedziami, mega menu, katalog, kategorie, strony kursów, blog i lokalna lista ulubionych działają. Katalog zawiera 100 zapowiedzi w 10 kategoriach oraz opublikowaną darmową lekcję z ćwiczeniem. Zapowiedzi pokazują program, szacowany czas, planowane materiały i ceny w PLN. Zakup jest zablokowany.

Oferta zawiera 8 planowanych ścieżek, 6 pakietów i dwa warianty abonamentu. Panel demonstracyjny pozwala przechodzić między lekcjami, zapisywać tymczasową notatkę, zwiększać przykładowy postęp, wyświetlać odpowiedź quizu i przełączać tryb skupienia. Certyfikat jest oznaczonym wzorem. Treści bloga obejmują na razie AI, Excel i organizację nauki.

Zbudowano znak, faviconę, kampanię otwierającą i 16 odrębnych kompozycji okładek. Po pierwszych zrzutach zmniejszono sekcję otwierającą na komputerze, przesunięto zdjęcie na telefonie, urozmaicono pierwsze wyniki katalogu, uzupełniono opisy kategorii i poprawiono kolor paska postępu w panelu. Audyt Lighthouse ujawnił przesunięcia przy wczytywaniu fontów i niedopasowanie etykiet logo. Lokalne preloady oraz korekta nazwy dostępnej rozwiązały te problemy w ponownym pomiarze.

## Weryfikacja

| Kontrola                                     | Wynik                                                                         |
| -------------------------------------------- | ----------------------------------------------------------------------------- |
| ESLint i TypeScript strict                   | Zaliczone                                                                     |
| Vitest                                       | 8 z 8                                                                         |
| Playwright w Chromium, wersja produkcyjna    | 8 z 8                                                                         |
| Kompilacja Next.js i uruchomienie standalone | Zaliczone                                                                     |
| Obraz Docker i test uruchomieniowy           | Zaliczone z cache npm zweryfikowanym względem lockfile                        |
| Katalog i pliki importu                      | 101 rekordów zgodnych ze schematem. Sprawdzone przykłady JSON i Markdown      |
| Audyt npm dla zależności produkcyjnych       | 0 zgłoszonych podatności w chwili pomiaru                                     |
| Zrzuty z Chromium                            | 11 plików w `docs/screenshots/`, w tym pełna strona na komputerze i telefonie |

Playwright sprawdza m.in. podpowiedzi bez polskich znaków, filtry i paginację w URL, ceny, poprawne błędy 404, wyłączony zakup, ulubione, demonstracyjny postęp i brak przepełnienia strony od 320 px. Lighthouse na stronie głównej zmierzył wydajność 97/100 na telefonie i 100/100 na komputerze. Dostępność i dobre praktyki uzyskały po 100/100, a CLS wyniósł 0. Wynik SEO 69/100 uwzględnia domyślny zakaz indeksowania. Indeksowanie jest domyślnie wyłączone. Automatyczna ocena dostępności dotyczyła strony głównej i nie zastępuje pełnego audytu WCAG 2.2 AA.

## Ograniczenia i kolejny etap

Dostęp do wskazanych serwisów referencyjnych blokowała polityka sieci środowiska. Pobieranie pakietów podczas budowy kontenera napotkało problem z certyfikatem proxy. Obraz zbudowano z cache przygotowanego na hoście i uruchomiono bez dostępu do sieci. Nie było danych do potwierdzenia opinii, profili społecznościowych i danych kontaktowych. Aktualna stopka kieruje użytkownika do informacji o statusie tych usług. Do kolejnych etapów należą konta, baza i prywatne materiały, pełne kursy, egzaminy, weryfikacja certyfikatów, sprzedaż i marketing.

Rozpocznij od Etapu 2 według [mapy rozwoju](docs/ROADMAP.md). Zachowaj kontrakty katalogu i sprawdź reguły dostępu przy integracji PostgreSQL i Supabase. Szczegóły uruchomienia są w [README](README.md).
