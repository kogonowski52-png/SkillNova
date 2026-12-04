# Uzgadnianie operatora

Użyj poniższego formatu syntetycznego. To format Kursavio do testów. Import przyjmuje do 200 rekordów, datę ISO i całkowite grosze. Typy wpisów to `payment`, `refund`, `fee`, `payout` i `correction`. Ujemną kwotę można wprowadzić tylko w korekcie.

```csv
rodzaj;referencja;kwota_grosze;data
payment;ID-WPLATY-TEST;2999;2026-12-04
fee;ID-WPLATY-TEST;99;2026-12-04
payout;ID-WYPLATY-TEST;2900;2026-12-04
```

Dopasowanie odbywa się w obrębie operatora i jego testowego konta. Zwrot dopasowuje się po lokalnym identyfikatorze zrealizowanego zwrotu. Formuła salda to saldo początkowe plus wpłaty i korekty pomniejszone o zwroty, prowizje i wypłaty. Brak płatności, rozbieżność kwoty i powtórzenie są zachowane jako wynik importu. Ponowienie tego samego zestawu w dowolnej kolejności nie tworzy drugiej partii. Prowizja od tej samej wpłaty i wypłata o tym samym identyfikatorze nie są naliczane ponownie.

Podgląd nie zapisuje partii. Zapis wymaga MFA i jest audytowany. Import nigdy nie potwierdza płatności ani nie przyznaje dostępu. Rzeczywisty format HotPay i rozliczenia z operatorem oczekują potwierdzenia. [Panel operatora](SALES_ADMINISTRATION.md)
