# Etap 8B · raport lokalnego odbioru

4 grudnia 2026 r.

Lokalny przepływ płatności przeszedł odbiór z syntetycznym kursem, osobną bazą i demonstracyjną bramką. Implementacja adaptera HotPay pozostaje otwarta. Próby pobrania oficjalnych dokumentów zwróciły HTTP 403 na warstwie dostępu sieciowego. Brakuje potwierdzonego kontraktu i dostępu do autoryzowanego sandboxa. Produkcyjny checkout pozostaje w trybie `off`, a trasa dla powiadomień HotPay odpowiada `404`. [Rejestr źródeł i decyzji](HOTPAY_INTEGRATION.md)

## Zakres działający w laboratorium

- Próba z unikalną referencją powstaje w PostgreSQL przed wywołaniem inicjalizacji. Utrata odpowiedzi uruchamia odczyt istniejącej płatności. Blokada w bazie oraz kolejka z dzierżawami, limitami i opóźnieniami chronią przed ponowną inicjalizacją przy niepewnym stanie. [Uzgadnianie i kolejka spraw](PAYMENT_RECONCILIATION.md)
- Podpisane powiadomienie bramki laboratoryjnej przechodzi walidację rozmiaru, pól, podpisu i powiązania z próbą. Kwota jest liczona w groszach. Odpowiedź potwierdzająca następuje po trwałym zapisie. Własny kontrakt HMAC laboratorium ma niezależny wektor testowy. Maszynowy podpis PostgreSQL ma osobny sekret. [Walidacja powiadomień](HOTPAY_WEBHOOK_SECURITY.md)
- Checkout pokazuje wybór demonstracyjnego BLIK lub szybkiego przelewu. Powrót z bramki pokazuje stan zapisany na serwerze. Dostęp i potwierdzenie zamówienia korzystają z dotychczasowych `course_entitlements` i outboxa. Nadpłaty, spóźnione wpłaty i rozbieżności trafiają do wyjaśnienia.
- Panel administracyjny pokazuje kolejkę, rozbieżności, ostatnie zdarzenia i gotowość trzech kandydatów SN-016, SN-001 i SN-031. Zmiany w uzgadnianiu i monitorowaniu limitu wymagają MFA i trafiają do audytu. Stan kolejki jest widoczny w panelu. Zewnętrzny kanał alertów oczekuje wdrożenia. [Uprawnienia](ADMIN_PERMISSIONS.md)
- Monitor limitu w laboratorium rozdziela wpływ, należność, opłatę, zwrot, korektę i wypłatę. Kwartał jest liczony w strefie `Europe/Warsaw`. Wartość 10 813,50 zł została wprowadzona jako projekt konfiguracji na podstawie specyfikacji zadania. Potwierdzenie źródła urzędowego i zasad rozliczeń pozostaje otwarte. Monitor jest informacyjny. [Założenia i ograniczenia limitu](UNREGISTERED_ACTIVITY_MONITORING.md)
- Produkcyjne tworzenie płatności jest zablokowane w aplikacji i bazie. Laboratoryjne klucze płatnicze i kolejki są rozdzielone od symulatora 8A. Symulator pozostaje dostępny w swoim środowisku testowym. Weryfikacja 40 zapowiedzi, 40 prywatnych wersji i sum kontrolnych ośmiu archiwów potwierdziła ich zgodność ze stanem sprzed zmian. [Separacja środowisk](PAYMENT_ENVIRONMENTS.md)

## Wyniki techniczne

| Kontrola                                            | Wynik                                                                                                                    |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| ESLint, TypeScript, produkcyjny build Next.js       | Zaliczone                                                                                                                |
| Vitest                                              | 109 zaliczonych, w tym 15 nowych                                                                                         |
| Publiczne scenariusze Playwright w Chromium         | 12 zaliczonych                                                                                                           |
| Integracja PostgreSQL i Supabase w Chromium         | 28 zaliczonych                                                                                                           |
| Sprzedaż testowa Etapu 8A w Chromium                | 9 zaliczonych                                                                                                            |
| Scenariusze bramki laboratoryjnej w Chromium i HTTP | 9 zaliczonych                                                                                                            |
| Kontrola wizualna                                   | Osobny scenariusz Chromium, 24 zrzuty, sześć szerokości 320–1920 px, klawiatura i fokus                                  |
| Migracje                                            | 3 nowe, 29 łącznie. Sprawdzono czystą instalację, aktualizację i zachowanie istniejącego opłaconego zamówienia testowego |
| Audyt npm                                           | 0 zgłoszonych podatności w skanach zależności produkcyjnych i pełnego drzewa                                             |
| Docker                                              | Aplikacja używana przez Chromium działała w kontenerze jako użytkownik `node`                                            |

Kontener testowy uruchomił produkcyjną kompilację Next.js na przypiętym obrazie Node 24. Pełny wieloetapowy `Dockerfile` repozytorium pozostaje do zbudowania w środowisku z wystarczającym miejscem na dysku.

Współbieżność obejmowała 24 równoległe identyczne powiadomienia, współbieżne oczekiwanie i sukces, równoległą porażkę i sukces, odczyt statusu równolegle z powiadomieniem, osobną drugą wpłatę oraz równoległe ponowienie realizacji. Sprawdzono odzyskanie po utracie odpowiedzi i wygaśnięciu dzierżawy, awarię trwałego zapisu oraz regresję niedostępności poczty. Scenariusz 24 powtórzeń zakończył się pojedynczym zdarzeniem i pojedynczym przyznaniem dostępu. Sprawdzono również błędne podpisy, zduplikowane pola, obcą referencję, niezgodną kwotę lub walutę, zamknięty tryb produkcyjny, uprawnienia panelu i prywatne pobranie z Supabase Storage. Po celowym błędzie przyznania dostępu zapisana płatność pozostała potwierdzona. Cztery równoległe próby ponowienia z MFA zostały zredukowane do jednego zadania, które wykonano po ponownym uruchomieniu workera. [Macierz scenariuszy](HOTPAY_TEST_MATRIX.md) · [Galeria Chromium](screenshots/stage-8b/README.md)

Powstało sześć tras.

- `/platnosc-laboratoryjna/[id]`
- `/api/platnosci/laboratorium/notyfikacje`
- `/api/platnosci/hotpay/notyfikacje` (zablokowana)
- `/administracja/platnosci/operator`
- `/administracja/platnosci/limit`
- `/administracja/platnosci/gotowosc`

## Status operatora

| Pozycja                                               | Stan                                                                                    |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Rzeczywiste wywołania sandboxa HotPay                 | 0                                                                                       |
| Rzeczywiste transakcje testowe HotPay                 | 0                                                                                       |
| Rzeczywiste powiadomienia testowe HotPay              | 0                                                                                       |
| Rzeczywiste obciążenia i zwroty                       | 0                                                                                       |
| Laboratoryjna bramka podczas odbioru                  | 39 wywołań inicjalizacji, 35 sesji i 14 odczytów                                        |
| Dostępność sandboxa                                   | Niepotwierdzona. W środowisku brak autoryzowanego dostępu, kluczy i konfiguracji usługi |
| Akceptacja sprzedawcy i działalności nierejestrowanej | Niepotwierdzona przez operatora                                                         |

Lokalna bramka wysłała osiem powiadomień i każde zostało przyjęte. Liczniki bramki obejmują powtarzane próby odbioru. Powiadomienia kierowane bezpośrednio przez Playwright zostały sprawdzone osobno.

Do ukończenia adaptera potrzebne są oficjalne materiały dla zaawansowanego API przelewów z walidacją i odczytu oraz oficjalne przykłady podpisu, statusów, ponawiania i odpowiedzi na powiadomienie. Odbiór wymaga osobnego konta lub usługi testowej, odrębnych sekretów usługi, notyfikacji i odczytu, potwierdzonych hostów, dozwolonych metod oraz adresu HTTPS dla powrotu i powiadomień. Właściciel potwierdza dopuszczalność modelu działalności, dane sprzedawcy i zasady sklepu. Próby na HotPay obejmą m.in. oba rodzaje płatności, anulowanie, prawdziwe powiadomienia i odczyt statusu. [Konfiguracja](HOTPAY_CONFIGURATION.md) · [Instrukcja dla właściciela](PAYMENT_OPERATOR_ONBOARDING.md)

Etap 8C ma osobny plan. Automatyczne zwroty, obsługa operatora i uruchomienie produkcji wymagają kolejnych odbiorów. [Plan Etapu 8C](PAYMENTS_STAGE_8C_PLAN.md)
