# Postęp projektu

## Etap 5 · 3 grudnia 2026

Dodano odrębne centrum administracji z pulpitem PostgreSQL, nawigacją według uprawnień, filtrami okresu, widokiem mobilnym i trybem ciemnym. Siedem nowych migracji rozszerza istniejący katalog, konta, egzaminy, certyfikaty i audyt. Identyfikatory kursów i migracje Etapów 1–4 zachowano.

Administracja obejmuje katalog z eksportem CSV, centrum gotowości, recenzję, wersje programu, kategorie, prywatne materiały, cennik z historią, pakiety i ścieżki. Publikacja wymaga pozytywnej recenzji innego operatora i spełnienia warunków sprawdzanych w bazie. Archiwizacja ukrywa ofertę i zachowuje aktywne uprawnienia. Test z pełnym kursem, publikacją i archiwizacją zakończono lokalnie w wycofanej transakcji.

Banki pytań i egzaminy używają migawek Etapu 4. Wydanie egzaminu przypina zatwierdzone pytania po sprawdzeniu puli, modułów i progów. Raporty pokazują rzeczywiste próby, rozkłady i obszary trudności. Dostęp do banku, klucza, klientów, cen i ustawień rozstrzyga PostgreSQL. Potwierdzenie TOTP w Supabase Auth jest wymagane dla krytycznych zmian. Katalog, ceny, wersje egzaminów, CMS i zgłoszenia zachowują kontrolę równoczesnej edycji.

Panel klientów obsługuje nadawanie i cofanie niezależnych źródeł dostępu, przydzielanie ról, zawieszenia i kolejkę spraw. Notatki wewnętrzne pozostają dostępne obsłudze. CMS publikuje wersje strony głównej i artykułów. Harmonogram bloga wybiera zatwierdzoną wersję zgodnie z jej datą wejścia w życie. Dokumenty prawne zachowują poprzednie wersje i zgodę przypisaną do konkretnego wydania.

| Kontrola                                                                                           | Wynik                                                                                      |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| ESLint, TypeScript, build Next.js i walidacja 101 rekordów                                         | Zaliczone                                                                                  |
| Vitest                                                                                             | 26 z 26                                                                                    |
| Playwright Chromium, publiczne trasy                                                               | 12 z 12                                                                                    |
| Playwright w produkcyjnym obrazie Docker z lokalnym PostgreSQL, Auth, PostgREST, Storage i Mailpit | 22 z 22, w tym 7 scenariuszy Etapu 5                                                       |
| Czysta baza PostgreSQL z infrastrukturą Auth i Storage                                             | Zastosowano wszystkie 15 migracji                                                          |
| Realne zrzuty Chromium                                                                             | 30 ekranów, układ sprawdzony przy 320, 390, 768, 1024, 1440 i 1920 px                      |
| Próba na 1200 syntetycznych szkicach w transakcji                                                  | Wyszukiwanie i paginacja około 16 ms. Przeliczenie gotowości z filtrem braków około 708 ms |
| npm audit dla zależności produkcyjnych                                                             | 0 zgłoszonych podatności                                                                   |

W kontenerze potwierdzono sesję AAL2, uprawnienia pięciu ról, odrzucenie fałszywej sygnatury i nieuprawnionego potwierdzenia materiału. Operator pobrał automatycznie wygenerowany PDF certyfikatu z prywatnego Storage. Sprawdzono również odmowę redaktora, prywatne odpowiedzi obsługi, historię cen, formuły w eksporcie oraz zachowanie wcześniejszych wyników i zapisów nauki.

Wdrożenie produkcyjne wymaga migracji, bieżącej konfiguracji Supabase, oddzielnego klucza atestacji biblioteki, MFA operatorów, zatwierdzenia dokumentów i wystawcy oraz kontroli domeny, poczty i kopii. Pełny edytor bloków i masowy import są w zakresie Etapu 6. Moduł sprzedaży pokazuje stan przygotowania do integracji. Procedura faktycznego usuwania danych konta oraz pełne monitorowanie SEO wymagają odrębnych działań operatorskich.

[Zrzuty z Chromium](docs/screenshots/stage-5/) · [Instrukcja właściciela i trasy](docs/ADMINISTRATION.md) · [Macierz uprawnień](docs/ADMIN_PERMISSIONS.md) · [Publikacja](docs/COURSE_PUBLICATION_WORKFLOW.md) · [Biblioteka](docs/MEDIA_LIBRARY.md) · [CMS](docs/CMS.md)

## Etap 4 · 3 grudnia 2026

Trzy migracje dodają prywatny bank pytań, wersjonowane quizy i egzaminy, historię podejść, wydawanie certyfikatów i audyt decyzji administracyjnych. Panel kursanta i LMS prowadzą od quizu w module do egzaminu, analizy wyniku i pobrania certyfikatu. PostgreSQL losuje pytania według limitów modułu i opcjonalnie poziomu trudności, zapisuje migawkę każdego podejścia, pilnuje czasu i oblicza wynik. Uczeń może zapisać odpowiedzi, wznowić próbę i oznaczyć pytanie do powtórki.

Pilotaże „Domowy budżet w Excelu” i „Skuteczne prompty AI” mają łącznie 60 pytań egzaminacyjnych oraz 18 quizowych. Każdy pilot ma trzy quizy modułowe. Egzamin losuje po pięć pytań z trzech modułów, trwa 25 minut i wymaga 80% punktów. Bank obsługuje sześć mechanik odpowiedzi oraz pięć rodzajów materiałów kontekstowych.

Wydanie certyfikatu kursu wymaga zaliczenia programu i egzaminu, aktywnego dostępu oraz potwierdzenia imienia i nazwiska. PDF trafia do prywatnego Storage. QR prowadzi do publicznego statusu dokumentu. Opcjonalne sprawdzenie nazwiska zwraca jedynie informację o zgodności i podlega limitowi prób. Korekta wystawia nowy numer i odsyłacz po zatwierdzeniu przez uprawnionego administratora. Dostarczono osobne szablony PDF kursu i ścieżki.

| Kontrola                                                           | Wynik                                                                                             |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| ESLint, TypeScript, build Next.js, walidacja katalogu              | Zaliczone, 101 poprawnych rekordów katalogu                                                       |
| Vitest                                                             | 23 z 23                                                                                           |
| Playwright Chromium, publiczne trasy                               | 12 z 12                                                                                           |
| Playwright, lokalne PostgreSQL, Supabase Auth, PostgREST i Storage | 15 z 15, w tym 5 scenariuszy egzaminów i certyfikatów                                             |
| Chromium, kontrola wizualna                                        | 17 zrzutów, sześć szerokości od 320 do 1920 px, klawiatura i tryb ciemny                          |
| PDF kursu i ścieżki                                                | Dwa wzory A4, sprawdzone polskie znaki, długie nazwisko i tytuł oraz odczyt QR z renderów         |
| Produkcyjny obraz Docker z lokalnym Supabase                       | Wydano i pobrano PDF z prywatnego Storage. Odczytany QR prowadził do adresu weryfikacji dokumentu |
| npm audit dla zależności produkcyjnych                             | 0 zgłoszonych podatności                                                                          |

Bezpośrednie próby przez API potwierdziły izolację cudzych podejść, ukrycie klucza odpowiedzi, brak możliwości wpisania własnej punktacji oraz odmowę przedwczesnego wydania i pobrania cudzego pliku. Sprawdzono upływ czasu, równoczesny zapis, zakończenie, wydanie i pobieranie, a także zachowanie wyników po zmianie wersji egzaminu. Próbki PDF zawierają fikcyjne dane. Jakość wydruku oceniono na renderach.

Testy używały lokalnych usług. Produkcja wymaga wdrożenia migracji i prywatnego zasobnika, serwerowego klucza zapisu dokumentów, weryfikowalnego adresu HTTPS, danych zatwierdzonego wystawcy oraz zatwierdzenia i publikacji właściwych banków pytań.

[Zrzuty z Chromium](docs/screenshots/stage-4/) · [Certyfikaty testowe](docs/certyfikaty-testowe/) · [Egzaminy i quizy](docs/ASSESSMENTS.md) · [Format i import banku](docs/QUESTION_BANK_FORMAT.md) · [Bezpieczeństwo](docs/EXAM_SECURITY.md) · [Certyfikaty](docs/CERTIFICATES.md) · [Projekt PDF](docs/CERTIFICATE_DESIGN.md)

## Etap 3 · 3 grudnia 2026

Dodano dedykowane środowisko nauki z rozwijanym programem, nawigacją lekcji, trybem skupienia i ciemnym, notatkami, zakładkami, plikami oraz zgłaszaniem błędów. Panel kursanta pokazuje wznowienie ostatniej lekcji, kolejną wymaganą lekcję, zakończone materiały, aktywność i kursy z wygasłym dostępem. Dwie nowe migracje stosują uprawnienia do konkretnej opublikowanej lekcji w bieżącej wersji. Po zmianie wersji historia pozostaje na koncie. Cena, status i treści wcześniejszych 100 zapowiedzi oraz publiczna lekcja próbna pozostają dostępne według dotychczasowych zasad.

Domowy budżet w Excelu i Skuteczne prompty AI mają po trzy moduły i sześć lekcji. Obejmują symulatory, ćwiczenia, zadania końcowe, arkusz z rozwiązaniem i zestaw promptów. Podręczniki PDF po pięć stron wygenerowano z opisów lekcji. Sprawdzono wszystkich dziesięć stron, klikalne źródła, osadzone fonty, polskie znaki i struktury arkuszy XLSX. Pilotaże zostały załadowane wyłącznie w lokalnym Supabase.

| Kontrola                                                   | Wynik                                                                    |
| ---------------------------------------------------------- | ------------------------------------------------------------------------ |
| ESLint, TypeScript i build Next.js                         | Zaliczone                                                                |
| Vitest                                                     | 18 z 18                                                                  |
| Playwright Chromium, publiczne trasy                       | 12 z 12                                                                  |
| Playwright, Supabase Auth, PostgreSQL, PostgREST i Storage | 10 z 10, w tym 5 scenariuszy LMS                                         |
| Materiały przetestowane w PDF.js                           | Strony, zoom, pełny ekran, żądanie Range, pobranie i wygaśnięcie podpisu |
| Chromium i kontrola wizualna                               | 18 zrzutów, sześć szerokości od 320 do 1920 px                           |
| Docker standalone                                          | Zaliczone z lokalnym Supabase i bez bazy                                 |
| npm audit dla zależności produkcyjnych                     | 0 zgłoszonych podatności                                                 |

Testy bezpośrednio przez API objęły odrzucenie zapisu na kurs płatny, blokadę szkicu, obcy klucz lekcji i izolację postępów, notatek, zakładek i zgłoszeń. Dostęp po wygaśnięciu i cofnięciu został odrzucony. Ukończenie powtórzone przez równoległe żądania pozostało jednym rekordem. Przegląd SSR obejmował sesję, brak współdzielonego cache, projekcję programu i dozwolone bloki tekstu. Kontrola dostępności objęła klawiaturę, fokus dialogów, ograniczenie animacji i kontrast głównych kolorów. Czytnik przeglądarkowy pozostaje alternatywą dla canvasu w PDF.js. W kontenerze 25 zapytań katalogu zwróciło HTTP 200. Proces Next.js miał po próbie około 258 MiB RSS, bez restartu i OOM. To pomiar lokalnej próby uruchomieniowej.

[Zrzuty](docs/screenshots/stage-3/) · [Podręczniki testowe](docs/materialy-testowe/) · [Przewodnik LMS](docs/LMS.md) · [Format bloków](docs/LESSON_CONTENT_FORMAT.md)

## Etap 2 · 3 grudnia 2026

Katalog korzysta z PostgreSQL i Supabase. Trzy migracje tworzą katalog, wersje i treści kursów, produkty i ceny w groszach, konta z wersjonowanymi zgodami, role i audyt oraz zapisy, uprawnienia, postępy i prywatne materiały. Import objął 100 zapowiedzi, jedną publiczną lekcję, 10 kategorii, 8 ścieżek, 6 pakietów i dwa warianty Premium. Powtórny import zachował 101 pozycji oraz ręcznie zmienioną cenę.

Audyt usunął osiem błędnych cen zerowych w danych Etapu 1B. Z aktualnych zapowiedzi 57 kosztuje planowo 29,99 zł, 40 kosztuje 39,99 zł, a trzy kosztują 49,99 zł. ChatGPT od podstaw i Excel od podstaw kosztują po 29,99 zł. Publiczna lekcja pozostaje bezpłatna. Zakup zapowiedzi jest zablokowany.

Nowe widoki obsługują rejestrację, potwierdzenie adresu, reset hasła, sesje, ustawienia profilu i komunikacji, ulubione, eksport danych oraz wniosek o usunięcie konta. Pulpit pozwala otworzyć publiczną lekcję. Role nadaje uprawniony administrator według opisanej procedury, a kupione kursy, pełne postępy i certyfikaty pozostają osobnymi etapami.

| Kontrola                                                       | Wynik                                |
| -------------------------------------------------------------- | ------------------------------------ |
| ESLint, TypeScript strict i kompilacja Next.js                 | Zaliczone                            |
| Vitest                                                         | 13 z 13                              |
| Playwright w Chromium, publiczny katalog z bazy i nawigacja    | 12 z 12                              |
| Playwright, Supabase Auth, bezpośrednie API i Storage          | 5 z 5                                |
| npm audit dla zależności produkcyjnych                         | 0 zgłoszonych podatności             |
| Obraz Docker i test uruchomienia bez konfiguracji produkcyjnej | Zaliczone                            |
| Chromium, zrzuty desktop i mobile                              | 11 plików, kontrola układu do 320 px |
| Import do PostgreSQL i powtórzenie przy ręcznej zmianie ceny   | Zaliczone                            |

Testy lokalne używały PostgreSQL 17, Supabase Auth, PostgREST, Supabase Storage i Mailpit. Sprawdzono potwierdzenie rejestracji, reset hasła i zmianę adresu z potwierdzeniem w obu skrzynkach. Bezpośrednie wywołania API potwierdziły izolację profili i ulubionych, blokadę samodzielnego nadania roli lub dostępu, odrzucenie rejestracji z nieaktualnymi dokumentami oraz ukrycie szkiców i treści lekcji. Właściciel nadał rolę redaktora. Powtórzenie operacji zachowało pojedynczy wpis w audycie dostępnym przez administracyjne połączenie SQL. Próba pobrania prywatnego pliku bez uprawnienia została odrzucona. Uprawnione konto pobrało plik przez podpisany link ważny 60 sekund. Weryfikacja obejmowała również ochronę prywatnych odpowiedzi przed współdzielonym cache oraz bezpieczne przekierowania.

Pełne uruchomienie lokalnego Supabase CLI przekroczyło dostępne miejsce w Dockerze. Testy przeprowadzono na uruchomionych osobno usługach, z lokalnymi kontami i skrzynką Mailpit. Produkcja wymaga projektu Supabase w europejskim regionie, danych połączenia, Turnstile, SMTP z uwierzytelnioną domeną nadawcy, zatwierdzenia dokumentów i konfiguracji TLS na VPS. Szablony powitania i powiadomień bezpieczeństwa wymagają podpięcia do zdarzeń systemu pocztowego.

[Zrzuty z Chromium](docs/screenshots/stage-2/) · [Schemat bazy](docs/DATABASE.md) · [Instrukcja uruchomienia](docs/SUPABASE_SETUP.md) · [Autoryzacja](docs/AUTHENTICATION.md)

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
