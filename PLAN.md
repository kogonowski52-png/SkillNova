# Plan Etapu 1

1. Ustalić architekturę Next.js, schemat katalogu, walutę i kryteria publikacji.
2. Zaprojektować identyfikację marki, nawigację, stronę główną i okładki.
3. Przygotować katalog, 100 planów, szczegóły, kategorie, pakiety i ścieżki.
4. Uruchomić darmową lekcję, ulubione, demonstracyjny panel i blog.
5. Udokumentować przygotowanie do bazy, autoryzacji, płatności, LMS i administracji.
6. Sprawdzić kompilację, testy, nawigację, urządzenia oraz wykonać iterację wizualną.

Kryterium odbioru to działający katalog bez zakupów, czytelne rozróżnienie treści dostępnych i planowanych, responsywność, zrzuty z Chromium oraz uczciwy raport wyników.

## Etap 1B

1. Ujednolicić nazwę Kursavio, logo, faviconę i kanoniczną domenę.
2. Przejrzeć stronę główną, menu, katalog, szczegóły kursów, ścieżki, pakiety, panel i certyfikat w Chromium.
3. Przygotować i wizualnie sprawdzić własne okładki dla 100 zapowiedzi.
4. Zapisać 11 zrzutów w `docs/screenshots/stage-1b/` i zweryfikować nową wersję w testach.
5. Udokumentować założenia dla przyszłych adapterów Autopay i HotPay z uwzględnieniem warunków prowadzenia działalności nierejestrowanej.

## Etap 2

1. Wdrożyć migracje katalogu, kont i dostępu. Przenieść dane idempotentnie i skorygować ceny.
2. Uruchomić sesję Supabase, potwierdzenia poczty, rejestrację, logowanie i reset. Utrzymać blokadę rejestracji bez zatwierdzonych dokumentów.
3. Udostępnić panel konta, lokalną i serwerową listę ulubionych, obsługę ról i prywatnych materiałów.
4. Sprawdzić polityki na PostgreSQL i API, uruchomić testy przeglądarkowe, zrzuty oraz test obrazu Docker.

## Etap 3

1. Dodać migracje lekcji, postępów, notatek i metadanych plików. Zachować wcześniejsze kursy i historię.
2. Udostępnić dedykowany LMS, wznowienie nauki, statusy kursów, dostępność mobilną i czytnik materiałów.
3. Przygotować dwa pilotaże z ćwiczeniami, arkuszem XLSX, zestawem promptów i podręcznikami PDF. Załadować je wyłącznie lokalnie.
4. Sprawdzić polityki na PostgreSQL i API, Chromium od 320 px, osiemnaście widoków, wszystkie strony obu PDF i obraz Docker.

## Etap 4

1. Dodać banki i wersje, losowanie, zapis, limity, ocenę i historię podejść.
2. Połączyć quizy i egzaminy z LMS. Oddzielić ukończenie materiałów od zaliczenia i wystawienia dokumentu.
3. Dodać prywatny dokument A4, QR, publiczną weryfikację, korekty i unieważnienia.
4. Sprawdzić dwa lokalne pilotaże, prawdziwy Supabase, obraz Docker, dwa PDF i siedemnaście zrzutów Chromium.

## Etap 5

1. Oddzielić administrację od panelu kursanta i oprzeć operacje na centralnych uprawnieniach oraz Supabase Auth MFA.
2. Dodać katalog administracyjny, workflow recenzji i bramkę publikacji, historię cen oraz bezpieczną bibliotekę prywatną.
3. Połączyć istniejące mechanizmy egzaminów, certyfikatów, kont i dostępu z raportami i audytem.
4. Wdrożyć wersjonowane CMS, blog, dokumenty prawne, zgłoszenia i chronione ustawienia.
5. Sprawdzić scenariusze na rzeczywistych usługach, produkcyjny Docker i widoki Chromium. Pełny edytor bloków i masowy import przenieść do Etapu 6.

## Etap 7A.1

Cztery kursy Excel przygotowano kolejno jako prywatne wersje robocze. Zawartość opisuje [raport partii](docs/EXCEL_STAGE_7A1.md). Przed publikacją sprawdź działanie odpowiednich wersji Excela, źródła, egzaminy oraz bezpłatne lekcje próbne. Proces wymaga aktywnej recenzji i decyzji właściciela.

## Etap 7A.2

Przygotować w kolejności Excel zaawansowany, Wykresy i wizualizację danych, Power Query, VBA od podstaw oraz Power BI od podstaw. Każdy kurs otrzymuje prywatny program, podręcznik, zadania, projekt, banki, lekcję próbną i ofertę roboczą. Wydania przeszły walidację, import z MFA i kontrolę prywatności. Niezależne sprawdzenie w Microsoft Excel i Power BI pozostaje przed decyzją o publikacji. [Raport i kryteria recenzji](docs/EXCEL_STAGE_7A2.md)

## Etap 7A.3

Przygotować sześć prywatnych kursów Word, PowerPoint, Outlook i Teams. Udokumentować próby pakietów, materiałów, kontroli układu PDF i zabezpieczeń. Uzgodnić stan piętnastu kursów oraz zależności i propozycje pakietów. Zamknięcie recenzji obejmuje stanowisko Microsoft, wyniki i decyzję właściciela. [Raport produkcji i wyniki](docs/OFFICE_STAGE_7A3.md)

## Etap 7B.1

Opracować pięć kolejnych kursów AI, z osobnym odbiorem technicznym i archiwum po każdym wydaniu. Zabezpieczyć starsze paczki, sprawdzić prywatny import, wyeksportować podręczniki, zebrać zrzuty i porównać powtórzenia w stosunku do Office. Przed dopuszczeniem przeprowadzić sprawdzenie funkcji konta, recenzję bezpieczeństwa i niezależną ocenę egzaminów. [Raport pięciu wydań](docs/AI_STAGE_7B1.md)

## Etap 7B.2

Przygotować w kolejności SN-005, SN-006, SN-007, SN-008 i SN-012 oraz zachować oddzielne wersje i paczki. Odbiór obejmuje niezależne rachunki, realistyczne ćwiczenia, pliki biurowe, raport narzędzi, zrzuty Chromium i kontrolę 25 kursów. Prywatną recenzję zamykają odpowiednie osoby po próbach w zatwierdzonych produktach. [Raport i kryteria dalszej recenzji](docs/AI_STAGE_7B2.md)

## Etap 7B.3

Przygotowano SN-009, SN-010, SN-011, SN-013 i SN-014 jako prywatne szkice. Odbiór objął uruchamialne projekty, odtwarzanie, rzeczywiste dowody grafiki, zachowanie wersji i cen oraz audyt bezpieczeństwa. Piętnaście kursów AI i piętnaście Office czeka na niezależną recenzję w odpowiednich narzędziach. [Wyniki i ograniczenia](docs/AI_STAGE_7B3.md)

## Etap 7C.1

Pięć prywatnych wydań graficznych ma własne projekty, podręczniki i materiały edytowalne. Zabezpieczono wydania wraz z macierzą pierwszych 30 kursów. Osobną dystrybucję kompletnych projektów sprawdzono na odseparowanym kursie testowym. Właściwe kursy wymagają niezależną recenzję materiałów, prób aplikacji i praw przed decyzją właściciela. [Raport i instrukcje](docs/DESIGN_STAGE_7C1.md)

## Etap 7C.2

Pięć nowych kursów w prywatnym Studio, osobna kontrola formatu paczek i powtórzenie importu. Stan 40 kursów obejmuje zakres niezależnego odbioru, zgodność ofert i plan zależności przyszłych pakietów. Kolejna praca nad sprzedażą ma opis techniczny w dokumentacji. [Raport Etapu 7C.2](docs/DESIGN_STAGE_7C2.md)


## Etap 8A

1. Wykorzystać istniejące produkty i ceny w koszyku gościa i konta. Zamknąć zmianę ceny, zawartości i dokumentów kluczem aktualnej propozycji.
2. Oddzielić zamówienie, próbę, zweryfikowane zdarzenia i realizację. Przyznawać kursy z migawki za pomocą istniejących uprawnień LMS.
3. Uruchomić symulator, kolejkę Mailpit i syntetyczne produkty wyłącznie w lokalnym środowisku testowym.
4. Przygotować historię, dokumenty, obsługę zamówień, raport, bezpieczny CSV i widok gotowości kursów.
5. Zweryfikować bezpieczeństwo, odtworzenie po awarii, migracje, obraz Docker i widoki Chromium. Zachować prywatne szkice i archiwa.


## Etap 8B

1. Zweryfikować oficjalny kontrakt i dostępność środowiska operatora.
2. Rozszerzyć istniejące próby, zdarzenia i worker o odczyt bez ponowienia inicjalizacji.
3. Sprawdzić model odseparowaną lokalną bramką i przygotować konfigurację, panel oraz odbiór sandboxa.
4. Pozostawić produkcję wyłączoną do potwierdzenia sprzedawcy, prawa, rozliczeń i dalszych bramek.

## Etap 8B.1

1. Wdrożyć zadany kontrakt HotPay w istniejących próbach, końcowym punkcie notyfikacji i workerze.
2. Sprawdzić podpisy, zapisy groszowe, ochronę URL, uzgadnianie kilku transakcji i przyznanie dostępu bez rzeczywistych wywołań operatora.
3. Przeprowadzić regresję, sprawdzić pełny obraz Docker oraz zachowanie prywatnych szkiców.
4. Przygotować warunki odbioru sandboxa i zachować produkcyjny tryb `off`.


## Etap 8C

1. Rozszerzyć istniejące potwierdzone wpłaty o rezerwację, zatwierdzenie, rozliczenie zwrotu i powiązane uprawnienia.
2. Przeprowadzić sprawę od zgłoszenia po decyzję i dokument, w tym wniosek otrzymany innym kanałem.
3. Utrwalić dokumenty PDF, ewidencję i import raportów na danych izolowanych.
4. Sprawdzić współbieżność, testy i podgląd oraz przygotować warunki odbioru prawnego i rozliczeniowego.

## Etap 9

Zakres odbioru opisuje [raport Etapu 9](docs/PACKAGES_STAGE_9_REPORT.md). Właściciel zatwierdza oferty, warunki dostępu i zasady publikacji przed uruchomieniem sprzedaży. Odbiór marketingu opisano w [raporcie Etapu 10](docs/MARKETING_STAGE_10_REPORT.md).

## Etap 10

Zrealizowano odseparowany zakres marketingu i sprawdzono jego powiązania z istniejącymi zamówieniami. Przed produkcją obowiązują odbiór prawny i decyzja właściciela, konfiguracja dostawcy poczty, weryfikacja domeny i gotowość promowanych kursów. Etap 11 jest na etapie dokumentacji. [Bramki uruchomienia](docs/MARKETING_LAUNCH_CHECKLIST.md) · [Plan Etapu 11](docs/SEO_STAGE_11_PLAN.md)

## Etap 11

Zakres obejmuje techniczne SEO, czytelnię i szkice CMS, preferencje urządzenia, lokalne raporty testowe i przygotowanie wdrożenia. Stan weryfikacji i blokady są zapisane w [raporcie](docs/SEO_STAGE_11_REPORT.md).

## Etap 11.1

Naprawy marketingu, Auth, LMS, Studia i analityki przeszły odbiór w dostępnym laboratorium. Do zamknięcia pełnego zakresu pozostały oryginalne paczki QA, trzy odseparowane zestawy płatności i finansów oraz kontrola kopii kursów. [Odbiór](docs/STAGE_11_1_REGRESSION_REPORT.md)

## Etap 11.2

Odzyskanie oryginalnych kopii i test importu QA są warunkami zamknięcia odbioru obok pełnej regresji Gateway, HotPay offline i Finance. [Raport odzyskania](docs/STAGE_11_2_RECOVERY_REPORT.md)

## Etap 12A

Zakres przygotowawczy stagingu wykonano równolegle z otwartym odbiorem Etapu 11.2. Kolejny odbiór wymaga osobnego hosta, oryginalnych kopii kursów i pełnej próby odzyskania usług. [Raport](docs/STAGE_12A_REPORT.md)

## Etap 12B

Po udostępnieniu dostępu uruchomić prywatny staging na VPS według istniejącego Compose. Sprawdzić zaporę, certyfikat, SMTP i alarm, odtworzyć kopię w odseparowanej instalacji, uruchomić 21 prób w oddzielnym laboratorium i wykonać pełne testy wydajności. Wstępne próby lokalne, wyniki i zależności ujęto w raporcie. [Etap 12B](docs/STAGE_12B_REPORT.md)

## Etap 7R.0

Priorytet to przygotowanie 100 pełnych kursów w 20 partiach, odbiór jakości i kopii po każdej partii oraz całościowa próba platformy lokalnie. Zakres 7R.0 kończy się na audycie, planie, standardach i syntetycznym teście przekazania. Instalacja VPS następuje po produkcji i odbiorze lokalnym. [Plan produkcji](docs/COURSE_PRODUCTION_MASTER_PLAN.md)
