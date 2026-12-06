# Odbiór Etapu 11

## Wdrożone

- Techniczne SEO z kanoniczną domeną, polityką noindex, sitemapą, metadanymi społecznościowymi, paginacją, danymi strukturalnymi i uzupełnieniem Centrum SEO. Porównano 161 adresów, a po zmianach sprawdzono 200 linków i 115 obrazów. Przygotowano roboczą mapę 100 metadanych. [Audyt](SEO_AUDIT.md) · [Polityka](SEO_INDEXING_POLICY.md)
- Zachowano trzy publiczne adresy bloga. Dodano kategorie, wyszukiwanie, paginację, spis treści i rzeczywiste powiązania. Migracja przygotowuje 20 prywatnych szkiców w bieżącym CMS. Weryfikacja SQL potwierdziła ich nieobecność w publicznej projekcji. Właściwe recenzje merytoryczne, źródłowe i prawne są wymagane przed wydaniem. [Plan treści](BLOG_CONTENT_PLAN.md)
- Ustawienia prywatności rozdzielają analitykę od reklamy, umożliwiają odmowę i wycofanie oraz wersjonują decyzje urządzenia. Widok raportu analitycznego korzysta z istniejących uprawnień, agregatów danych testowych i istniejącego centrum finansowego. Warstwa serwerowa przygotowuje lokalną projekcję zakupów po rabatach i zwrotów. [Zdarzenia](ANALYTICS_EVENTS.md) · [Konwersje](CONVERSION_TRACKING.md)
- 3 nowe migracje, 51 łącznie. Na pustym lokalnym Supabase zastosowano wszystkie 51. Baza ma 124 tabele w schematach aplikacji. Dodano 3 trasy API, jeden typ tras kategorii bloga i widok administracyjny w istniejącym routingu.
- 43 zrzuty Chromium (37 publicznych i 6 administracyjnych) od 320 do 1920 px. Mediana mobilnego LCP spadła z 2,63 do 1,74 s. TBT wzrósł ze 101 do 174 ms. INP nie był mierzony. [Galeria](screenshots/stage-11/README.md) · [Wydajność](WEB_PERFORMANCE.md)

## Weryfikacja

| Próba | Wynik |
| --- | --- |
| Lint, kontrola typów, build, walidacja 101 rekordów | Zaliczone |
| Vitest | 143 zaliczone, w tym 19 z HotPay |
| Playwright na buildzie z noindex | 17 zaliczonych (12 funkcjonalnych, 3 SEO, 2 prywatności) |
| Playwright przy włączonej fladze na izolowanym porcie | 3 zaliczone |
| Playwright analityki i administracji na lokalnym Supabase | 2 zaliczone. Potwierdzono zapis po zgodzie, odmowę po cofnięciu, ograniczenie MFA i odczyt raportu. |
| Audyt zależności npm | 0 zgłoszonych podatności w raporcie |
| PostgreSQL | Migracje od zera i aktualizacja z syntetycznym stanem Etapu 10, prywatne szkice, blokada pętli, odmowa dostępu, publikacja dyrektywy SEO, zakup po rabacie i częściowy zwrot zaliczone. Próba syntetyczna została wycofana |
| Docker | Build z zaufanym CA, uruchomienie z UID 1000, odpowiedzi health, readiness i katalogu zaliczone |

### Regresja integracyjna

Zbiorczy przebieg 73 scenariuszy w lokalnym laboratorium: 16 zaliczonych, 14 niezaliczonych, 35 pominiętych i 8 niewykonanych po przerwaniu serii checkoutu.

| Zestaw | Zaliczone | Niezaliczone | Pominięte | Niewykonane |
| --- | ---: | ---: | ---: | ---: |
| supabase | 6 | 9 | 13 | 0 |
| commerce | 0 | 1 | 0 | 8 |
| offers | 5 | 1 | 0 | 0 |
| marketing | 5 | 3 | 0 | 0 |
| gateway | 0 | 0 | 9 | 0 |
| hotpay | 0 | 0 | 6 | 0 |
| finance | 0 | 0 | 7 | 0 |

Po przebiegu zbiorczym uruchomiono ponownie osiem pozostałych scenariuszy commerce: sześć zaliczono, scenariusz ponowienia wysyłki poczty nie przeszedł, a pominięty przez tryb seryjny test ról i eksportu zaliczono w osobnym uruchomieniu. Ostatecznie siedem z dziewięciu scenariuszy commerce ma potwierdzony wynik pozytywny.

Starsze próby rejestracji, resetu i checkoutu nie otrzymały oczekiwanych odsyłaczy Mailpit. Proxy wewnątrz kontenera odrzuciło pobranie lokalnych szablonów Auth. Część scenariuszy Studio i certyfikatów wymaga odrębnych danych, kluczy atestacji lub wystawcy. Trzy operacje marketingowe otrzymały z nowego lokalnego Supabase odmowę `UPDATE requires a WHERE clause` w dotychczasowym RPC ustawień. Zestawy bramki, HotPay offline i finansów wymagają dodatkowych odizolowanych instancji o innych schematach i portach. Nie zostały oznaczone jako zaliczone.

## Ograniczenia odbioru

- Połączenie z domenami dokumentacji Google, Meta, web.dev i W3C odrzucono kodem 403 w proxy 6 grudnia 2026 r. Search Console ma przygotowany znacznik HTML. Weryfikacja domeny, autoryzowany odczyt danych i zewnętrzne adaptery pozostają do odbioru. Brak rzeczywistego indeksowania lub uprawnień Google i Meta.
- Prywatnego katalogu i ośmiu archiwów nie było w tej instancji. Pliki nie mogły zostać zweryfikowane pod kątem SHA-256. Wersje kursów i ceny w repozytorium pozostają w poprzednim stanie.
- Nie wykonano pełnego odbioru produkcyjnych zakupów, zwrotów, korekt, deduplikacji u dostawcy, wznowień i późnych płatności. Raport nie tworzy współczynników z różnych zakresów zgody. Lejek sesyjny, retencja automatyczna, synchronizacja preferencji pomiędzy urządzeniami, zewnętrzne zdarzenia i dodatkowe przekroje wymagają dalszego odbioru.
- Podgląd na porcie 3000 obsługuje demo. Próba połączenia z hostowanym adresem przez proxy chmurowe zwróciła 403. Zewnętrzny dostęp z konta właściciela nie został zweryfikowany.
- Oczekują odbiór prawny polityki i rozliczeń, zatwierdzenie kosztów, produkcyjna konfiguracja HotPay, publikacja kursów oraz autoryzacja dostawców analityki. Warunki uruchomienia są w [planie Etapu 12](DEPLOYMENT_STAGE_12_PLAN.md).

| Rzeczywiste działania | Liczba |
| --- | ---: |
| Zdarzenia wysłane do Google Analytics | 0 |
| Zdarzenia wysłane do Google Ads | 0 |
| Zdarzenia wysłane do Meta | 0 |
| Wydatki reklamowe | 0 zł |
| Wiadomości marketingowe | 0 |
| Płatności | 0 |
| Zwroty | 0 |

## Kontynuacja w Etapie 11.1

Wyniki tego dokumentu opisują historyczny przebieg Etapu 11. Naprawy, nowe wyniki i rejestr poszczególnych prób są w raporcie Etapu 11.1. [Raport regresji](STAGE_11_1_REGRESSION_REPORT.md)
