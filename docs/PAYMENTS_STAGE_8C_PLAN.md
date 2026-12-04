# Etap 8C · zwroty i rozliczenia

Najpierw zakończ odbiór oficjalnego kontraktu operatora oraz sandboxa. Zwrot powinien mieć osobną kolejkę, lokalny klucz idempotencji, rolę, potwierdzenie MFA i audyt. Identyfikator rzeczywistej płatności oraz konto operatora pozostają odrębne od sesji i lokalnej próby. Kwota dostępna do kolejnego zwrotu uwzględnia wcześniej zrealizowane i nadal zarezerwowane zwroty. Lokalny kontrakt `PaymentRefundRequest` i sprawdzanie dostępnej kwoty nie wysyłają żądań finansowych.

Przyszła integracja rozdzieli przyjęcie dyspozycji, potwierdzenie wykonania, zgłoszenie problemu i skutki w rozliczeniach. Cofnięcie dostępu wymaga odrębnej operacji dotyczącej konkretnego źródła zakupu. Uzgadnianie wypłat, prowizji i dokumentów sprzedażowych powinno opierać się na oficjalnych danych oraz procedurze prawnej i księgowej zatwierdzonej dla Kursavio. Laboratorium Etapu 8B służy wyłącznie do uzgadniania stanu płatności. [Dokumentacja lokalnego uzgadniania](PAYMENT_RECONCILIATION.md)

## Przekazanie z 8B.1

HotPay opisuje POST `https://api.hotpay.pl/KONTO/PRZELEW/ZWROT` jako formularz multipart z polami `API_KEY`, `USLUGA`, `ID_PLATNOSCI` i `KWOTA` wyrażoną w PLN. Znaczenie potwierdzenia zlecenia, końcowe statusy, limity częstotliwości i idempotencja wymagają odbioru operatora. Kod Etapu 8B.1 pozostawia transport zwrotów wyłączony. [Kontrakt protokołu](HOTPAY_PROTOCOL_CONTRACT.md)


## Etap 8C

Etap 8C lokalnie obejmuje zwroty, rejestr spraw i dokumenty, ewidencję oraz syntetyczny import wypłat. Transport zwrotów HotPay i sandbox nie przeszły odbioru operatora. Plan dalszych pakietów i dostępów nie włącza sprzedaży. [Raport](COMMERCE_STAGE_8C_REPORT.md) · [Plan Etapu 9](PACKAGES_STAGE_9_PLAN.md)
