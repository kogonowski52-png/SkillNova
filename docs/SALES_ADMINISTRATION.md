# Administracja sprzedaży

W `AdminShell` obszar Handel prowadzi do pulpitu, zamówień i prób. Pasek „Wyłącznie środowisko testowe” wskazuje sposób interpretacji danych. Pulpit osobno liczy złożone, potwierdzone, oczekujące i zrealizowane zamówienia, sprzedane pozycje, nieudane próby i sprawy do wyjaśnienia. Kwoty z drugiej potwierdzonej próby są widoczne w wartości przyjętych wpłat oraz jako wymagające rozliczenia. Średnia dotyczy opłaconych zamówień i jest liczona w całkowitych groszach. Zestawienia okresu grupują według daty złożenia w strefie Europe/Warsaw. Zestawienia służą kontroli przebiegu testu i nie stanowią ewidencji przychodu.

Zamówienia filtruj po numerze lub UUID, dacie, stanie i produkcie. Lista ma 20 wierszy na stronę. Szczegóły wiążą migawkę kursów, próby, zdarzenia, realizację i historię zmian. Obsługa widzi projekcję bez danych adresowych kupującego, identyfikatora sesji operatora i szczegółów webhooka. Administrator i właściciel mogą odczytać pełną wewnętrzną projekcję. CSV ma limit 2000 wierszy, obowiązuje sesja MFA i zapisywany jest audyt. Bezpośrednie przestawienie płatności na opłaconą jest niedostępne.

Sekcja gotowości wyświetla najnowsze wydania SN-016, SN-001 i SN-031 obok bieżącej wersji katalogu. Zestawia recenzję, licencje, status, cenę, materiały, zatwierdzone lub oczekujące projekty, nagrania, certyfikację i wynik bramki publikacji. Pulpit odczytuje te dane bez zastępowania workflow Studia. [Macierz ról](ADMIN_PERMISSIONS.md) · [Gotowość 40 kursów](LAUNCH_READINESS_FIRST_40.md)


## Etap 8C

Centrum finansowe na `/administracja/finanse` łączy wpłaty, zwroty, reklamacje, dokumenty, rozliczenia, koszty, ewidencję i limit. Powiązane trasy klienta znajdują się w panelu. Widoki raportują wyłącznie bazę testową. [Rejestr spraw](CUSTOMER_CLAIMS.md) · [Rozliczenia](PAYMENT_SETTLEMENTS.md)
