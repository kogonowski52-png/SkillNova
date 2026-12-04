# Etap 8B · plan integracji operatora

1. Właściciel uzyskuje bezpośrednio od HotPay i Autopay odpowiedź o możliwości zawarcia umowy przez osobę fizyczną prowadzącą działalność nierejestrowaną. Porównuje warunki, weryfikację, rozliczenia, koszty, refundacje i obsługę sporów.
2. Po wyborze operatora pobiera aktualny oficjalny kontrakt sandboxa, dokumentację podpisu i powiadomień. Potwierdza format kwoty oraz adresy, retry, identyfikatory, raporty i procedurę kluczy.
3. W osobnej zmianie wdraża adapter z `PaymentProvider`, odrębne klucze i środowiska oraz zapis unikalnej sesji operatora. Potwierdza aktualny stan płatności na podstawie zweryfikowanych informacji operatora.
4. W sandboxie sprawdza poprawne i nietypowe płatności, zmianę ceny, awarie, wygaśnięcie, ponowienia, częściowe i pełne zwroty, uzgodnienie zestawienia operatora i dostęp klienta po każdej zmianie.
5. Właściciel oraz osoby od prawa i rozliczeń zatwierdzają konfigurację, odstąpienie, faktury lub inne wymagane dokumenty, retencję, obowiązki informacyjne, warunki dostępów i proces reklamacji.
6. Po recenzji produktu, konfiguracji HTTPS, poczty i monitorowania właściciel odrębnie zatwierdza uruchomienie. Wymaga to kodu przyszłej bramki produkcyjnej i odbioru jej działania.

Etap 8A nie rejestruje kont operatorów, nie podpisuje umów i nie wykonuje transakcji. Autopay i HotPay pozostają kandydatami. [Checklista uruchomienia](SALES_LAUNCH_CHECKLIST.md)
