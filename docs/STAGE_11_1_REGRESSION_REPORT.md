# Odbiór techniczny Etapu 11.1

Punkt wyjścia to `480a03ba90937d69cc36f122385cfb534393f8f2`. Poniższe wyniki pochodzą z bieżącego kodu i infrastruktury testowej. Pełny odbiór pozostaje otwarty.

## Wynik

| Kontrola | Zaliczone | Niezaliczone | Pominięte | Niewykonane |
| --- | ---: | ---: | ---: | ---: |
| `npm run lint` | 1 | 0 | 0 | 0 |
| `npm run typecheck` | 1 | 0 | 0 | 0 |
| `npm test` | 143 | 0 | 0 | 0 |
| `npm run build` | 1 | 0 | 0 | 0 |
| `npm run catalog:validate` | 101 rekordów | 0 | 0 | 0 |
| `test:e2e` · publiczny Chromium | 12 | 0 | 0 | 0 |
| `test:supabase` | 27 | 0 | 1 wymagany | 0 |
| `test:commerce` | 9 | 0 | 0 | 0 |
| `test:gateway` | 0 | 0 | 0 | 9 |
| `test:hotpay` · testy jednostkowe | 19 | 0 | 0 | 0 |
| `test:hotpay:e2e` | 0 | 0 | 0 | 6 |
| `test:finance` | 0 | 0 | 0 | 6 wymaganych i 1 opcjonalny |
| `test:offers` | 6 | 0 | 0 | 0 |
| `test:marketing` | 8 | 0 | 0 | 0 |
| `test:seo` | 3 | 0 | 0 | 0 |
| `test:privacy` | 2 | 0 | 0 | 0 |
| `test:analytics` | 2 | 0 | 4 w filtrze Vitest | 0 |
| `test:analytics:e2e` | 2 | 0 | 0 | 0 |
| Pełna instalacja migracji i aktualizacja od Etapu 10 | 2 | 0 | 0 | 0 |
| Odbiór SQL marketingu, lejka i retencji | 1 | 0 | 0 | 0 |
| Standardowy build Docker | 1 | 0 | 0 | 0 |
| Dodatkowy Chromium we współpracy z aplikacją w obrazie | 2 | 0 | 0 | 0 |

Wyniki 19 prób HotPay i 2 prób wyodrębnionej analityki zawierają się w 143 próbach Vitest. Cztery próby odfiltrowane przez polecenie szczegółowe były wykonane w pełnym Vitest. Dodatkowe dwie próby kontenerowe powtarzają scenariusze Supabase i Commerce. Audyt npm objął zależności produkcyjne i deweloperskie i zwrócił 0 zgłoszonych podatności.

W laboratorium bazowym odnotowano 52 zaliczenia na 53 unikalne scenariusze integracyjne. Pierwszy przebieg dał 43 zaliczenia, 1 błąd poczty, 1 pominięcie Studia i 8 niewykonanych z szeregu Commerce. W kolejce zostały 104 wymagalne syntetyczne wiadomości. Worker obsługuje ograniczoną partię. Po jej opróżnieniu przez kolejny przebieg zwykłego workera pełna seria Commerce uzyskała 9/9. Ostatnie potwierdzenie obejmuje zapis, opłacenie, ponowienie po awarii oraz kontrolę liczby kopii wiadomości. Nie skasowano kolejki ani jej historii.

## Przyczyny i poprawki

- **Marketing.** `marketing_admin_write` odrzucono przy zapisie ustawień bez warunku w `UPDATE`. Nowa migracja `202612060004_stage11_1_marketing_settings.sql` ogranicza zapis do `singleton = true` i zgłasza `marketing_input` przy braku rekordu. Uprawnienia i sygnatura zastępowanego RPC, MFA i audyt zachowują poprzedni kontrakt. Próba SQL w transakcji sprawdza aktualizację jednego rekordu i przypadek braku rekordu. Przegląd migracji wykrył ponadto historyczny pełny backfill `public` w `202612030004_lms.sql`, który celowo inicjalizuje wszystkie rekordy. Safeupdate pozostał aktywny. Marketing przeszedł wszystkie osiem scenariuszy.
- **Auth i Mailpit.** Lokalny GoTrue kierował żądania szablonów do proxy zwracającego 403. Nawet przy bezpośrednim odczycie Kong zwracał 403, ponieważ pliki montowane do niego miały tryb 0600 i innego właściciela. `scripts/lab/auth-network.py` ustawia prawa odczytu trzech publicznych szablonów wyłącznie w katalogu laboratorium i omija proxy dla nazw usług w tej sieci. Test zdrowia Auth odpytuje loopback. Zewnętrzny proxy i weryfikacja TLS pozostają aktywne. Faktyczna rejestracja, wiadomość Mailpit, potwierdzenie, logowanie, reset hasła i potwierdzana dwustronnie zmiana adresu przeszły. `supabase/config.toml` jawnie włącza obsługę TOTP dla MFA.
- **LMS, Studio, Storage i certyfikaty.** `scripts/lab/seed-learning.mjs` dodaje lokalną atestację, syntetycznych operatora i workera oraz prywatną próbkę. Istniejące seedy LMS i egzaminów przywróciły pilotaże, a w bazie uaktywniono syntetycznego wystawcę. Katalog, role i RLS sprawdzono w Chromium i przez RPC. Przeszły notatki, postępy, quiz, egzamin, wersje, dostęp i cofnięcie, odrębne źródła dostępu, prywatny plik, edycja i generowanie w Studiu, PDF kursu i ścieżki oraz QR. Scenariusz importu konkretnych dwóch paczek oryginalnych pozostaje pominięty przez istniejący warunek fixture. Przeszedł osobny istniejący scenariusz atomowości prywatnej partii i niezgodnej sumy. Wygaszenie Premium i zwroty dotyczące okresów sprawdzono w `offers`. Podpisane zdarzenia symulatora, duplikaty, dodatkową wpłatę i wpłatę po wygaśnięciu sprawdzono w `commerce`, a zwrot po rabacie w `marketing`. Odrębny protokół HotPay i pełny odbiór finansowy pozostają otwarte.
- **Analityka.** `src/lib/marketing/`, trasy API, działania Auth i Commerce oraz migracja `202612060005_stage11_1_analytics_visits.sql` rozszerzają odbiornik lokalny. `select_item` pochodzi z aktywacji odnośnika kursu. `view_promotion` wymaga odsłonięcia przynajmniej połowy promocji, a `select_promotion` kliknięcia. `add_payment_info` pochodzi z zaakceptowanej próby płatności, `sign_up` z potwierdzenia konta, a `generate_lead` z potwierdzonego zapisu marketingowego. Losowy identyfikator z ciastka HttpOnly żyje 30 minut i jest używany przy aktualnej zgodzie na tym urządzeniu. Lejek liczy wizyty z uporządkowanymi krokami aż do przekazania danych płatności. Nie łączy anonimowej wizyty z tożsamością kupującego i wyklucza historyczne wiersze bez wizyty. Projekcja zakupów i zwrotów nadal bazuje na księdze zdarzeń i jej identyfikatorach. Test SQL pokrywa kolejność kroków i brak dostępu bez MFA. Chromium potwierdził wszystkie sześć nowych zdarzeń, zerową liczbę rejestracji przed potwierdzeniem, brak leada przed potwierdzeniem zapisu i brak zdarzenia płatności przed wyborem metody. `app_private.analytics_prune_local` przyjmuje limit i retencję, działa w izolowanym handlu, a produkcja nie ma aktywnego harmonogramu. Google Analytics, Google Ads i Meta są wyłączone. Brakuje zweryfikowanego kontraktu zewnętrznego.
- **Izolacja.** Porty 54335 i 54345 oraz wymagany kontener `kursavio-e2e-db` były niedostępne. Jednostkowe testy kontraktu adaptora przeszły. 21 wymaganych scenariuszy przeglądarkowych Gateway, HotPay i Finance oraz jedna opcjonalna galeria finansów czekają na środowisko. [Laboratoria i odtworzenie](INTEGRATION_TEST_ENVIRONMENTS.md)

## Docker i podgląd

Standardowy wieloetapowy build z zaufanym CA zakończył się obrazem `kursavio-stage11-1:local` o ID `sha256:8115c05438c807411a0f6deea3ee17cc5960b537b1af01a825864a13a0d201dd` i rozmiarze 280 211 162 bajtów. Proces używa UID 1000. Health, readiness, katalog, blog i logowanie zwróciły HTTP 200. Potwierdzono połączenie z izolowanym Auth oraz w rzeczywistym Chromium logowanie, autoryzowany odczyt prywatnego pliku i odzyskanie wysyłki przez worker. Przed pracami dostępne było około 3,6 GiB dysku, po buildzie około 1,7 GiB. Pamięć dostępna po próbach wyniosła około 26 GiB. Odzysk dotyczył wyłącznie wskazanego odtwarzalnego cache projektu. W używanym środowisku test zdrowia Storage nadal raportował błąd, chociaż próby podpisanych odczytów i zapisów w aplikacji przeszły.

Demo na porcie 3000 zwróciło HTTP 200 z `X-Robots-Tag: noindex`. Podczas próby dostępu do publicznego adresu podglądu proxy zwróciło HTTP 403. Rzeczywiste zrzuty obejmują centrum SEO, szkice, edycję metadanych, lejek analityki, płatność testową, katalog po przejściu z promocji, postęp ścieżki i widok syntetycznego certyfikatu. [Zrzuty Etapu 11.1](screenshots/stage-11.1/)

## Prywatne kopie i gotowość

W dostępnej bazie znaleziono 0 z 40 prywatnych wersji 0.2.0 dla SN-001–SN-040. Na dostępnym dysku nie znaleziono ośmiu archiwów ani ich manifestów. Pełna regresja i Etap 12A pozostają otwarte. [Odzyskiwanie kopii](PRIVATE_ARCHIVE_RECOVERY.md) · [Gotowość wydania](RELEASE_READINESS.md)

## Rejestr odchyleń z Etapu 11

Poniższy rejestr obejmuje 14 błędów, 35 pominięć i 8 niewykonanych scenariuszy wcześniejszego zbiorczego przebiegu. Stan Etapu 11.1 dla wykonanych prób uwzględnia ponowny pełny przebieg Commerce.

| Zestaw i próba | Etap 11 | Przyczyna i sposób naprawy | Etap 11.1 |
| --- | --- | --- | --- |
| offers · certyfikat ścieżki z wymaganym egzaminem, prywatny PDF, QR i korekta po wygaśnięciu Premium | Niezaliczona | Konfiguracja. Brak aktywnego wystawcy testowego. Uruchomiono syntetycznego wystawcę i skojarzono Storage. | Zaliczona |
| marketing · double opt-in gościa, działanie linków POST, wycofanie przed wysyłką i izolacja zapisu kursowego | Niezaliczona | Aplikacja. Safeupdate zablokował ustawienia bez WHERE. Nowa migracja ogranicza zapis do singletonu. | Zaliczona |
| marketing · przypomnienia o koszyku wymagają własnej zgody i znikają po zakupie | Niezaliczona | Aplikacja. Safeupdate zablokował ustawienia bez WHERE. Nowa migracja ogranicza zapis do singletonu. | Zaliczona |
| marketing · Mailpit ponawia błąd po restarcie workera i respektuje limit tygodniowy | Niezaliczona | Aplikacja. Safeupdate zablokował ustawienia bez WHERE. Nowa migracja ogranicza zapis do singletonu. | Zaliczona |
| gateway · Chromium: wybór BLIK, niezaufany powrót, odrębna bramka, 24 kopie zdarzenia i prywatny plik | Pominięta | Infrastruktura. Wymaga odrębnej bazy bramki, API 54335 i transportu lokalnego. | Niewykonana |
| gateway · utracona odpowiedź przy inicjalizacji nie tworzy drugiej sesji i jest odzyskiwana wyłącznie odczytem | Pominięta | Infrastruktura. Wymaga odrębnej bazy bramki, API 54335 i transportu lokalnego. | Niewykonana |
| gateway · notyfikacja przed odpowiedzią oraz równoległe stany i statusy po sukcesie | Pominięta | Infrastruktura. Wymaga odrębnej bazy bramki, API 54335 i transportu lokalnego. | Niewykonana |
| gateway · nieznana referencja, wadliwy multipart, zły podpis, zła kwota i izolacja podpisu symulatora | Pominięta | Infrastruktura. Wymaga odrębnej bazy bramki, API 54335 i transportu lokalnego. | Niewykonana |
| gateway · odrębna druga wpłata oraz płatność po zamknięciu zachowują finansową historię | Pominięta | Infrastruktura. Wymaga odrębnej bazy bramki, API 54335 i transportu lokalnego. | Niewykonana |
| gateway · dzierżawa, awaria zapisu, ponowienie i równoległy odczyt zachowują jedną realizację | Pominięta | Infrastruktura. Wymaga odrębnej bazy bramki, API 54335 i transportu lokalnego. | Niewykonana |
| gateway · odrzucenie, awaria usługi, wadliwa odpowiedź i obcy adres nie tworzą kolejnego obciążenia | Pominięta | Infrastruktura. Wymaga odrębnej bazy bramki, API 54335 i transportu lokalnego. | Niewykonana |
| gateway · potwierdzona płatność przetrwa awarię realizacji, równoległe ponowienia i restart workera | Pominięta | Infrastruktura. Wymaga odrębnej bazy bramki, API 54335 i transportu lokalnego. | Niewykonana |
| gateway · uzgadnianie i limit wymagają uprawnień, a monitoring liczy szacunek z udokumentowanych wpisów | Pominięta | Infrastruktura. Wymaga odrębnej bazy bramki, API 54335 i transportu lokalnego. | Niewykonana |
| finance · pełny zwrot 29,99 zł, dwie role, prywatny plik i jedno rozliczenie po restarcie | Pominięta | Infrastruktura. Wymaga bazy testowej rozliczeń, API 54345 i aplikacji 3141. | Niewykonana |
| finance · dwa częściowe zwroty, idempotencja, salda i równoległa blokada | Pominięta | Infrastruktura. Wymaga bazy testowej rozliczeń, API 54345 i aplikacji 3141. | Niewykonana |
| finance · nadpłata, spóźniona wpłata, pozycja i pakiet; inne źródło dostępu | Pominięta | Infrastruktura. Wymaga bazy testowej rozliczeń, API 54345 i aplikacji 3141. | Niewykonana |
| finance · wynik niejednoznaczny, powtórzenie procesu, awaria transakcji i nieudany zwrot | Pominięta | Infrastruktura. Wymaga bazy testowej rozliczeń, API 54345 i aplikacji 3141. | Niewykonana |
| finance · reklamacja, odpowiedź, odstąpienie, prywatny załącznik i trwałe dokumenty PDF | Pominięta | Infrastruktura. Wymaga bazy testowej rozliczeń, API 54345 i aplikacji 3141. | Niewykonana |
| finance · ewidencja, koszty, saldo, ponowny import i niezmienny limit roku | Pominięta | Infrastruktura. Wymaga bazy testowej rozliczeń, API 54345 i aplikacji 3141. | Niewykonana |
| finance · rzeczywiste zrzuty centrum finansowego i panelu klienta | Pominięta | Infrastruktura. Wymaga bazy testowej rozliczeń, API 54345 i aplikacji 3141. | Niewykonana galeria opcjonalna |
| hotpay · inicjalizacja bez ID_PLATNOSCI, powrót bez potwierdzenia, 24 równoległe SUCCESS i jedna lekcja | Pominięta | Infrastruktura. Wymaga bazy HotPay, API 54345 oraz aplikacji 3135 i transportu 3136. | Niewykonana |
| hotpay · odmowa, późne oczekiwanie po sukcesie i wpłata o innym numerze zachowują historię | Pominięta | Infrastruktura. Wymaga bazy HotPay, API 54345 oraz aplikacji 3135 i transportu 3136. | Niewykonana |
| hotpay · utracona odpowiedź, pusta tablica, nieznany status oraz kilka rekordów nie uruchamiają ponownej inicjalizacji | Pominięta | Infrastruktura. Wymaga bazy HotPay, API 54345 oraz aplikacji 3135 i transportu 3136. | Niewykonana |
| hotpay · notyfikacja przed odpowiedzią i awaria zapisu z ponowieniem po restarcie workera | Pominięta | Infrastruktura. Wymaga bazy HotPay, API 54345 oraz aplikacji 3135 i transportu 3136. | Niewykonana |
| hotpay · konto bramki zna kolejkę, ale podpis HotPay nie może obsługiwać innej próby | Pominięta | Infrastruktura. Wymaga bazy HotPay, API 54345 oraz aplikacji 3135 i transportu 3136. | Niewykonana |
| hotpay · Chromium pokazuje status HotPay, kolejkę i blokadę LIVE w centrum operatora | Pominięta | Infrastruktura. Wymaga bazy HotPay, API 54345 oraz aplikacji 3135 i transportu 3136. | Niewykonana |
| commerce · rejestracja i potwierdzenie, koszyk gościa, zakup, Mailpit, kurs, prywatny plik i powtórzenie zdarzenia | Niezaliczona | Infrastruktura. Nie dotarł link Auth. Naprawiono szablony i transport lokalny, następnie obsłużono zaległą kolejkę testową. | Zaliczona |
| commerce · zmiana wyświetlonej ceny i dokumentu wymaga nowej akceptacji, a koszyk konta jest wspólny dla urządzeń | Niewykonana | Zależność szeregu. Zatrzymanie po błędzie Auth w pierwszym scenariuszu. Wykonano cały szereg po naprawie. | Zaliczona |
| commerce · dwa równoczesne checkouty, podwójna wpłata oraz późne niepowodzenie mają spójny wynik | Niewykonana | Zależność szeregu. Zatrzymanie po błędzie Auth w pierwszym scenariuszu. Wykonano cały szereg po naprawie. | Zaliczona |
| commerce · API odrzuca cudzy zakup, wyłączony produkt, szkic, fałszywy podpis, kwotę, walutę i wymuszenie paid | Niewykonana | Zależność szeregu. Zatrzymanie po błędzie Auth w pierwszym scenariuszu. Wykonano cały szereg po naprawie. | Zaliczona |
| commerce · pakiet zachowuje skład, pokazuje wcześniejsze uprawnienia oraz ignoruje zmianę oferty po utworzeniu | Niewykonana | Zależność szeregu. Zatrzymanie po błędzie Auth w pierwszym scenariuszu. Wykonano cały szereg po naprawie. | Zaliczona |
| commerce · spóźniona wpłata po wygaśnięciu pozostaje w historii bez automatycznego dostępu | Niewykonana | Zależność szeregu. Zatrzymanie po błędzie Auth w pierwszym scenariuszu. Wykonano cały szereg po naprawie. | Zaliczona |
| commerce · awaria realizacji, opóźnienie, zmiana wersji i odzyskanie przez worker z sesją MFA | Niewykonana | Zależność szeregu. Zatrzymanie po błędzie Auth w pierwszym scenariuszu. Wykonano cały szereg po naprawie. | Zaliczona |
| commerce · odmowa, anulowanie, ponowienie oraz awaria i ponowne dostarczenie poczty | Niewykonana | Zależność szeregu. Zatrzymanie po błędzie Auth w pierwszym scenariuszu. Wykonano cały szereg po naprawie. | Zaliczona |
| commerce · role i eksport CSV, brak danych kupującego u obsługi oraz wyłączona sprzedaż produkcyjna | Niewykonana | Zależność szeregu. Zatrzymanie po błędzie Auth w pierwszym scenariuszu. Wykonano cały szereg po naprawie. | Zaliczona |
| supabase · Storage przyjmuje zweryfikowany plik i odrzuca złą sygnaturę | Niezaliczona | Konfiguracja. Brak atestacji Storage. Ustanowiono lokalną atestację i prywatną próbkę. | Zaliczona |
| supabase · bank wersjonuje pytania, egzamin waliduje pulę, a klucz wymaga MFA | Niezaliczona | Dane. Klucz obcy wskazywał brak wersji SN-901. Uruchomiono istniejący seed LMS i egzaminów. | Zaliczona |
| supabase · odrębne źródła dostępu i prywatne odpowiedzi obsługi | Niezaliczona | Dane. Brak odniesienia do syntetycznej wersji kursu w operacji RPC. Odtworzono pilotaże. | Zaliczona |
| supabase · operator pobiera wystawiony certyfikat w administracji, redaktor otrzymuje odmowę | Pominięta | Konfiguracja i dane. Wymaga gotowego pilota, testowego wystawcy, klucza Storage i certyfikatu. | Zaliczona |
| supabase · wymagania, losowanie, izolacja, punktacja i współbieżne zakończenie | Pominięta | Dane i konfiguracja. Brak gotowych pilotaży i flag egzaminów. Odtworzono pilotaże i składniki testowego dostępu. | Zaliczona |
| supabase · przekroczenie czasu, ponowienie i stabilność migawki po nowej wersji egzaminu | Pominięta | Dane i konfiguracja. Brak gotowych pilotaży i flag egzaminów. Odtworzono pilotaże i składniki testowego dostępu. | Zaliczona |
| supabase · odpowiedź w Chromium zapisuje się po odświeżeniu i quiz odsłania wyjaśnienia po wysłaniu | Pominięta | Dane i konfiguracja. Brak gotowych pilotaży i flag egzaminów. Odtworzono pilotaże i składniki testowego dostępu. | Zaliczona |
| supabase · certyfikat powstaje raz, pobiera się z prywatnego Storage i można go skorygować | Pominięta | Dane i konfiguracja. Brak gotowych pilotaży i flag egzaminów. Odtworzono pilotaże i składniki testowego dostępu. | Zaliczona |
| supabase · egzamin mobilny, klawiatura i tryb ciemny | Pominięta | Dane i konfiguracja. Brak gotowych pilotaży i flag egzaminów. Odtworzono pilotaże i składniki testowego dostępu. | Zaliczona |
| supabase · gość wraca po logowaniu na lekcję, zapis działa, postęp i notatki przechodzą między urządzeniami | Pominięta | Dane i konfiguracja. Brak gotowych pilotaży LMS. Włączono fixture i odtworzono kursy syntetyczne. | Zaliczona |
| supabase · prywatny PDF otwiera się w czytniku, pobiera i wygasa w Storage | Pominięta | Dane i konfiguracja. Brak gotowych pilotaży LMS. Włączono fixture i odtworzono kursy syntetyczne. | Zaliczona |
| supabase · odmowy API dla kursu płatnego, szkicu, obcej lekcji i cudzych danych | Pominięta | Dane i konfiguracja. Brak gotowych pilotaży LMS. Włączono fixture i odtworzono kursy syntetyczne. | Zaliczona |
| supabase · zmiana wersji zachowuje stare dane, cofnięcie i wygaśnięcie blokują w API | Pominięta | Dane i konfiguracja. Brak gotowych pilotaży LMS. Włączono fixture i odtworzono kursy syntetyczne. | Zaliczona |
| supabase · symulatory i mobilny LMS od 320 px działają klawiaturą | Pominięta | Dane i konfiguracja. Brak gotowych pilotaży LMS. Włączono fixture i odtworzono kursy syntetyczne. | Zaliczona |
| supabase · Projekt jest prywatny do recenzji, przypięty do wydania i pobierany jako załącznik | Niezaliczona | Dane. Brak wersji kursu dla modułu. Odtworzono bazę pilotażową i atestację. | Zaliczona |
| supabase · Studio chroni role, zapisuje rewizje i odrzuca utracone aktualizacje | Niezaliczona | Konfiguracja i dane. Poprzednio rewizja nie utrwaliła się. Próba przeszła po przygotowaniu środowiska Studia. Nie przypisano osobnego błędu kodu. | Zaliczona |
| supabase · dwie prywatne paczki przechodzą import przez dry run, MFA i workera | Pominięta | Dane. Brak dwóch oryginalnych prywatnych ZIP 0.2.0. Wymagane odzyskanie zatwierdzonej kopii. | Pominięta, blocker danych |
| supabase · generator panelu używa wspólnego schematu i chroni prywatne pliki | Niezaliczona | Konfiguracja. Poprzednio przekroczono czas oczekiwania na plik. Uruchomiono workera z lokalnym kontem, sygnałem i prywatnym Storage. | Zaliczona |
| supabase · rejestracja, potwierdzenie, logowanie, fuzja ulubionych, ustawienia i wylogowanie | Niezaliczona | Infrastruktura. Szablon Auth niedostępny dla GoTrue, wiadomość nie dotarła do Mailpit. Naprawiono odczyt i lokalny routing. | Zaliczona |
| supabase · reset wymaga linku z poczty i pozwala użyć nowego hasła | Niezaliczona | Infrastruktura. Szablon Auth niedostępny dla GoTrue, wiadomość nie dotarła do Mailpit. Naprawiono odczyt i lokalny routing. | Zaliczona |
| supabase · zmiana hasła wymaga bieżącego hasła, a zmiana e-maila obu skrzynek | Niezaliczona | Infrastruktura. Szablon Auth niedostępny dla GoTrue, wiadomość nie dotarła do Mailpit. Naprawiono odczyt i lokalny routing. | Zaliczona |
| supabase · prywatny materiał ma podpisany link wyłącznie dla uprawnionego konta | Pominięta | Konfiguracja. Brak aktywnego fixture Storage. Ustanowiono testowy plik i sprawdzono podpisany odczyt. | Zaliczona |
