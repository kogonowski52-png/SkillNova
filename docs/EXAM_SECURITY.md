# Bezpieczeństwo oceniania

Tabele banków, konfiguracji, migawek i odpowiedzi mają RLS w schemacie poza PostgREST. Funkcje z prawami właściciela używają pustego `search_path`, jawnych uprawnień, potwierdzonego konta i `auth.uid()`. Projekcja otwartego podejścia zawiera przydzielone treści i odpowiedzi tego uczestnika. Klucze, normalizacja i wyjaśnienia pozostają w bazie. Po zamknięciu egzaminu końcowego widok zwraca agregaty, a widok quizu może zwrócić przegląd przydzielonych pytań.

Transakcja silnika przy starcie blokuje równoległe próby jednego konta i stosuje limit żądań. Zapis i zakończenie konkurują o blokadę tego samego wiersza podejścia. Rewizja odpowiedzi wykrywa sprzeczne zmiany. Serwer odrzuca obce identyfikatory, pytania spoza migawki, niewłaściwe typy i żądania po zakończeniu. Zegar PostgreSQL rozstrzyga limit czasu. Zaliczenie zapisuje się najwyżej raz dla danego konta i wydania egzaminu, a wynik wcześniejszej próby przypisany jest do jej migawki.

Przegląd SSR obejmuje brak współdzielonego cache, sprawdzenie origin i bezpieczne linki. W eksporcie konta zapisywane są własne odpowiedzi, wyniki, certyfikaty i zgłoszenia korekt. Wydane dokumenty mają niezmienny snapshot, a korekta tworzy nowy egzemplarz. Retencję egzaminów, kopii plików i audytu ustala operator po wdrożeniu. Proces usunięcia konta powinien obejmować prywatne obiekty Storage i dokumenty podlegające obowiązkowej retencji.

Rzetelność zależy również od procedury przeprowadzenia egzaminu. Egzamin bez nadzoru mierzy wynik zarejestrowanego podejścia. Same mechanizmy techniczne nie potwierdzają samodzielności uczestnika.
