# Konfiguracja HotPay

## Tryb offline

Uruchom aplikację i zastępczy transport protokołu na odrębnych portach pętli zwrotnej. Użyj dedykowanego Supabase z bazą `kursavio_8b1_hotpay_offline` i wyłącznie syntetycznymi produktami. Przygotuj dane za pomocą `scripts/commerce/fixtures.sql` oraz `scripts/commerce/hotpay-fixture.sql`. Test integracyjny oczekuje aplikacji na 3135, Supabase na 54345 i sam otwiera transport protokołu na 3136.

Ustaw `KURSAVIO_DEPLOYMENT_ENV=isolated-test`, `KURSAVIO_SALES_MODE=simulator`, `KURSAVIO_COMMERCE_TEST_PROVIDER=hotpay-offline` i `KURSAVIO_TEST_HOTPAY=true`. Wskaż pętlę zwrotną w `KURSAVIO_HOTPAY_OFFLINE_ORIGIN`, identyfikator syntetycznego konta w `KURSAVIO_HOTPAY_OFFLINE_ACCOUNT` i przekaż po jednym losowym kluczu do każdej zmiennej prywatnej z grupy `KURSAVIO_HOTPAY_OFFLINE_*`. Sekrety offline i klucze poprzednich kanałów muszą być różne. Klucz maszynowy tego konta musi zgadzać się z wpisem w prywatnym schemacie PostgreSQL. [Przykładowe nazwy zmiennych](../.env.example)

Transport offline akceptuje tylko dwa adresy z kontraktu i mapuje je na lokalne ścieżki bez przekierowań. Aplikacja używa podpisanego POST z niezależnym podpisem maszynowym dla RPC. Testowy URL płatności wskazuje host `checkout.kursavio.test` i jest przechowywany prywatnie. Widok klienta pokazuje stan próby, a adres nie trafia do publicznego podglądu.

## Przyszłe dane sandboxa

Po potwierdzeniu zakresu przez właściciela umieść odrębne `KURSAVIO_HOTPAY_SERVICE_SECRET`, `KURSAVIO_HOTPAY_NOTIFICATION_PASSWORD` i `KURSAVIO_HOTPAY_ACCOUNT_API_KEY` w magazynie sekretów odseparowanego serwera testowego. Identyfikator `KURSAVIO_HOTPAY_CONFIGURATION_ID` musi powiązać autoryzowaną usługę z rejestrem prób. Bieżące wydanie zachowuje te nazwy do przyszłej konfiguracji i odczytuje wyłącznie syntetyczne zmienne offline. Weryfikuj środowisko, klucze i usunięcie sekretów z logów przed pierwszą próbą. [Odbiór sandboxa](HOTPAY_SANDBOX_ACCEPTANCE.md)
