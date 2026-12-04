# Etap 9 · pakiety, ścieżki i Kursavio Premium

5 grudnia 2026 r.

| Obszar        | Stan                                                                                                                                                                                  |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pakiety       | Sześć istniejących zapowiedzi, filtrowanie i szczegóły. Osiem prywatnych propozycji z cenami roboczymi. Syntetyczny pakiet kupowany w dotychczasowym checkout.                        |
| Ścieżki       | Osiem zapowiedzi. Doprecyzowano mapy AI, Excela i grafiki. Syntetyczna ścieżka używa zamówień i rzeczywistego postępu LMS.                                                            |
| Certyfikaty   | Ukończenie programu, wymagany egzamin, potwierdzenie danych, PDF, QR, korekta i status dokumentu po wygaśnięciu Premium.                                                              |
| Premium       | 30 dni za 39,99 zł i 365 dni za 249 zł w izolacji. Ręczne przedłużenie, przyszły początek oraz wygaśnięcie egzekwowane przez bazę.                                                    |
| Zwroty        | Zatwierdzony zwrot może zakończyć wyłącznie powiązany okres. Korekta kwoty i nadpłata zachowują uprawnienia. Istniejące źródła, historia i daty następcy pozostają w mocy.            |
| Administracja | Wersjonowanie, bramka składu, wybór i kolejność kursów, paginacja PostgreSQL, historia i MFA. Podgląd okresów z informacją o źródłach dostępu.                                        |
| Raport        | Rozdziela kurs, pakiet, ścieżkę i dwa warianty Premium. Pokazuje wpłaty, zwroty, nadpłaty, wypłaty, średnie zamówienie, status okresów i ręczne przedłużenia. Eksport CSV wymaga MFA. |
| Baza i trasy  | Siedem nowych migracji, 42 łącznie. Pięć nowych prywatnych tabel. Dwanaście nowych tras, wliczając listy panelu, widok ścieżki i eksport administracyjny.                             |

[Składy, ceny, gotowość i status recenzji](PACKAGES_PRICING_PROPOSALS.md) · [Galeria Chromium i certyfikat](screenshots/stage-9/README.md)

## Testy i zrzuty

| Sprawdzenie                                   | Wynik                                                                                                                                                                  |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ESLint, TypeScript, produkcyjny build Next.js | Zaliczone                                                                                                                                                              |
| Vitest                                        | 133 zaliczone, w tym 19 testów jednostkowych HotPay                                                                                                                    |
| Playwright Etapu 9                            | 6 zaliczonych, w tym zakupy, odnowienia, wygaśnięcie, zwroty, certyfikat, zrzuty i Mailpit                                                                             |
| Playwright publiczny i Supabase               | 12 publicznych oraz 28 scenariuszy PostgreSQL, Auth, PostgREST i Storage                                                                                               |
| Playwright koszyka i bramek                   | 9 scenariuszy koszyka, 9 lokalnej bramki i 6 HotPay offline                                                                                                            |
| Playwright finansów                           | 6 scenariuszy zaliczonych. Opcjonalne ponowne generowanie galerii 8C pozostawiono wyłączone.                                                                           |
| Chromium i certyfikat                         | 34 zrzuty, szerokości 320–1920 px, klawiatura i tryb ciemny administracji. Odrębny render i źródłowy PDF certyfikatu testowego.                                        |
| Audyt npm                                     | 0 zgłoszonych podatności                                                                                                                                               |
| Docker                                        | Standardowy build wieloetapowy osiągnął limit miejsca. Pełny obraz uruchomieniowy powstał z zakończonego produkcyjnego buildu Next.js i działa z użytkownikiem `node`. |

## Dane i bezpieczeństwo

Porównano identyfikatory oraz wydania wszystkich 40 prywatnych szkiców z punktem odbioru Etapu 8C. Sprawdzono sumy ośmiu archiwów. Archiwum 7C.2 ma SHA-256 `5235f718ec280422189ec4ad7b1ed562f47a55e0b07753f085bc49019badf187`.

Czysta baza zastosowała 42 migracje i zaimportowała katalog z 24 wersjami ofert. Oba warianty Premium mają wartości 3999 i 24900 gr. Porównanie skrótów przed i po migracji potwierdziło zachowanie trzech zamówień, syntetycznego zwrotu, dokumentu i uprawnienia oraz 101 rekordów kursów i 117 rekordów cennika w bazie aktualizacyjnej. RLS blokuje samodzielny zapis terminu, dostęp do cudzych zamówień i prywatnych dokumentów. Kod produkcyjny zachowuje blokady płatności i callbacków.

**Rzeczywiste płatności: 0. Rzeczywiste zwroty: 0.** Żadna publiczna zapowiedź nie uzyskała gotowości do kupienia. Wersja demo pokazuje zero dostępnych kursów w zatwierdzonej bibliotece publicznej.

## Pomiary lokalne PostgreSQL

Skrypt `scripts/commerce/stage9-benchmark.sql` korzysta z 1000 syntetycznych kursów, 100 ofert, 1000 okresów i nakładających się uprawnień. Transakcja jest wycofywana po pomiarze.

| Operacja                                         | Czas jednej lokalnej próby |
| ------------------------------------------------ | -------------------------: |
| Odczyt produktu Premium                          |                   54,11 ms |
| Sprawdzenie uprawnień z 1000 źródeł              |                    3,91 ms |
| Panel kursanta                                   |                   14,53 ms |
| Paginacja kursów                                 |                    4,87 ms |
| Paginacja ofert                                  |                   36,63 ms |
| Raport pięciu rodzajów produktu                  |                   11,55 ms |
| Zapis okresu i 100 źródeł po kwalifikacji oferty |                   12,14 ms |

## Podgląd i granice odbioru

Podgląd demo na porcie 3000 obsługuje stronę główną, katalog, pakiety, ścieżki oraz Premium. Prywatne testy konta, administracji i transakcji korzystają z odrębnych portów lokalnych. Terminal otrzymał HTTP 403 od proxy dla publicznego adresu środowiska. [Podgląd demo Cloud](https://5bc4ca853cf8819189dbe5c419d3f5c4--3000--preview.chatgpt.site/)

Publikacja prawdziwych kursów i sprzedaż wymagają niezależnych recenzji, licencji, decyzji właściciela, odbioru prawnego i księgowego oraz akceptacji operatora. Sandbox HotPay pozostaje niedostępny. Przy zmianie wersji opublikowanego kursu otwarte wymagania starszego programu certyfikacji mogą wymagać pomocy prowadzącego. [Odbiór sprzedaży](SALES_LAUNCH_CHECKLIST.md) · [Plan Etapu 10](MARKETING_STAGE_10_PLAN.md)
