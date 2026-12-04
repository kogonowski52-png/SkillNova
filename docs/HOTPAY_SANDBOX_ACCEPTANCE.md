# Odbiór autoryzowanego sandboxa HotPay

Sandbox i LIVE są zablokowane w aplikacji oraz bazie. Dotychczasowy odbiór obejmuje syntetyczny transport na pętli zwrotnej. [Wyniki Etapu 8B.1](COMMERCE_STAGE_8B1_REPORT.md)

1. Uzyskaj od operatora dane oddzielnej usługi testowej, potwierdzenie PLN, dopuszczalny model działalności, metody płatności oraz dokładne hosty i ścieżki przekierowań. Poproś o aktualną listę IP, semantykę pola `SECURE`, format i procedurę ponawiania notyfikacji.
2. Uzyskaj pełny słownik i typy `STATUS` w `TRANSAKCJE`, warunki wiążące status odczytu z opłaceniem i zachowanie API przy wielu rekordach. Sprawdź opóźnienie widoczności transakcji oraz znaczenie błędu i pustych danych.
3. Zapisz klucze w magazynie sekretów wyłącznie dla oddzielnego środowiska testowego. Przed włączeniem udostępnij właścicielowi wąski adres HTTPS notyfikacji oraz adres powrotu. Baza, prywatny Storage i administracja wymagają dotychczasowej ochrony. Skonfiguruj dokładne hosty, TLS bez automatycznych przekierowań oraz rejestr nienaruszający poufności.
4. Przetestuj inicjalizację, przerwanie i powrót, BLIK i szybki przelew zgodnie z uprawnieniami usługi, podpisaną notyfikację każdej ścieżki, odczyt, ponowienie, awarię zapisu i dostęp do syntetycznego kursu. Raportuj faktyczne wywołania, tryb operatora i osobną zgodę właściciela.
5. Odbierz blokadę LIVE i brak prawdziwych obciążeń. Zwroty oraz produkcyjne operacje finansowe wymagają odrębnego etapu. [Warunki sprzedaży](SALES_LAUNCH_CHECKLIST.md)
