# Kody rabatowe

Administracja wersjonuje kody procentowe i kwotowe, terminy, limity, minimum zamówienia, maksimum rabatu, zakres, wykluczenia i warunki pierwszego zakupu. Kod ograniczony do klienta jest powiązany z jego UUID. Zmiany krytyczne wymagają MFA i wpisu audytu.

Zweryfikowana wersja i kwoty stanowią część odcisku aktualnego checkoutu. Przeliczenie odbywa się w PostgreSQL. Każda pozycja zachowuje cenę wyjściową i kwotę po rabacie. Rozdział stosuje proporcje kwot i największe reszty z rozstrzyganiem według identyfikatora produktu. Każda opłacana pozycja zachowuje przynajmniej grosz wartości.

Rezerwacja powstaje w transakcji z zamówieniem i blokadą kodu. Wygasła rezerwacja zwalnia limit. Spóźniona wpłata pozostaje w historii finansowej bez ponownego wykorzystania kodu. Zwrot pozycji rozlicza kwotę po rabacie. Wykorzystanie opłaconego kodu pozostaje zapisane po zwrocie.
