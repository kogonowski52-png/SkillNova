# Bezpieczeństwo zwrotów

- Prywatne tabele używają RLS, a publiczne RPC ograniczają role i środowisko. Konto redaktora nie ma dostępu do finansów. Odczyty klienta są ograniczone do własnych zamówień. Formularze wymagają zgodnego pochodzenia.
- Rezerwacja bierze blokadę zamówienia przed odczytem salda wpłaty. Identyczny klucz z tymi samymi danymi zwraca zapisany identyfikator. Zmiana treści dla istniejącego klucza jest odrzucana. Zarezerwowane środki pozostają rozliczone w trakcie niejednoznacznego wyniku.
- Inicjator i zatwierdzający to odrębne konta. Zmiana statusu, kosztu, dokumentu i eksport są audytowane odpowiednio do uprawnień. Zatwierdzanie i krytyczne konfiguracje wymagają MFA.
- Istniejący podpis maszynowy chroni krok workera. Blokada wiersza, stan zadania i unikalny wpis refundacyjny chronią wykonanie przed ponowieniem. Dowód potwierdzenia powstaje wyłącznie w lokalnym symulatorze.
- Cofanym źródłem może być wyłącznie opłacona wpłata główna i pełny, rozliczony zakres uprawnienia. Nadpłata, spóźniona wpłata oraz zwykła korekta ceny nie cofają zakupu. [Proces](REFUNDS.md)
