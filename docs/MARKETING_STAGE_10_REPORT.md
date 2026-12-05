# Odbiór Etapu 10 · marketing Kursavio

5 grudnia 2026 r. Weryfikacja przebiegła na odseparowanym PostgreSQL, Supabase Auth, PostgREST, Mailpit i Chromium. Dodano 14 tabel prywatnych z RLS, 11 tras aplikacji i 6 migracji. Projekt ma 48 migracji. Marketing korzysta z istniejącego katalogu, kont, checkoutu, zamówień, płatności, zwrotów i ewidencji kosztów.

## Działające procesy testowe

| Obszar                              | Zakres                                                                                                                                                                                                                                                                                                                                          |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Newsletter i zainteresowanie kursem | Publiczne formularze, osobne cele oraz wersje zgód, potwierdzenie i wypisanie przez POST. Potwierdzenie wymaga ograniczonego czasowo tokenu. Zapis dotyczący zapowiedzi nie nadaje dostępu do kursu.                                                                                                                                            |
| Kampanie                            | Bezpieczne bloki, podgląd desktopowy i mobilny, próbna wysyłka, segmentacja, odrębne zatwierdzenie, harmonogramy i trwała kolejka. Administrator może zatrzymać lub anulować kampanię.                                                                                                                                                          |
| Automatyzacje                       | Powitanie, premiera, przypomnienia po 2 i 24 godzinach, rekomendacja po ukończeniu, pakiet, powrót do nauki, wiadomość miesięczna, ścieżka i ręczne przedłużenie Premium. Pauza, bieżąca kwalifikacja i limity obowiązują przed dostarczeniem.                                                                                                  |
| Rabaty i zwroty                     | Jeden kod, wersjonowane reguły, kwotowy lub procentowy podział do grosza, odcisk checkoutu i rezerwacja w PostgreSQL. Zwrot pozycji rozlicza kwotę netto.                                                                                                                                                                                       |
| Historia cen                        | Rejestr udokumentowanych cen, rozróżnienie cennika, zapowiedzi i cen oferowanych oraz blokada przy braku wymaganej historii. Badana publiczna promocja dotyczy jednego syntetycznego produktu.                                                                                                                                                  |
| Polecenia                           | Kod oraz historia w panelu. Testowy model obejmuje 10% rabatu dla nowego kupującego i jednorazową nagrodę 10 zł po spełnieniu kryteriów zamówienia od 29,99 zł. Obsłużono anulowanie, zwroty i sprawy do kontroli po użyciu nagrody.                                                                                                            |
| Strony docelowe i banery            | Sześć publicznych zapowiedzi i odpowiadające im prywatne szkice CMS, blokowy edytor, podgląd oraz terminy emisji banerów.                                                                                                                                                                                                                       |
| Atrybucja i raporty                 | Dobrowolne UTM i źródło utrwalone z zamówieniem, lejek newslettera, zainteresowanie według kategorii i miesięcy, błędy transportu, rabaty, polecenia, przypisane zamówienia, zwroty oraz zweryfikowane koszty według kanału i kampanii. Plan 1 000 zł można podzielić pomiędzy kanały. Szkic zakłada 700 zł na Google Ads i 300 zł na Meta Ads. |

## Dane i bezpieczeństwo

Potwierdzono sumy SHA-256 ośmiu archiwów. Suma ostatniej paczki 7C.2 wynosi `5235f718ec280422189ec4ad7b1ed562f47a55e0b07753f085bc49019badf187`. Zestawienie PostgreSQL wykazało 40 pierwotnych prywatnych szkiców i 48 zachowanych wersji z historią. Migracje odtworzono na czystej bazie z katalogiem. W odrębnej bazie, po zastosowaniu sześciu migracji, skróty dotychczasowych pól zamówień, pozycji, prób płatności, zdarzeń płatności, zwrotu, dokumentu, certyfikatu, uprawnienia, katalogu i cen pozostały zgodne.

W próbach integracyjnych token wygasły lub użyty ponownie został odrzucony. Wycofanie zgody anulowało wiadomość, przed wysyłką ponownie sprawdzono kwalifikację, a adres spoza syntetycznej domeny i próby odczytu prywatnego szkicu zostały odrzucone. Eksport danych podlega MFA właściciela, a kampania i publiczna promocja korzystają z odrębnego recenzenta oraz audytu. W kontrolowanym trybie z próbą ustawienia produkcyjnej sprzedaży trzy punkty API płatności i zwrotu zwróciły HTTP 404. [Model bezpieczeństwa](MARKETING_SECURITY.md)

W dwóch równoczesnych żądaniach z ostatnim dostępnym kodem tylko jedno zamówienie uzyskało rezerwację. Po jej wygaśnięciu późna wpłata skierowała sprawę do istniejącej obsługi i nie zużyła odzyskanego limitu. Duplikat zdarzenia nie zwiększył wykorzystania. W próbie z 29,99 zł i 39,99 zł rabat 10% obniżył płatność do 62,98 zł, a zwrot pierwszej pozycji wyniósł 26,99 zł.

## Regresja

| Polecenie                                            | Wynik                                                       |
| ---------------------------------------------------- | ----------------------------------------------------------- |
| `npm run lint`, `npm run typecheck`, `npm run build` | Zaliczone                                                   |
| `npm test`                                           | 137 zaliczonych                                             |
| `npm run test:hotpay`                                | 19 zaliczonych w podzbiorze Vitest                          |
| `npm run test:e2e`                                   | 12 zaliczonych                                              |
| `npm run test:supabase`                              | 28 zaliczonych                                              |
| `npm run test:commerce`                              | 9 zaliczonych                                               |
| `npm run test:gateway`                               | 9 zaliczonych                                               |
| `npm run test:hotpay:e2e`                            | 6 zaliczonych                                               |
| `npm run test:finance`                               | 6 zaliczonych, 1 opcjonalny test galerii Etapu 8C pominięty |
| `npm run test:offers`                                | 6 zaliczonych                                               |
| `npm run test:marketing`                             | 8 zaliczonych scenariuszy przekrojowych                     |
| `npm audit --json`                                   | 0 wykrytych podatności                                      |

Nowa integracja obejmuje m.in. potwierdzenie i wypisanie gościa, zapis zainteresowania, pocztę z limitem i ponowieniem po awarii, kody i rzeczywiste zwroty w symulatorze, polecenie i zwrot po kwalifikacji, porzucone koszyki, uprawnienia, historię cen, dobrowolną atrybucję oraz przegląd stron od 320 do 1920 px. Próby integracyjne łączą kolejne kroki jednego procesu. [Scenariusze Chromium](../tests/marketing.e2e.ts)

## Pomiar PostgreSQL

Próba objęła 10 000 syntetycznych kontaktów, 100 kampanii, 1 000 kodów, 10 000 zadań próbnych i 1 000 zadań wygenerowanych dla jednej kampanii. Dane zostały wycofane na końcu transakcji. Czasy są lokalnymi wynikami `EXPLAIN ANALYZE`.

| Operacja                        |       Czas |
| ------------------------------- | ---------: |
| Paginowana lista                |  12,204 ms |
| Segmentacja                     | 175,568 ms |
| Utworzenie kolejki              | 477,940 ms |
| Kontrola kwalifikacji 100 zadań |  18,204 ms |
| Anulowanie 1 000 zadań          |  37,619 ms |
| Raport                          |  30,589 ms |
| Rozliczenie kodu w checkout     |   3,130 ms |

[Skrypt próby](../scripts/marketing/benchmark.sql)

## Podgląd, Docker i materiały

Demo na porcie 3000 obsługuje stronę główną, katalog, newsletter i wszystkie sześć zapowiedzi z potwierdzonymi odpowiedziami HTTP 200 na lokalnym połączeniu. Próba dostępu przez proxy chmurowe zwróciła HTTP 403. Prywatne centrum finansowe korzysta z odrębnego połączenia.

Przed końcowymi poprawkami etykiet, eksportu i raportu zbudowano obraz `kursavio:stage10-runtime` o rozmiarze 280 MB. Obraz wykorzystuje wynik zweryfikowanego `npm run build` z hosta, kopiuje `.next/standalone`, zasoby statyczne i `public` na tę samą bazę Node oraz uruchamia serwer jako użytkownik `node`. Standardowa wieloetapowa budowa instaluje zależności i kompiluje projekt wewnątrz Docker, a następnie kopiuje wynik do osobnego etapu. Tego procesu nie powtórzono przy bieżącym limicie miejsca. Docker VFS dwukrotnie przerwał start obrazu podczas tworzenia warstwy kontenera z `ENOSPC`. Próby aplikacji korzystały bezpośrednio z kompilacji standalone na hoście. Pomiary i próby nie usuwały danych ani wolumenów.

Galeria obejmuje 39 rzeczywistych zrzutów Chromium, w tym tryb ciemny, klawiaturę, fokus i warianty mobilne. Pliki odbiorcze zawierają 14 wiadomości w HTML oraz formacie tekstowym i 15 grafik reklamowych dla pięciu kierunków. [Galeria](screenshots/stage-10/README.md) · [Kreacje i treści](marketing-materials/README.md)

## Warunki odbioru zewnętrznego

Przed wysyłką produkcyjną potrzebne są decyzja właściciela, niezależny odbiór prawny zgód, promocji, poleceń, retencji i dokumentów oraz odbiór dostawcy poczty i konfiguracji domeny z SPF, DKIM i DMARC. Oficjalne wskazane adresy UOKiK zwracały przez proxy HTTP 403. Etap 10 dostarcza robocze zasady i testową blokadę promocji. Działanie wypisania potwierdzono w Mailpit. RFC 8058 i dostarczalność do Gmaila i Outlooka wymagają prób z wybranym dostawcą. Pomiary otwarć i kliknięć są wyłączone. ROAS zależy od udokumentowanych kosztów. Sprzedaż wymaga gotowości kursów, zatwierdzenia zasad finansowych oraz niezależnego odbioru operatora. [Checklista](MARKETING_LAUNCH_CHECKLIST.md) · [Szkice prawne](legal/STAGE_10_DRAFTS.md) · [Plan Etapu 11](SEO_STAGE_11_PLAN.md)

- Rzeczywiste wiadomości marketingowe — **0**.
- Rzeczywiste wydatki reklamowe — **0 zł**.
- Rzeczywiste płatności — **0**.
- Rzeczywiste zwroty — **0**.
