# Postęp projektu

## Etap 7R.1 · bramka kopii Partii 01

Ponownie pobrano i odtworzono kopię syntetyczną w laboratorium. Potwierdzono sumy i dry run. Produkcja zatrzymała się przed SN-016 zgodnie z bramką Etapu 7R.1. Odbiór pobrania, oba miejsca poza Cloud i próba z certyfikatem właściciela wymagają potwierdzenia. [Raport](docs/COURSE_STAGE_7R1_REPORT.md)

## Etap 7R.0 · przygotowanie produkcji 100 kursów

Sprawdzono 100 zapowiedzi lokalnie i przygotowano 20 partii po pięć z kryteriami jakości oraz trwałym odbiorem kopii. Syntetyczną paczkę pobrano, odtworzono i zweryfikowano sumami. Partia 01 czeka na uruchomienie oraz potwierdzenie magazynu przez właściciela. Pełny odbiór lokalny poprzedza instalację na VPS. [Plan i gotowość](docs/COURSE_PRODUCTION_MASTER_PLAN.md)

## Etap 12B · przygotowanie prywatnego stagingu

Lokalnie zaliczono rotację sesji Studio Workera przy aktywnej CAPTCHA, syntetyczny import i prywatny PDF. Commerce Worker ponowił dostawę do Mailpit, a kopia testowa przeszła SFTP, kontrolę sum i odczyt. Na osobno odtworzonych usługach kursant z przyznanym dostępem pobrał prywatną próbkę. Wykonano dłuższe fale 10–100 klientów. Odbiór właścicielskiego VPS, 21 scenariuszy płatniczych, oryginałów kursów i pełnej próby wydajności pozostaje otwarty. [Raport](docs/STAGE_12B_REPORT.md)

## Etap 12A · przygotowanie wdrożenia · 6 grudnia 2026

Przygotowano staging dla obu wariantów Supabase, HTTPS, ograniczenia dostępu, kopie szyfrowane oraz ręcznie zatwierdzane wdrożenia. Sprawdzono lokalny reverse proxy, migracje, bezpieczeństwo aplikacji i publiczne obciążenie do 100 klientów. Odbiór 11.2 pozostaje otwarty. Brakuje oryginalnych materiałów, 21 prób płatniczych i pełnego odtworzenia w nowym stagingu. [Raport](docs/STAGE_12A_REPORT.md)

## Etap 11.2 · odzyskiwanie i odbiór · 6 grudnia 2026

Audyt wszystkich wersji SN-001–SN-040 wykazał w bieżącej bazie wyłącznie zapowiedzi 0.1.0. Potwierdzono poprawę healthchecku prywatnego Storage oraz próbę kopii i odtworzenia syntetycznych wolumenów. Przygotowano sekwencyjny runner płatności dla WSL2 lub testowego VPS. Cloud przerwał tworzenie odrębnej bazy z braku miejsca. Osiem archiwów, dwa ZIP QA i 21 wymaganych prób czekają na wykonanie. [Raport](docs/STAGE_11_2_RECOVERY_REPORT.md) · [Odzyskanie plików](docs/PRIVATE_ARCHIVE_RECOVERY.md)

## Etap 11.1 · regresja techniczna · 6 grudnia 2026

Naprawiono zapis ustawień marketingu i lokalne dostarczanie poczty Auth. Wydzielone dane umożliwiły powtórzenie odbioru LMS, certyfikatów i Studia. Lokalna analityka zyskała sześć zdarzeń, lejek wizyt i próbną retencję. W laboratorium bazowym zaliczono 52 z 53 prób, w tym 9/9 Commerce, 6/6 Offers i 8/8 Marketing. Dalszy odbiór wymaga dwóch prywatnych paczek QA, laboratoriów płatniczych i weryfikacji archiwów. [Wyniki Etapu 11.1](docs/STAGE_11_1_REGRESSION_REPORT.md) · [Gotowość wydania](docs/RELEASE_READINESS.md)

## Etap 11 · SEO, blog i prywatność · 6 grudnia 2026

Rozszerzono techniczne SEO, blog i administrację, zapisano 20 szkiców i wprowadzono wersjonowane preferencje urządzenia oraz lokalną analitykę. Zewnętrzni dostawcy oraz indeksowanie podglądu pozostają wyłączeni. [Raport Etapu 11](docs/SEO_STAGE_11_REPORT.md)

## Etap 10 · marketing w środowisku testowym · 5 grudnia 2026

Newsletter z potwierdzeniem zapisu, preferencje, kampanie i kolejka Mailpit, automatyzacje, polecenia, rabaty w istniejącym checkout, historia cen, strony docelowe i raporty korzystają z lokalnego PostgreSQL i Supabase. Przygotowano 39 zrzutów Chromium, 14 szablonów e-mail w dwóch formatach i 15 kreacji. Publiczne strony pokazują zapowiedzi. Produkcja, płatności, wysyłka zewnętrzna i reklamy pozostają wyłączone. [Raport odbioru](docs/MARKETING_STAGE_10_REPORT.md) · [Galeria](docs/screenshots/stage-10/README.md) · [Plan Etapu 11](docs/SEO_STAGE_11_PLAN.md)

Zaliczone zostały ESLint, TypeScript, build, 137 testów jednostkowych i 84 scenariusze Playwright. Sprawdzono czystą i aktualizowaną bazę oraz integralność ośmiu archiwów i 40 prywatnych szkiców.

## Etap 9 · pakiety, ścieżki i Premium · 5 grudnia 2026

Wspólny checkout zapisuje wersje pakietów, ścieżek i zakres Premium. Izolowane zamówienia obsługują 30 i 365 dni, zakup kolejnego okresu, wygaśnięcie oraz zwrot konkretnego okresu. Panel kursanta korzysta z postępu LMS, a syntetyczna ścieżka wydaje certyfikat w dotychczasowym systemie. Dodano wersjonowanie ofert, raporty i osiem prywatnych propozycji pakietów. [Raport Etapu 9](docs/PACKAGES_STAGE_9_REPORT.md) · [Cennik i składy](docs/PACKAGES_PRICING_PROPOSALS.md)

## Etap 8C · zwroty i rozliczenia testowe · 4 grudnia 2026

Dodano lokalne dyspozycje zwrotów z rezerwacją salda i drugim zatwierdzającym, obsługę zgłoszeń i odstąpień, prywatne dokumenty PDF, ewidencję sprzedaży i kosztów oraz uzgadnianie syntetycznych raportów. Produkcyjne płatności i zwroty pozostają zablokowane. [Raport odbioru](docs/COMMERCE_STAGE_8C_REPORT.md) · [Plan Etapu 9](docs/PACKAGES_STAGE_9_PLAN.md)

## Etap 8B.1 · adapter HotPay · 4 grudnia 2026

Wdrożono zaawansowane API przelewów na podstawie przekazanego wyciągu dokumentacji. Adapter podpisuje formularz inicjalizacji, weryfikuje powiadomienia z `SECURE`, zapisuje prywatny adres płatności i odczytuje wszystkie powiązane transakcje. Odczyt trafia do kolejki wyjaśnienia, dopóki operator nie potwierdzi znaczenia statusów. Poprawnie podpisane zdarzenia korzystają z istniejących zamówień i LMS. [Raport](docs/COMMERCE_STAGE_8B1_REPORT.md) · [Zrzuty panelu](docs/screenshots/stage-8b1/README.md)

Odbiór obejmuje wyłącznie transport offline. Sandbox, metody usługi, zakres przekierowań i warunki sprzedawcy oczekują potwierdzenia. LIVE pozostaje zablokowany. Zachowano 40 prywatnych szkiców i zweryfikowano osiem archiwów. [Odbiór HotPay](docs/HOTPAY_SANDBOX_ACCEPTANCE.md)

## Etap 8B · lokalne laboratorium płatności · 4 grudnia 2026

Dodano odseparowaną bramkę demonstracyjną, zapis prób przed inicjalizacją, podpisane powiadomienia i trwałą kolejkę uzgadniania. Płatność testowa korzysta z istniejących zamówień i nadaje dostęp przez LMS. Administrator ma widok transakcji, rozbieżności, monitor szacunkowego limitu oraz gotowość trzech pierwszych kandydatów do sprzedaży. Symulator Etapu 8A przeszedł regresję. [Raport](docs/COMMERCE_STAGE_8B_REPORT.md) · [Galeria 24 zrzutów](docs/screenshots/stage-8b/README.md)

Zaliczone zostały ESLint, TypeScript, build, 109 testów jednostkowych, 12 publicznych testów Chromium, 28 scenariuszy PostgreSQL i Supabase, 9 scenariuszy sprzedaży Etapu 8A i 9 scenariuszy lokalnej bramki. Sprawdzono czystą instalację, aktualizację bazy i działanie kompilacji w Dockerze. Potwierdzono sumy ośmiu archiwów oraz zgodność 40 szkiców i zapowiedzi z zestawieniem sprzed zmian.

Dostęp do oficjalnej dokumentacji HotPay zwracał HTTP 403. Kontrakt API, dostęp do sandboxa i akceptacja sprzedawcy oczekują potwierdzenia. Adapter HotPay i odbiór operatora pozostają otwarte. Sprzedaż produkcyjna ma tryb `off`. Liczba rzeczywistych obciążeń wynosi zero. [Instrukcja dla właściciela](docs/PAYMENT_OPERATOR_ONBOARDING.md) · [Plan Etapu 8C](docs/PAYMENTS_STAGE_8C_PLAN.md)

## Etap 8A · lokalna sprzedaż testowa · 4 grudnia 2026

Koszyk gościa i konta, checkout z migawką ceny i warunków, osobne próby płatności, podpisany webhook i worker działają na izolowanych danych. Potwierdzony zakup nadaje kurs przez istniejący mechanizm LMS. Panel klienta pokazuje historię i dokumenty, a administracja rejestr sprzedaży, raporty i gotowość trzech pierwszych kandydatów. Eksport CSV i ponowienie realizacji wykorzystują MFA oraz audyt. [Raport odbioru](docs/COMMERCE_STAGE_8A_REPORT.md) · [Galeria 24 zrzutów](docs/screenshots/stage-8a/README.md)

Zaliczone zostały ESLint, TypeScript, build, 94 testy jednostkowe, 12 testów publicznych w Chromium, 28 scenariuszy PostgreSQL/Supabase i 9 scenariuszy sprzedaży w Chromium z usługami lokalnymi. Kontrola obrazu Docker, czystej instalacji, aktualizacji bazy oraz audyt zależności zakończyły się poprawnie. Porównano 40 publicznych zapowiedzi i prywatnych wersji z katalogiem bazowym i manifestem Etapu 7C.2. Zweryfikowano sumy ośmiu archiwów. Sprzedaż produkcyjna i podłączenie operatora pozostają odrębnymi decyzjami. [Warunki uruchomienia](docs/SALES_LAUNCH_CHECKLIST.md)

## Etap 7C.2 · kampanie, systemy marki, fotografia, montaż i e-booki · 4 grudnia 2026

Pięć kursów SN-036–SN-040 w wydaniu 0.2.0 trafiło do lokalnego Studia jako prywatne szkice po walidacji, dry run i imporcie z MFA. Partia obejmuje 152 lekcje, 15 projektów oraz 17 filmów. Ukończono produkcję techniczną całej dziesiątki graficznej i 40 ze 100 kursów. Siedem poprzednich archiwów zachowano z potwierdzonymi sumami. Próby fizyczne, prawa, aplikacje docelowe i niezależna recenzja pozostają do wykonania. [Raport partii](docs/DESIGN_STAGE_7C2.md) · [Kategoria graficzna](docs/DESIGN_CATEGORY_REPORT.md) · [Gotowość 40 kursów](docs/LAUNCH_READINESS_FIRST_40.md)

Rozszerzono osobne pobieranie projektów o zweryfikowane formaty graficzne, edytowalne dokumenty i media. Przy niezmienionych limitach przypięto 32 mniejsze paczki do pięciu prywatnych wersji SN-031–SN-035. Zaliczone są lint, typecheck, build, 63 testy Vitest, 12 publicznych Chromium i 28 scenariuszy PostgreSQL/Supabase. Przygotowano wyłącznie dokumentację Etapu 8. Płatności, sprzedaż i publikacja kursów pozostają osobnymi decyzjami. [Prywatne paczki](docs/PROJECT_PACKAGE_DOWNLOADS.md) · [Plan Etapu 8](docs/PAYMENTS_STAGE_8_PLAN.md)

## Etap 7C.1 · Canva, Photoshop, Figma i projektowanie logo · 4 grudnia 2026

Pięć kursów SN-031–SN-035 w wydaniu 0.2.0 trafiło do lokalnego Studia jako prywatne szkice. Partia obejmuje 149 lekcji, 319 stron podręczników, 13 projektów końcowych i 5 krótkich MP4. Potwierdzono integralność sześciu wcześniejszych archiwów. Stan produkcji wynosi 35 ze 100 zapowiedzi. Próby na kontach Canva, Adobe i Figma oraz niezależny odbiór merytoryczny i licencyjny pozostają otwarte. [Raport odbioru](docs/DESIGN_STAGE_7C1.md) · [Gotowość pierwszych 30](docs/LAUNCH_READINESS_FIRST_30.md)

Dodano osobne pobieranie zatwierdzonych paczek projektowych. Mechanizm wiąże paczkę z lekcją i wersją, sprawdza uprawnienia, sumę i rozmiar, wymusza załącznik i rejestruje działania. W lokalnym Studio przypięto paczki SN-011, SN-013 i SN-014 do recenzji. Zaliczone są lint, typecheck, build, 52 testy Vitest, 12 publicznych testów Chromium i 28 scenariuszy Supabase. Sprzedaż nie została uruchomiona. [Procedura i konfiguracja](docs/PROJECT_PACKAGE_DOWNLOADS.md)

## Etap 7B.3 · kreatywne AI, automatyzacja, witryny i aplikacje · 4 grudnia 2026

Pięć prywatnych szkiców w wersji 0.2.0 obejmuje 149 lekcji, 411 kart promptów, 266 stron głównych podręczników i 92 zrzuty Studia. Razem przygotowano 15 kursów AI i 15 Office. Zabezpieczono wcześniejsze archiwa. Każdy nowy kurs przeszedł dry run, import z MFA, powtórzenie paczki i sprawdzenie PDF. Merytoryka, licencje i próby kont dostawców oczekują niezależnej recenzji. [Raport odbioru](docs/AI_STAGE_7B3.md) · [Stan kategorii AI](docs/AI_CATEGORY_REPORT.md)

Uruchomiono trzy automatyzacje, trzy witryny i trzy aplikacje. Dodano filtr diagnostyki z testami. Zaliczone są lint, typecheck, build, 41 testów jednostkowych, 12 testów Chromium i 27 testów Supabase. Sprzedaż nie została uruchomiona.

## Etap 7B.2 · AI w biznesie, marketingu i analizie · 4 grudnia 2026

Pięć prywatnych wydań SN-005, SN-006, SN-007, SN-008 i SN-012 obejmuje 135 lekcji, 387 kart promptów, 242 strony podręczników CLI i 90 zrzutów Chromium. Stan produkcji to 25 ze 100 zapowiedzi. Każda paczka przeszła walidację, dry run, import z MFA i ponowienie z tym samym plikiem. Dotychczasowe ceny i wersje katalogu zachowano. [Raport odbioru](docs/AI_STAGE_7B2.md)

Przywrócono style LMS w podglądzie lekcji Studia. Sprawdzono obliczenia biznesowe, 168 formuł i prywatność wszystkich użytych typów plików. Zaliczone są lint, typecheck, build, 30 testów jednostkowych, 12 testów Chromium i 27 testów integracji Supabase. Rzeczywiste próby produktów AI, testy w Microsoft Excel i niezależna recenzja pozostają przed dopuszczeniem kursów. [Macierz prób](docs/AI_TOOL_TEST_MATRIX.md)

## Etap 7B.1 · Pięć kursów AI · 4 grudnia 2026

SN-001, SN-015, SN-003, SN-002 i SN-004 trafiły kolejno do prywatnych wersji Studia po kontroli materiałów. Łącznie przygotowano 123 lekcje, 224 strony podręczników, 314 oryginalnych kart promptów, 108 pytań quizowych i 296 pytań egzaminacyjnych. Stan produkcji to 20 ze 100 zapowiedzi. Dotychczasowe identyfikatory, slugi, ceny i wcześniejsze wersje zachowano. [Szczegółowy raport produkcji](docs/AI_STAGE_7B1.md)

Sprawdzono sumy trzech archiwów Office oraz poprzednią paczkę próbną ChatGPT. Każde nowe wydanie ma osobny dry run, odbiór importu z MFA, sprawdzenie powtórzenia i kontrolę prywatności w Chromium. W repozytorium zapisano zasady produkcji, aktualizacji i recenzji. Raporty z prób modelowych mają pochodzenie redakcyjne. Funkcje konkretnego konta oraz recenzja ekspercka wymagają potwierdzenia przed dopuszczeniem.

## Etap 7A.3 · Word, PowerPoint, Outlook i Teams · 3 grudnia 2026

Sześć prywatnych wydań w wersji `0.2.0` obejmuje 158 lekcji, sześć projektów i 262 strony PDF. Sprawdzono 32 edytowalne dokumenty DOCX i 19 edytowalnych prezentacji PPTX. Wszystkie paczki przeszły walidację i import z MFA. W katalogu zachowano zapowiedzi i ceny. Łącznie kategoria SN-016–SN-030 zawiera 15 szkiców z 417 lekcjami i 829 stronami. [Raport partii](docs/OFFICE_STAGE_7A3.md) · [Raport kategorii](docs/OFFICE_CATEGORY_REPORT.md)

Generator PDF grupuje krótkie lekcje w rozdziałach i tworzy zbiorczy indeks materiałów. W próbie SN-018 liczba stron spadła z 83 i 84 do 56 na obu środowiskach. Zaliczone są lint, TypeScript, build, 30 testów Vitest, 12 testów publicznych tras i 27 testów Playwright z Supabase. Prywatne archiwum zawiera źródła, wyniki, zrzuty Chromium i wykaz wersji. Kursy oczekują na niezależną recenzję. [Checklista prób w Microsoft Office](docs/MICROSOFT_OFFICE_REVIEW_CHECKLIST.md)

## Etap 7A.2 · Zaawansowany Excel, automatyzacja i Power BI · 3 grudnia 2026

Do lokalnego Studia trafiło pięć prywatnych szkiców w wersji `0.2.0`: Excel zaawansowany (SN-018), Wykresy i wizualizacja danych (SN-021), Power Query (SN-022), VBA od podstaw (SN-023) i Power BI od podstaw (SN-030). Partia obejmuje 149 lekcji i zadań praktycznych, 350 stron PDF A4 oraz pięć projektów z danymi syntetycznymi i rozwiązaniami. Każda wersja ma osobną lekcję próbną, program i ofertę roboczą. Po imporcie z MFA katalog pokazuje dotychczasowe zapowiedzi i ceny.

Kontrola objęła 116 zapisanych wyników formuł, składnię 12 plików M i 23 plików VBA, analizę leksykalną 16 wyrażeń DAX oraz niezależne przeliczenia projektów. Zaliczone są lint, TypeScript, build, 30 testów Vitest, 12 testów scenariuszy publicznych i 26 testów Chromium z lokalnym Supabase. Prywatne wersje oczekują na niezależną recenzję i testy w aplikacjach Microsoft. [Raport produkcji 7A.2](docs/EXCEL_STAGE_7A2.md)

## Etap 7A.1 · Cztery kursy Excel · 3 grudnia 2026

Do lokalnego Studia trafiły cztery prywatne szkice. Excel od podstaw (SN-016, `0.2.3`) przeszedł audyt wszystkich 31 lekcji. Excel średniozaawansowany (SN-017), Formuły i funkcje Excel (SN-019) i Tabele przestawne (SN-020) mają wydania `0.2.1`. Partia zawiera 110 lekcji z ćwiczeniami oraz projekt w każdym kursie. Zweryfikowano dane w 33 skoroszytach i wkład do 217 stron podręczników. Wszystkie wydania oczekują na niezależną recenzję, w tym test w desktopowym Excelu. W katalogu są cztery zapowiedzi z dotychczasowymi cenami. [Raport produkcji kursów Excel](docs/EXCEL_STAGE_7A1.md)

Studio udostępnia przenoszenie lekcji wraz z materiałami i historią w obrębie prywatnego wydania, generatory XLSX, CSV, DOCX i PPTX, zatwierdzenie partii importu z MFA oraz raport produkcji według kategorii. Osobny obraz workera działa pod użytkownikiem `node`. Worker wznowił zadanie po wygaśnięciu dzierżawy i wygenerował podręczniki. Strona importu pokazuje ostatni sygnał, a zapytanie operatorskie podaje metryki kolejki bez danych kursu. [Instrukcja workera](docs/CONTENT_WORKER.md)

Kontrola objęła lint, TypeScript, build Next.js, 30 testów Vitest, 12 testów Chromium i 26 testów integracji Supabase. Przygotowano prywatne archiwum odbiorcze z kopiami Etapu 6 oraz materiałami i zrzutami czterech wydań. [Zrzut demonstracyjny](docs/screenshots/stage-7a.1/)

## Etap 6 · Kursavio Studio · 3 grudnia 2026

Studio rozszerza administrację i LMS o pulpit produkcji, tablicę, kreator szkicu, program, zadania, źródła, recenzję, 33 typy bloków oraz siedem mechanik ćwiczeń. Edytor zapisuje szkic z kontrolą rewizji, obsługuje podgląd w trzech szerokościach i przywraca treści jako kolejną rewizję. Zmiana kolejności lekcji w module zachowuje ich klucze. Materiały i banki pozostają prywatne. Produkcyjna publikacja nadal wymaga niezależnej akceptacji i przejścia bramki gotowości.

Cztery migracje dodają wersjonowanie Studia, kolejkę, import i ochronę publikacji. Import obsługuje do 12 ZIP naraz, osobny raport i osobne potwierdzenie MFA dla każdej paczki. Worker sprawdza sumę zatwierdzonego pliku, waliduje strukturę, rezerwuje miejsca w Storage i zapisuje kurs w jednej transakcji. CLI tworzy XLSX, CSV, DOCX, PPTX oraz PDF. Generator PDF w Studiu korzysta z osobnego workera i prywatnego Storage. Instrukcje są w [opisie Studia](docs/COURSE_STUDIO.md) i [instrukcji importu](docs/COURSE_IMPORT.md).

W lokalnym Supabase umieszczono prywatny kurs Excel od podstaw (`SN-016`, wersja `0.2.1`) i dwulekcyjną paczkę ChatGPT od podstaw (`SN-001`, wersja `0.2.0`). Excel obejmuje 7 modułów, 31 lekcji, 31 samodzielnych zadań i 31 ćwiczeń interaktywnych, 8 plików XLSX, 5 oryginalnych ilustracji, 31 pytań quizowych oraz 62 pytania egzaminacyjne. Konfiguracja egzaminu losuje 25 pytań z progiem 80%. A4 ma 58 stron i odnośniki. Zweryfikowano wszystkie strony z tekstem, obrazy, odnośniki wewnętrzne, osiem struktur XLSX i niezależnie obliczone wyniki formuł. Oferty pozostały zapowiedziami w cenie 29,99 zł. Paczki, podręcznik i klucze przechowywane są poza repozytorium.

Kontrola obejmuje lint, TypeScript, build Next.js, Vitest, Chromium i 19 migracji na czystej bazie. [Zrzuty z Chromium](docs/screenshots/stage-6/) dokumentują 28 widoków, w tym tryb ciemny oraz wersję mobilną. Pulpit, edytor i program sprawdzono od 320 do 1920 px. Potwierdzono ponowne przejęcie zadania po wygaśnięciu dzierżawy.

Próba obciążeniowa w wycofanej transakcji objęła 180 szkiców, 4500 lekcji, 5400 pytań, 900 rekordów materiałów i 180 zadań. Strona listy z filtrem trwała 22–27 ms, jakość przykładowego programu około 13 ms, a odczyt kolejki około 4 ms na lokalnej bazie. To pomiar zapytań, bez uploadu 900 plików i bez pomiaru ruchu sieciowego.

W środowisku testowym potwierdzono PostgreSQL, Auth, PostgREST, Storage, niezależny proces worker i produkcyjny kontener aplikacji. Budowę osobnego obrazu workera przerwał brak miejsca w magazynie Dockera. Wersję Excela sprawdzono w Open XML i obliczeniach porównawczych. Dostęp do Microsoft Support z tego środowiska był ograniczony, więc daty weryfikacji źródeł zostają do uzupełnienia w recenzji. Produkcyjne płatności i publikacja kursów pozostają poza wdrożeniem.

[Plan produkcji](docs/COURSE_PRODUCTION_PLAN.md) zawiera karty wszystkich 100 zapowiedzi. Dalej wymagane są produkcyjna konfiguracja workera i monitoringu, recenzja ekspercka przed publikacją oraz dłuższe próby z rzeczywistymi obiektami Storage. Przenoszenie lekcji między modułami, interaktywne generatory plików Office w administracji i zbiorcze zatwierdzanie raportów wymagają dalszej pracy.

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
