# Bezpieczeństwo zamówień

- Tabele sprzedażowe są w prywatnym schemacie z RLS i bez grantów aplikacyjnych do tabel. `SECURITY DEFINER` ma pusty `search_path`, jawne schematy i odrębne grants dla anonimowej projekcji, kont, administracji i podpisanej kolejki maszynowej.
- Działania klienta wymagają potwierdzonego i aktywnego konta. Identyfikator konta wynika z `auth.uid()`. ID zamówienia lub próby nie wystarcza do odczytu cudzych danych. CSRF chronią POST, porównanie konfigurowalnego origin i istniejące cookies SameSite. Dokumenty potwierdzeń mają wymuszony załącznik i `no-store`.
- Kwoty i ceny pochodzą z bazy. Identyfikator produktu, dostępność, gotowość, skład, dokumenty i poprzednie dostępy podlegają ponownej walidacji. Osobne klucze idempotencji chronią zamówienie i próbę. Powtórzenie webhooka wykorzystuje identyfikator i skrót znormalizowanej treści.
- HMAC weryfikuje bajty HTTP i okno czasu. Środowisko, kwotę, walutę, sesję, typ i stan walidujemy niezależnie w PostgreSQL. Rejestr zawiera minimalne znormalizowane pola i skrót, bez podpisu, tokenów i danych karty. Limity żądań obejmują aplikację i zapisy konta w bazie. W produkcji uzupełnij je limitami na proxy przed rzeczywistym połączeniem.
- Wysyłka lokalna korzysta z osobnego endpointu Mailpit i adresów syntetycznych. CSV wymaga AAL2, zapisuje zdarzenie audytu, nie zawiera e-maili i neutralizuje prefiksy formuł. Wznowienie realizacji wymaga AAL2 oraz wcześniejszej zgodnej płatności.

Zamówienia zachowują zapis finansowy przy usunięciu konta. Klucz kupującego zostaje pusty, a adres z migawki wymaga osobnego procesu retencji. Proponowana procedura przed produkcją obejmuje ustawowy czas przechowania dokumentów, ograniczenie przechowywania treści poczty, pseudonimizację adresu po zakończeniu właściwego okresu, ewidencję dostępu do kopii oraz legalne wyjątki dla sporów. Termin i sposób usuwania danych wymagają odbioru prawnego i rozliczeniowego. [Wymagania uruchomienia](SALES_LAUNCH_CHECKLIST.md)


## Etap 8B

Oddzielna bramka lokalna ma klucze inicjalizacji, odczytu, webhooka i wewnętrznego RPC. Host i ścieżka przekierowania są przypisane do lokalnej sesji. Fetch odrzuca przekierowania i ma ograniczony rozmiar odpowiedzi. W bazie konto i zamówienie muszą być testowe, a podpis symulatora nie działa na ścieżce laboratoryjnej. [Bezpieczeństwo powiadomień](HOTPAY_WEBHOOK_SECURITY.md)
