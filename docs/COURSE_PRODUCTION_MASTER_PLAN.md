# Kursavio · Plan produkcji 100 kursów

Etap 7R.0 przygotowano na `main` od `d5619e57cf84fdd8249e8b9191158126f9791b07`. Nowa kolejność to lokalne wydania kursów, pełny odbiór platformy i dopiero potem instalacja na VPS. Istniejące LMS, Studio, egzaminy, certyfikaty, administracja, sprzedaż testowa, marketing, SEO oraz wygląd strony pozostają częścią zakresu odbioru. Identyfikatory, nazwy, slugi, ceny, okładki i skład ofert wynikają z katalogu. Zmiana nazwy lub ceny wymaga uzasadnienia i zgody właściciela. [Katalog](../src/data/catalog.ts) · [Plan platformy](ROADMAP.md)

W zakresie jest **100 zapowiedzi**. Lokalna baza zawiera 100 wersji `0.1.0` i 2000 pozycji programu bez gotowej treści do nauki dla tych wydań. Raporty Etapów 7A–7C dokumentują 40 dawnych szkiców. W dostępnym środowisku czeka na odzyskanie **8 oryginalnych archiwów, 40 wersji prywatnych i 2 paczki QA**. Rejestr wskazuje osobno stan bieżący, historyczny punkt odniesienia i plan dla każdego ID. Bezpłatna lekcja `SN-101` wchodzi do testów regresji. [Audyt wszystkich pozycji](COURSE_PRODUCTION_TRACKER.md) · [Odzyskiwanie archiwów](PRIVATE_ARCHIVE_RECOVERY.md)

## Przygotowanie i wydawanie

1. Dla każdej pozycji zatwierdź kartę celów, liczbę i tematykę lekcji, tryb oceniania, środowisko narzędziowe oraz dowody praw. Wskaż role autora, niezależnego recenzenta, operatora Studia i osoby odbierającej kopię. Recenzent ocenia próbkę składu PDF oraz jedno pełne zadanie przed rozwinięciem wydania.
2. Po odzyskaniu oryginalnej paczki zweryfikuj jej manifest, wersję, prawa i stan recenzji. Przyjmij potwierdzony materiał po kontroli aktualności. Gdy oryginału brakuje, plan obejmuje własne wydanie przygotowane na podstawie publicznej karty i założeń jakościowych. Zapisz pochodzenie i odrębną wersję, zachowując możliwość przyjęcia historycznego wydania w przyszłości.
3. Przejdź wszystkie bramki jakości, zapisz korekty i przygotuj pięć kompletów wydań do odbioru lokalnego. Operator importuje prywatne szkice z MFA, sprawdza naukę i uprawnienia. Właściciel potwierdza odtworzenie i dwie niezależne kopie danej partii. Dopiero wtedy zaczyna się następna partia. [Standard jakości](COURSE_QUALITY_STANDARD.md) · [Polityka kopii](COURSE_BACKUP_POLICY.md)

## Harmonogram 20 partii

Każdy wiersz to oddzielne okno produkcyjne pięciu kursów. Czytaj kursy od lewej do prawej. Wejście do następnego okna wymaga potwierdzenia pełnego odbioru i trwałej kopii obecnej partii. Terminy kalendarzowe ustalić po pomiarze pracy w partii 01 i potwierdzeniu dostępności recenzentów oraz narzędzi. W ramach okna kolejność prac to karta programu i próbka → treść i pliki → recenzja → Studio i LMS → odtworzenie i pokwitowanie kopii.

| Partia | Temat | Kursy w kolejności realizacji | Kamień odbioru |
| --- | --- | --- | --- |
| 01 | Podstawy Excela, AI i Canvy | SN-016 Excel od podstaw → SN-001 ChatGPT od podstaw → SN-031 Canva od podstaw → SN-015 Bezpieczne korzystanie ze sztucznej inteligencji → SN-019 Formuły i funkcje Excel | Najpierw tabele, sprawdzanie odpowiedzi oraz skład grafiki. Reguły prywatności AI i praktyczne formuły domykają partię. |
| 02 | Raporty, prompty i kreacje | SN-017 Excel średniozaawansowany → SN-020 Tabele przestawne → SN-003 Sztuka tworzenia skutecznych promptów → SN-032 Canva dla zaawansowanych → SN-036 Tworzenie grafik reklamowych | Zamknięcie składu pakietu Canva i grafika. Odbiór tabel przestawnych i pracy z wariantami projektu. |
| 03 | Zaawansowany Excel i weryfikacja AI | SN-021 Wykresy i wizualizacja danych → SN-018 Excel zaawansowany → SN-022 Power Query → SN-012 Excel i sztuczna inteligencja → SN-002 ChatGPT dla zaawansowanych | Zamknięcie składu ścieżki Specjalista Microsoft Excel i pakietu AI i ChatGPT. Test tablic dynamicznych, Power Query i niezależnej kontroli rachunków. |
| 04 | Automatyzacja i AI w firmie | SN-023 VBA od podstaw → SN-030 Power BI od podstaw → SN-004 AI w pracy biurowej → SN-005 AI w marketingu → SN-006 AI dla przedsiębiorców | Próby VBA i DAX w docelowych narzędziach. Odbiór obiegu biurowego, kreacji i pilotażu w firmie bez wysyłek. |
| 05 | Modele, obraz, wideo i przepływy AI | SN-007 Google Gemini od podstaw → SN-008 Claude AI od podstaw → SN-009 Tworzenie grafik za pomocą AI → SN-010 Tworzenie materiałów wideo z AI → SN-011 Automatyzacja pracy z AI | Zamknięcie składu ścieżki Specjalista AI. Osobna próba Gemini, Claude, mediów i działania automatyzacji na danych syntetycznych. |
| 06 | Grafika, marka i fotografia | SN-033 Photoshop od podstaw → SN-034 Figma od podstaw → SN-035 Projektowanie logo → SN-037 Identyfikacja wizualna marki → SN-038 Fotografia produktowa | Zamknięcie składu ścieżki Grafik komputerowy. Próba edycji źródeł i zgodności licencji. |
| 07 | Montaż, publikacje i dokumenty | SN-039 CapCut od podstaw → SN-040 Projektowanie e-booków → SN-024 Microsoft Word od podstaw → SN-025 Microsoft Word zaawansowany → SN-026 PowerPoint od podstaw | Odbiór rzeczywistej osi montażowej oraz źródeł e-booka, Worda i pierwszej prezentacji. |
| 08 | Prezentacje, współpraca i podstawa biura | SN-027 Profesjonalne prezentacje PowerPoint → SN-028 Microsoft Outlook → SN-029 Microsoft Teams → SN-061 Pracownik biurowy od podstaw → SN-064 Korespondencja biznesowa | Sprawdzenie ustawień Office na właściwym koncie testowym. Wspólny przypadek dokumentów i korespondencji do późniejszej ścieżki biurowej. |
| 09 | Sekretariat, spotkania i obieg | SN-062 Profesjonalna obsługa sekretariatu → SN-065 Organizacja spotkań → SN-068 Efektywna praca zdalna → SN-067 Podstawy RODO → SN-063 Elektroniczny obieg dokumentów | Zamknięcie składu ścieżki Specjalista pracy biurowej. Ekspert sprawdza prawo i ochronę danych przed przejściem do projektu obiegu. |
| 10 | Retencja, raporty i social media | SN-066 Archiwizacja dokumentów → SN-069 Profesjonalna obsługa klienta → SN-070 Raportowanie i analiza danych biurowych → SN-043 Marketing na Instagramie → SN-044 Marketing na TikToku | Zamknięcie składu pakietu Excel i praca biurowa. Sprawdzenie retencji, dostępu i porównania raportów. |
| 11 | Treść, widoczność i pomiar | SN-045 YouTube dla początkujących → SN-046 SEO od podstaw → SN-047 Copywriting → SN-049 Content marketing → SN-050 Analityka internetowa | Zamknięcie składu ścieżki Social Media Manager. Audyt przykładowego serwisu z potwierdzonymi definicjami metryk. |
| 12 | Kampanie testowe i podstawy WWW | SN-041 Facebook Ads → SN-042 Google Ads → SN-048 E-mail marketing → SN-071 HTML od podstaw → SN-072 CSS od podstaw | Zamknięcie składu pakietu Marketing internetowy i ścieżki Specjalista marketingu internetowego. Próby na danych testowych i lokalnych stronach. |
| 13 | Interakcje, hosting lokalny i CMS | SN-073 JavaScript od podstaw → SN-076 Hosting i domeny internetowe → SN-074 WordPress od podstaw → SN-075 Elementor od podstaw → SN-055 Shopify od podstaw | Zamknięcie składu pakietu Tworzenie stron internetowych i ścieżki Twórca stron internetowych. Projekty WWW i sklep demonstracyjny. |
| 14 | Dane, bezpieczeństwo i aplikacje | SN-078 PHP od podstaw → SN-079 MySQL od podstaw → SN-080 Bezpieczeństwo stron internetowych → SN-013 Tworzenie stron internetowych z AI → SN-014 Tworzenie aplikacji z Codexem | Odbiór walidacji wejścia, ról, odtwarzania i funkcji lokalnych projektów. Przegląd kodu przygotowanego z AI. |
| 15 | Oferty i obsługa w e-commerce | SN-051 Sprzedaż na Allegro → SN-052 Skuteczna sprzedaż na OLX → SN-054 Sprzedaż na Etsy → SN-058 Tworzenie skutecznych opisów produktów → SN-059 Obsługa klienta w e-commerce | Wspólny syntetyczny asortyment, niezależne ćwiczenia, poprawne opisy i obsługa spraw. |
| 16 | Sklepy, logistyka i rentowność | SN-053 Sprzedaż na Amazon → SN-056 WooCommerce od podstaw → SN-057 Dropshipping – podstawy i ryzyka → SN-060 Analiza rentowności sprzedaży → SN-077 Tworzenie sklepów internetowych | Zamknięcie składu pakietu E-commerce i ścieżki Specjalista e-commerce. Testy kosztów oraz zamówień w laboratorium. |
| 17 | Formalności i finanse firmy | SN-081 Zakładanie działalności gospodarczej → SN-082 Tworzenie biznesplanu → SN-083 Podstawy księgowości → SN-084 Podstawy fakturowania → SN-085 Zarządzanie kosztami firmy | Ekspert sprawdza datę obowiązywania i ograniczenia przykładów. Arkusze uzgadniają dokumenty i koszty ze źródłem. |
| 18 | Sprzedaż, marka i organizacja | SN-087 Techniki sprzedaży → SN-086 Negocjacje biznesowe → SN-090 Budowanie marki → SN-088 Zarządzanie zespołem → SN-089 Zarządzanie projektami | Ocena rozmów według rubryk oraz projekty zespołu i planu z ryzykami. |
| 19 | Komunikacja i skuteczność osobista | SN-091 Zarządzanie czasem → SN-092 Skuteczna komunikacja → SN-093 Wystąpienia publiczne → SN-094 Produktywność osobista → SN-095 Wyznaczanie i realizacja celów | Samoobserwacja z bezpiecznymi danymi testowymi, ocena próby i powtarzalność instrukcji. |
| 20 | Kariera i praca na własny rachunek | SN-096 Tworzenie profesjonalnego CV → SN-097 Rozmowa kwalifikacyjna → SN-098 LinkedIn i budowanie marki zawodowej → SN-099 Skuteczne poszukiwanie pracy → SN-100 Freelancing od podstaw | Odbiór ścieżki od oferty do portfolio. Po potwierdzeniu 20. kopii przejście do całościowego przebiegu platformy. |

Kursy w partii muszą mieć uwzględnione poprzedniki poniżej. Warianty biznesowe i przypadki z pakietów mogą używać spójnych danych wejściowych. Każdy kurs ma osobny cel, projekt i pytania. Katalog zachowuje kolejność nauki ścieżki nawet wtedy, gdy komponenty powstają w innej kolejności. Kursy pominięte w tabeli zależności mają niezależną kartę startową z wymaganiami narzędziowymi.

| Partia | Kurs ← poprzedniki produkcyjne |
| --- | --- |
| 01 | SN-015 ← SN-001 · SN-019 ← SN-016 |
| 02 | SN-017 ← SN-016 · SN-020 ← SN-017, SN-019 · SN-003 ← SN-001 · SN-032 ← SN-031 · SN-036 ← SN-031, SN-032 |
| 03 | SN-021 ← SN-020 · SN-018 ← SN-017, SN-019, SN-021 · SN-022 ← SN-017 · SN-012 ← SN-015, SN-016, SN-019 · SN-002 ← SN-001, SN-003 |
| 04 | SN-023 ← SN-017, SN-022 · SN-030 ← SN-022 · SN-005 ← SN-004, SN-015 · SN-006 ← SN-004, SN-015 |
| 05 | SN-009 ← SN-001 · SN-010 ← SN-001, SN-009 · SN-011 ← SN-003, SN-015 |
| 06 | SN-033 ← SN-031 · SN-034 ← SN-031 · SN-035 ← SN-031 · SN-037 ← SN-031, SN-035 |
| 07 | SN-039 ← SN-038 · SN-040 ← SN-037 · SN-025 ← SN-024 |
| 08 | SN-027 ← SN-026 · SN-064 ← SN-061 |
| 09 | SN-062 ← SN-061, SN-064 · SN-065 ← SN-062, SN-064 · SN-067 ← SN-064 · SN-063 ← SN-064, SN-067 |
| 10 | SN-066 ← SN-064, SN-067 · SN-070 ← SN-020, SN-068 · SN-044 ← SN-043 |
| 11 | SN-045 ← SN-043 · SN-049 ← SN-043, SN-046, SN-047 · SN-050 ← SN-046 |
| 12 | SN-041 ← SN-043, SN-050 · SN-042 ← SN-043, SN-046, SN-050 · SN-048 ← SN-046, SN-047, SN-067 · SN-072 ← SN-071 |
| 13 | SN-073 ← SN-072 · SN-074 ← SN-076 · SN-075 ← SN-074 |
| 14 | SN-080 ← SN-074, SN-076, SN-078 · SN-013 ← SN-015, SN-071, SN-072 · SN-014 ← SN-015, SN-073 |
| 15 | SN-059 ← SN-069 |
| 16 | SN-053 ← SN-051 · SN-056 ← SN-055, SN-074 · SN-057 ← SN-058 · SN-060 ← SN-019, SN-051, SN-058 · SN-077 ← SN-056, SN-059, SN-074 |
| 17 | SN-083 ← SN-081 · SN-084 ← SN-081, SN-083 · SN-085 ← SN-081, SN-082, SN-083 |
| 18 | SN-086 ← SN-087 · SN-088 ← SN-090 · SN-089 ← SN-090 |
| 19 | SN-093 ← SN-092 · SN-094 ← SN-091 · SN-095 ← SN-091 |
| 20 | SN-097 ← SN-096 · SN-098 ← SN-096 · SN-099 ← SN-096, SN-097, SN-098 · SN-100 ← SN-081, SN-087, SN-099 |

## Pakiety i ścieżki

Tabela odtwarza obecny skład i kolejność nauki. „Ostatnia partia” oznacza moment dostępności ostatniego komponentu do wewnętrznego testu powiązań, po pozytywnym odbiorze wszystkich jego kursów. Odbiór obejmuje zakres przyznanych uprawnień, wznawianie ścieżki i test Premium zgodnie z jego regułami. [Źródło składu](../src/data/offers.ts)

| Typ | Nazwa | Kursy w kolejności nauki | Ostatnia partia |
| --- | --- | --- | --- |
| Pakiet | AI i ChatGPT | SN-001 → SN-002 → SN-003 → SN-015 | 03 |
| Pakiet | Excel i praca biurowa | SN-016 → SN-019 → SN-020 → SN-070 | 10 |
| Pakiet | Canva i grafika | SN-031 → SN-032 → SN-036 | 02 |
| Pakiet | Marketing internetowy | SN-046 → SN-047 → SN-048 → SN-049 | 12 |
| Pakiet | E-commerce | SN-051 → SN-058 → SN-059 → SN-060 | 16 |
| Pakiet | Tworzenie stron internetowych | SN-071 → SN-072 → SN-073 | 13 |
| Ścieżka | Specjalista AI | SN-001 → SN-003 → SN-011 → SN-015 | 05 |
| Ścieżka | Specjalista Microsoft Excel | SN-016 → SN-017 → SN-018 → SN-019 → SN-020 | 03 |
| Ścieżka | Specjalista pracy biurowej | SN-061 → SN-062 → SN-064 → SN-065 | 09 |
| Ścieżka | Social Media Manager | SN-043 → SN-044 → SN-045 → SN-049 | 11 |
| Ścieżka | Specjalista e-commerce | SN-051 → SN-056 → SN-059 → SN-060 | 16 |
| Ścieżka | Grafik komputerowy | SN-031 → SN-033 → SN-035 → SN-037 → SN-038 | 06 |
| Ścieżka | Twórca stron internetowych | SN-071 → SN-072 → SN-073 → SN-076 | 13 |
| Ścieżka | Specjalista marketingu internetowego | SN-041 → SN-042 → SN-046 → SN-049 → SN-050 | 12 |

## Pełny odbiór lokalny po produkcji

- Katalog, grafiki, nawigacja, SEO, blog, wyszukiwanie, ceny i podglądy na komputerze i telefonie. Porównanie katalogu z listą zatwierdzonych wydań. Potwierdzenie `noindex` na roboczej instalacji.
- Auth, profile, MFA, role i prywatne widoki. Sprawdzenie uprawnień gościa, kursanta z dostępem, po jego cofnięciu, autora i recenzenta w bazie oraz w przeglądarce.
- Studio, pełny zestaw ZIP, rejestr wersji, rollback, import i generowanie przez worker. Dla 100 kursów zachowaj dowody odbioru przez LMS, ochronę plików, ocenianie, historię postępu oraz certyfikat, jeśli wynika z programu.
- Pakiety, ścieżki, Premium, checkout, marketing i pomiary. Lokalnie potwierdź zasady ofert, anulowanie, ponowienie, zwroty, zgodność zgód i pocztę do Mailpit. Gateway, HotPay offline i Finance mają 21 odrębnych prób w izolacji. Odbiór obejmuje zdarzenia syntetyczne, bez uruchamiania sprzedaży, rzeczywistych płatności, indeksowania lub kampanii.
- Zabezpieczenie ostatniej partii, odtworzenie całej aplikacji i danych na oddzielnym lokalnym środowisku, pełne testy pod obciążeniem oraz kontrola braków i regresji. Docelową instalację VPS, domenę, TLS i dostawcę SMTP rozpatrzyć po tym odbiorze. [Gotowość wydania](RELEASE_READINESS.md) · [Otwarte bramki 12B](STAGE_12B_REPORT.md)

## Gotowość do partii 01

Pierwsza partia czeka na zamknięcie bramki kopii 7R.1. Przed rozpoczęciem SN-016 właściciel potwierdza pobranie na własne urządzenie, trwały magazyn i odczyt drugiej kopii. Próba na publicznym certyfikacie właściciela potwierdzi możliwość odtworzenia poza Cloud. [Wynik bramki 7R.1](COURSE_STAGE_7R1_REPORT.md)

Kolejność partii jest zatwierdzona. Obejmuje Excel od podstaw (SN-016), ChatGPT od podstaw (SN-001), Canva od podstaw (SN-031), Bezpieczne korzystanie ze sztucznej inteligencji (SN-015) oraz Formuły i funkcje Excel (SN-019).

| Obszar | Stan po 7R.0 |
| --- | --- |
| Audyt i plan | 100 z 100 kursów, 20 partii po pięć, 109 sprawdzonych zależności oraz pełny skład 6 pakietów i 8 ścieżek. Wszystkie cele, ceny i nazwy pochodzą z bieżącego katalogu. |
| Jakość | Gotowe kryteria automatyczne i manualne. Dla pierwszej partii trzeba potwierdzić wersje Excela, ChatGPT i Canvy oraz niezależną recenzję. W tym etapie badano próbkę, bez rozpoczęcia partii. |
| Eksport | Kompletna próbka syntetyczna przechodzi dry run, szyfrowanie, pobranie przez Chromium i odtworzenie. Przeszedł test odrzucenia naruszonej kopii. |
| Trwały magazyn | Przed pracą nad partią właściciel potwierdza dostęp do kontrolowanego przez siebie miejsca, przekazuje certyfikat publiczny i potwierdza możliwość niezależnego pobrania. Po odtworzeniu partii 01 zapisuje dowód obu kopii przed startem 02. |
| Regresja | Przeszły ESLint, TypeScript, build Next.js i 146 testów Vitest. W Chromium przeszło 12 testów publicznych oraz 8 prób na rzeczywistym lokalnym Supabase i w Studio. Zakres obejmował MFA, uprawnienia, egzamin, LMS, prywatne pliki, rewizje, walidację importu i generowanie materiałów. To kontrole wybrane do planowania. Całościowy odbiór platformy i produkcyjnych wydań jest kolejnym etapem. |
| Blokery wcześniejszych etapów | Pozostają otwarte oryginalne wersje i archiwa, 21 testów płatniczych, pełna próba obciążeniowa, całe odtwarzanie na odrębnej instalacji oraz odbiór VPS, poczty, domeny i produkcji. |

Rewizję 7R.0 podaje `git log -1 --format=%H -- docs/COURSE_PRODUCTION_MASTER_PLAN.md`. [Rejestr kursów](COURSE_PRODUCTION_TRACKER.md) · [Standard jakości](COURSE_QUALITY_STANDARD.md) · [Próba przekazania](COURSE_BACKUP_POLICY.md#wynik-próby-syntetycznej-7r0)
