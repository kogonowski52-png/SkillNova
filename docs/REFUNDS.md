# Zwroty testowe

Zwrot zaczyna się od rezerwacji kwoty konkretnej potwierdzonej wpłaty. Operator wybiera całe zamówienie, pozycję lub korektę kwoty i uzasadnia wniosek. Konto operatora, źródło rozliczenia i warunki zamówienia są odczytywane z PostgreSQL. Rezerwacja obejmuje trwające i zakończone dyspozycje do wysokości wpłaty. Błąd końcowy lub odrzucenie zwalnia rezerwację.

Dwóch operatorów obsługuje wniosek. Drugi operator z MFA zatwierdza dyspozycję w centrum zwrotów. Worker trwale zapisuje wysyłkę do lokalnego symulatora, potem rejestruje przyjęcie dyspozycji i osobne potwierdzenie rozliczenia. Wynik niejednoznaczny umożliwia kontrolowany odczyt tej samej dyspozycji. Powtórzenie nie uruchamia kolejnej wysyłki. [Zabezpieczenia](REFUND_SECURITY.md)

Przy potwierdzeniu zwrotu system zapisuje zdarzenie finansowe, potwierdzenie testowe, wpis w outboxie i ewentualne cofnięcie wskazanego źródła dostępu. Inne źródła uprawnień, postępy, notatki, wyniki i certyfikaty pozostają w dotychczasowych rejestrach. [Uprawnienia](PAYMENT_ENTITLEMENTS.md)

## Etap 9

Syntetyczne pakiety i ścieżki korzystają z istniejących alokacji. Zwrot w Premium może zakończyć pojedynczy okres, także przed startem, zachowując następne okresy i inne źródła. [Zwroty Premium](PREMIUM_REFUNDS.md)

## Zamówienia z rabatem

Podstawą zwrotu pozycji jest rzeczywista kwota utrwalona na pozycji zamówienia. Częściowy zwrot nie przywraca wykorzystanego kodu. Późna płatność po wygaśnięciu rezerwacji trafia do istniejącej obsługi, gdzie można odrębnie uzgodnić wpłatę. [Rozliczenie rabatów](DISCOUNT_CODES.md)
