# Kursavio · Produkcja zaawansowanego Excela i analizy danych

Raport partii 7A.2. Prywatne szkice zawierają treść do niezależnej recenzji. Zarchiwizowane wydania Etapu 7A.1 przeszły kontrolę SHA-256, wraz z archiwum materiałów Etapu 6. Obie partie mają odrębne katalogi odbiorcze.

| Kurs                                   | Wersja | Moduły | Lekcje | PDF A4 | Ilustracje | Pliki praktyczne | Ćwiczenia w lekcjach | Quiz | Bank końcowy |    Czas |     Cena | Walidacja, import i recenzja                                         |
| -------------------------------------- | ------ | -----: | -----: | -----: | ---------: | ---------------: | -------------------: | ---: | -----------: | ------: | -------: | -------------------------------------------------------------------- |
| SN-018 · Excel zaawansowany            | 0.2.0  |      8 |     35 |     83 |          9 |               14 |                   35 |   24 |           78 | 832 min | 49,99 zł | Walidacja i import z MFA zaliczone. Oczekuje na niezależną recenzję. |
| SN-021 · Wykresy i wizualizacja danych | 0.2.0  |      6 |     25 |     67 |         16 |               11 |                   25 |   18 |           51 | 507 min | 39,99 zł | Walidacja i import z MFA zaliczone. Oczekuje na niezależną recenzję. |
| SN-022 · Power Query                   | 0.2.0  |      8 |     29 |     64 |          7 |               32 |                   29 |   24 |           60 | 632 min | 39,99 zł | Walidacja i import z MFA zaliczone. Oczekuje na niezależną recenzję. |
| SN-023 · VBA od podstaw                | 0.2.0  |      7 |     28 |     65 |          6 |               28 |                   28 |   21 |           60 | 583 min | 29,99 zł | Walidacja i import z MFA zaliczone. Oczekuje na niezależną recenzję. |
| SN-030 · Power BI od podstaw           | 0.2.0  |      8 |     32 |     71 |          7 |               11 |                   32 |   24 |           70 | 694 min | 39,99 zł | Walidacja i import z MFA zaliczone. Oczekuje na niezależną recenzję. |

## SN-018 · Excel zaawansowany

Próbna lekcja „Kontrola wejścia i kryterium odbioru” wykrywa utratę dwóch kompensujących korekt przy zgodnej sumie 165 zł. Model finansowo-sprzedażowy Serwisu Północ uzgadnia bazowe 51 600 zł sprzedaży i 7 600 zł wyniku z wykonaniem 50 250 zł i 5 632 zł. Kontrola odtworzyła most −1 968 zł, próg 29 pełnych koszyków oraz scenariusze 11 440 zł i −100 zł. Zmiana kosztu jednostkowego audytu o 5 zł obniża wynik wykonania o 165 zł. Dane i firma są syntetyczne. Sprawdzono strukturę 12 XLSX i 116 wyników z pamięci podręcznej formuł, w tym 8 zapisów tablic dynamicznych. Egzamin szkicu losuje 28 pozycji przy progu 80%. PDF z archiwum ma 83 strony A4, a próba generowania PDF w kontenerze workera dała 84 strony. W Chromium sprawdzono podgląd szkicu na komputerze i telefonie oraz odmowę dla studenta i osoby niezalogowanej.

Przed dopuszczeniem przelicz w polskim Excelu formuły tablicowe, LET i LAMBDA oraz porównaj z wersją bez rozszerzeń. Otwórz narzędzia Tabela danych, Szukanie wyniku i Solver oraz powtórz próbę alokacji. Źródła Microsoft Support i Microsoft Learn zapisałem bez daty merytorycznego sprawdzenia. Proxy tego środowiska zwróciło 403. Program i zestaw prób wskazują różnice funkcji i lokalizacji wymagające potwierdzenia dla zainstalowanych wersji.

## SN-021 · Wykresy i wizualizacja danych

Lekcja próbna „Zera i uczciwe porównanie” pokazuje te same 94 i 98 tys. PLN z osią od zera oraz przyciętą do 90 tys. PLN. Sprawdzono osiem plików XLSX i 13 zapisanych obiektów wykresów. Podręcznik wykorzystuje te same syntetyczne dane do porównań wykresów. Wszystkie 16 ilustracji jest autorskich. W projekcie 90 zamówień uzgodniono trzy regiony i miesiące. Maj daje 34 200 zł sprzedaży i 33 500 zł planu, odchylenie +700 zł. Zachód odpowiada za −250 zł. Czerwiec daje 36 500, 36 000 i +500 zł. Do recenzji pozostaje fizyczne przełączenie filtra, edycja wykresów, odczyt eksportu w polskim Excelu oraz sprawdzenie histogramu i wodospadu w docelowej wersji. Kurs stosuje podstawy tabel i filtrów, bez zależności od VBA.

## SN-022 · Power Query

Lekcja próbna lokalizuje błędną ilość w konkretnym pliku i numerze wiersza. Projekt obejmuje 12 odrębnych źródeł. Niezależnie, za pomocą SQLite, uzgodniono 144 surowe wiersze minus 12 technicznie pustych, 5 błędnych i 12 duplikatów. Pozostało 115 rekordów, 12 bez opisu produktu i 36 grup miesiąc–region. Sprzedaż netto wynosi 48 012,75 zł, w tym −5 407,75 zł zwrotów. Sprawdzono wartości wszystkich grup, położenie odrzuconych rekordów, różnicę między UTF-8 i Windows-1250 oraz przypadek zmienionego schematu. Microsoft Power Query Parser 6.0.0 sprawdził składnię wszystkich 12 plików M. W docelowej recenzji odtwórz wszystkie zapytania 01–10 w Power Query, podłącz lokalny folder i podaj ustawienia prywatności. Sprawdź wykrycie zmienionego schematu i zduplikowanego słownika, ustawienia kultury, wykrycie błędu daty oraz odświeżenie. XLSX prezentuje wzorce statyczne. VBA jest zbędne.

## SN-023 · VBA od podstaw

Lekcja próbna „Application, Workbook i Worksheet” ćwiczy wskazywanie właściwego skoroszytu. Projekt buduje raport na kopii pliku, rejestruje błędy i odtwarza ustawienia Excela po zakończeniu. Składnię 23 plików z kodem sprawdzono parserem ANTLR z gramatyką VB6. Niezależne obliczenia potwierdziły w źródle 13 wierszy, w tym osiem poprawnych, cztery błędne i jeden anulowany. Raport daje 1 462 zł netto. Dodatkowa sprzedaż 90 zł zmienia wynik na 1 552 zł. Materiały zawierają trzy pliki XLSX i osobne pliki z kodem do wklejenia w edytorze VBA. Pakiet wymaga utworzenia kopii XLSM na stanowisku recenzenta.

W desktopowym Excelu skompiluj projekt w edytorze VBA. Powtórz próbę ze zmienionym nagłówkiem, pustym źródłem, chronionym arkuszem i dwukrotnym uruchomieniem. Sprawdź rozdzielenie danych i logu, zdarzenie arkusza, zakresy oraz przywrócenie ustawień aplikacji po błędzie. Oficjalne opisy Worksheet.Range, Range.Value2 i Application.ScreenUpdating były dostępne w źródłach Microsoft na GitHubie.

## SN-030 · Power BI od podstaw

Lekcja próbna „Model gwiazdy i klucze” sprawdza stronę relacji i duplikaty kluczy. Projekt łączy 4 320 pozycji w 1 440 dokumentach oraz wymiary dat, produktów, klientów i regionów. SQLite potwierdził 120 agregatów, brak osieroconych kluczy oraz zgodność danych źródłowych CSV i XLSX. W maju 2026 sprzedaż netto wynosi 54 455,64 zł, koszt 28 146,36 zł, a marża 26 309,28 zł. W porównaniu z majem 2025 sprzedaż spadła o 1 482 zł. Wynik YTD to 275 076,60 zł, a kontrolny odczyt dla roli Północ wynosi 17 243,10 zł. DAXLexer z projektu Tabular Editor sprawdził zapis leksykalny 14 miar, jednej kolumny i wyrażenia roli. Kontrola objęła również nawiasy, nazwy funkcji, pól i zależności.

Pakiet zawiera instrukcję odtworzenia raportu, dane, model, kod, schemat i oczekiwane wyniki. Plik PBIX powstanie po wykonaniu instrukcji na Windows z Power BI Desktop. Sprawdź miary DAX, kalendarz, filtrowanie raportu i role w mechanizmie „Wyświetl jako”. Przed ćwiczeniami w Power BI Service sprawdź aktualne uprawnienia, licencję, zakres Workspaces i warunki bezpiecznego udostępniania.

## Porównanie dziewięciu kursów

Sprawdzono 36 par w korpusie liczącym 259 tytułów lekcji, 928 fragmentów i 793 pytania. W parach nie powtórzyły się znormalizowane tytuły ani analizowane fragmenty. Najwyższe podobieństwo językowe fragmentów (Jaccard dla trójek słów) to 0,125 dla zadania ze średniego i zaawansowanego Excela. W pytaniach Etapu 7A.1 istnieje jeden wspólny trzon o dokumentacji rozwiązania, który daje sześć par. Żadne pytanie pięciu nowych kursów nie powtarza dosłownie pytania innego kursu. Wcześniejsze wydania zachowano, a wspólny trzon wskazano do rozróżnienia podczas ich kolejnej recenzji.

SN-016 uczy organizacji danych i podstawowego skoroszytu. SN-017 rozwija codzienny raport i kontrolę zakresów. SN-019 ćwiczy wybór, składanie i diagnostykę formuł. SN-020 koncentruje się na agregacji w tabelach przestawnych. SN-018 tworzy dynamiczny model rentowności i scenariusze. SN-021 projektuje czytelne wykresy i dashboard. SN-022 dokumentuje pobieranie, jakość i odświeżanie danych. SN-023 automatyzuje lokalną obsługę skoroszytu. SN-030 łączy model relacyjny, miary i role. Cztery propozycje pakietów korzystają z tych celów jako kryteriów kolejności.

| Propozycja                             | Kolejność                                                      | Cel i wymagania                                                                                                                           |
| -------------------------------------- | -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Kompletny Excel                        | SN-016 → SN-017 → SN-019 → SN-020 → SN-021 → SN-018            | Od struktury arkusza do modelu scenariuszowego. Do ostatniego kursu desktopowy Excel z tablicami dynamicznymi, LET i LAMBDA.              |
| Excel dla analityka danych             | SN-017 → SN-019 → SN-022 → SN-020 → SN-021, opcjonalnie SN-018 | Zebrać dane, sprawdzić jakość, agregować i przedstawić wynik. Podstawy Excela oraz Power Query z obsługą źródeł folderowych.              |
| Automatyzacja pracy w Excelu           | SN-016 lub SN-017 → SN-022 → SN-023, opcjonalnie SN-018        | Odświeżać dane, a osobno automatyzować lokalny raport. Do części VBA potrzeba desktopowego Excela z autoryzowanym dostępem do makr.       |
| Analiza danych i Business Intelligence | SN-017 w razie potrzeby → SN-022 → SN-030 → opcjonalnie SN-021 | Zbudować odtwarzalny model i raport zarządczy. Wymagane Power BI Desktop na Windows, w części serwisowej właściwe uprawnienia i licencja. |

Propozycje są robocze i nie zmieniają istniejących pakietów ani cennika.

## Kontrola aplikacji i publikacji

Wszystkie pięć ZIP przeszło lokalną walidację, dry run i import do prywatnych wersji z MFA. Ponowna alokacja tej samej paczki przed i po imporcie zwracała to samo zadanie. Worker przetworzył wszystkie podręczniki. Pula końcowa w szkicu losuje odpowiednio 28, 25, 25, 25 i 28 pytań przy progu 80%. Certyfikacja wymaga zaliczenia egzaminu po ukończeniu obowiązkowych lekcji. Konfiguracje są obiektami prywatnych szkiców. Oferty robocze i lekcje próbne czekają na decyzję po recenzji.

Lint, TypeScript, kompilacja Next.js, walidacja 101 rekordów katalogu, 30 testów Vitest, 12 testów Playwright publicznego interfejsu i 26 testów Playwright z Supabase zakończyły się powodzeniem. Chromium sprawdził pięć prywatnych szkiców w szerokości 390 i 1440 px, ciemny motyw oraz odmowę otwarcia prywatnego widoku dla studenta i osoby niezalogowanej. Podręczniki przeszły renderowanie wszystkich 350 stron A4, kontrolę czytelności i odsyłaczy spisu treści. Wydruk zawiera także krótkie strony kontynuacji, zgodnie z podziałem w aktualnym generatorze Kursavio.

Brak aplikacji Microsoft w środowisku uniemożliwił wykonanie testów runtime formuł, M, VBA i DAX. Część Microsoft Learn i Microsoft Support zwracała 403. Listy źródeł i raporty prywatne wskazują konkretne funkcje i wersje do potwierdzenia. Kursy zawierają tekst, ćwiczenia, pliki i podręcznik. Oferta nie obiecuje nagrań audio lub wideo. Komercyjne pliki, pytania, zrzuty i sumy weryfikacyjne udostępniono w osobnym prywatnym archiwum odbiorczym.
