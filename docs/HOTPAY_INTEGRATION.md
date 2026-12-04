# HotPay · stan integracji Etapu 8B

Bieżące wydanie zawiera działający adapter **lokalnej bramki Kursavio**, trwałe przypisywanie sesji, podpisane powiadomienia, autoryzowany odczyt, uzgadnianie oraz realizację kursów. Rzeczywista warstwa protokołu HotPay czeka na zweryfikowaną dokumentację operatora. Trasa `/api/platnosci/hotpay/notyfikacje` zwraca 404. Laboratorium używa własnego HMAC i własnych pól, a nie formatu HotPay.

## Rejestr źródeł

Próby dostępu wykonano 4 grudnia 2026 r. W każdym przypadku proxy środowiska odmówiło ustanowienia tunelu HTTPS z kodem HTTP 403. Treści stron, wersji protokołu i dostępności sandboxa nie udało się potwierdzić.

| Zakres | Adres |
| --- | --- |
| Punkt wejścia dokumentacji | [HotPay](https://dokumentacja.hotpay.pl/) |
| Przelewy | [HotPay](https://dokumentacja.hotpay.pl/przelewy/) |
| Zaawansowane API przelewów | [HotPay](https://dokumentacja.hotpay.pl/przelewy_api/) |
| Powiadomienia | [HotPay](https://dokumentacja.hotpay.pl/notyfikacje/) |
| Umowy i regulaminy | [HotPay](https://hotpay.pl/umowy-i-regulaminy/) |
| Kontakt i weryfikacja | [HotPay](https://hotpay.pl/kontakt/) |
| Działalność nierejestrowana | [Autopay](https://autopay.pl/rozwiazania/platnosci-dla-dzialalnosci-nierejestrowanej) |
| Wymagania dla sprzedawcy | [Autopay](https://developers.autopay.pl/online/dzialalnosc-nierejestrowana) |
| Integracja alternatywna | [Autopay](https://developers.autopay.pl/online/integracja) |
| Zasady rozliczania działalności | [podatki.gov.pl](https://podatki.gov.pl/poradniki-i-informatory/dzialalnosc-nierejestrowana) |

Przed implementacją dostawcy trzeba odczytać bieżące źródła i potwierdzić u operatora wariant z serwerową walidacją, nazwy oraz kolejność pól w podpisie, przełącznik `SECURE`, format kwoty i waluty, zwracane identyfikatory, statusy, odpowiedź potwierdzającą odbiór, możliwość pobrania płatności po naszej referencji, limity, retry, listę hostów i obsługę zwrotów. Potwierdzenie typu sprzedawcy i dozwolonych metod jest osobnym zadaniem. [Instrukcja właściciela](PAYMENT_OPERATOR_ONBOARDING.md)
