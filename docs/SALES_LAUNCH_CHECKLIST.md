# Warunki uruchomienia sprzedaży

Bieżące wydanie dopuszcza wyłącznie symulator na loopback z odrębnymi kluczami i testową konfiguracją bazy. Produkcyjna flaga środowiskowa ani parametr przychodzącego żądania nie uruchomi produkcyjnej sprzedaży. Następna implementacja musi bramkować uruchomienie łącznie po stronie aplikacji, bazy i konfiguracji operatora.

- [ ] Właściciel zatwierdził uruchomienie po zaliczeniu prób sandbox i akceptacji ryzyk.
- [ ] Operator potwierdził działalność nierejestrowaną i zakończył weryfikację sprzedawcy.
- [ ] Dane sprzedawcy, warunki kursu, treść zgód oraz obowiązki informacyjne są zatwierdzone prawnie.
- [ ] Potwierdzenie na trwałym nośniku, obsługa odstąpienia, reklamacji, zwrotów i rozliczeń przeszły odbiór.
- [ ] Wybrane kursy mają niezależną recenzję treści i licencji, publikację, obowiązującą cenę i aktywny produkt.
- [ ] Materiały, LMS, projekty, warunki certyfikacji i informacja o czasie dostępu zgadzają się z ofertą.
- [ ] TLS, domena, poczta, sekrety, monitoring, limity, RLS i odzyskanie po awarii zweryfikowano w odrębnym wdrożeniu.
- [ ] Dostęp do rozliczeń, eksport, retencja, pseudonimizacja i audyt mają zatwierdzone procedury.

[Plan 8B](PAYMENTS_STAGE_8B_PLAN.md) · [Gotowość produktów](LAUNCH_READINESS_FIRST_40.md)


## Etap 8B

Widok `/administracja/platnosci/gotowosc` porządkuje warunki i pierwsze trzy kursy. Pokazuje produkcyjną blokadę niezależnie od danych lokalnych. Weryfikacja dokumentacji, dostępność sandboxa i akceptacja sprzedawcy pozostają niepotwierdzone. [Onboarding operatora](PAYMENT_OPERATOR_ONBOARDING.md)

Dla HotPay sprawdź zatwierdzenie usługi w PLN, dokładne reguły dozwolonych przekierowań i statusy odczytu oraz rzeczywiste dowody prób sandboxa. Etap 8B.1 pozostawia LIVE zablokowany i dokumentuje odbiór wymagany od operatora. [Warunki odbioru HotPay](HOTPAY_SANDBOX_ACCEPTANCE.md)


## Etap 8C

Przed uruchomieniem potwierdź wersje dokumentów, terminy konsumenckie, kwalifikację VAT i ewidencji oraz zakres KSeF. Potwierdź rzeczywisty schemat importu operatora, statusy zwrotów, wymagania dowodowe i zatwierdzony profil. Tryb OFF pozostaje aktywny w produkcji. [Odbiór prawny](CONSUMER_LAW_REVIEW_CHECKLIST.md) · [Odbiór rozliczeniowy](ACCOUNTING_REVIEW_CHECKLIST.md)

## Etap 9

Przed sprzedażą pakietów lub Premium zatwierdź dokładny zakres biblioteki, indywidualne prawa do kursów, dostępność materiałów, zasady określania okresów oraz ceny. Przyjmij procedurę zmian kursów przypiętych do certyfikacji i zwrotów okresów. Automatyczne odnowienie wymaga odrębnego odbioru. [Premium](PREMIUM.md)

## Promocje i wysyłka marketingowa

Decyzja o uruchomieniu sklepu oraz decyzja o wysyłce marketingowej są odrębne. Przed prezentacją publicznych promocji wymagane są przegląd udokumentowanej historii cen, akceptacja zasad, odbiór treści, gotowość produktów i weryfikacja wypisania. [Bramki marketingu](MARKETING_LAUNCH_CHECKLIST.md)

## Etap 11

Projekcja zakupu i zwrotu Etapu 11 jest lokalna. Aktywacja przyszłego dostawcy wymaga dowodu poprawnego odbioru tylko potwierdzonych zamówień, powtórzeń, rabatów, pełnych i częściowych zwrotów oraz odrębnych leadów. [Konwersje](CONVERSION_TRACKING.md)

## Etap 11.1

Potwierdzono pełny zestaw Commerce i zwrot po rabacie w laboratorium. Odbiór Gateway, HotPay offline i Finance wciąż wymaga wydzielonej infrastruktury. Sprawdzenie prywatnych wersji kursów wymaga kopii właściciela. Produkcyjna sprzedaż, HotPay sandbox i LIVE oczekują na odrębny odbiór. [Gotowość wydania](RELEASE_READINESS.md)
