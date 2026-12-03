# Kontrola bezpieczeństwa administracji

Prywatny panel jest dynamiczny i ma indeksowanie wyłączone. Sesja Supabase działa na cookies. Przed zapisem aplikacja sprawdza origin i rolę, a funkcje PostgreSQL niezależnie weryfikują użytkownika, operację, rekord i wymagany poziom MFA. Zapytania używają parametrów SQL. Funkcje z podniesionymi uprawnieniami mają pusty `search_path`, jawne schematy i ograniczone `GRANT`. Tabele wewnętrzne mają włączone RLS i są poza projekcją PostgREST.

Robocze odpowiedzi egzaminów i właściwe klucze oceniania pozostają oddzielone. Interfejs klucza wymaga jawnego otwarcia w sesji AAL2. SSR strony pytania otrzymuje samą treść i warianty, a nie rozwiązanie. Obsługa klienta ma minimalną projekcję i nie może odczytywać kluczy, prywatnych notatek ani historii zakupów. Eksport danych użytkownika zawiera własne wiadomości i odpowiedzi. Wewnętrzne notatki widzi tylko obsługa.

Zmiany ze starej rewizji kończą się odpowiedzią HTTP 409. Wycofywanie, publikacja, zmianę roli i krytyczne ustawienia zapisuj z uzasadnieniem. Historia audytu nie ma interfejsu zapisu dla operatorów. Dziennik przechowuje identyfikatory, typ zdarzenia, datę i minimalne metadane. Do uzasadnień nie wpisuj sekretów i niepotrzebnych danych klientów.

CSV neutralizuje prefiksy formuł, cytuje wartości i ogranicza rozmiar, liczbę operacji oraz zakres danych do metadanych. Materiał jest zatwierdzany po sprawdzeniu sygnatury i HMAC. HTML i SVG nie są formatami przesyłania. Pliki bez publicznego formatu podglądu mają nagłówek wymuszający pobranie. [Biblioteka materiałów](MEDIA_LIBRARY.md)

Przed produkcją zatwierdź retencję spraw, plików, danych audytu i kopii. Wniosek o usunięcie konta podlega odrębnej procedurze zgodnej z podstawami prawnymi i ewentualnymi obowiązkami handlowymi. Aplikacja nie wykonuje nieodwracalnego usunięcia konta z poziomu typowej kolejki obsługi.
