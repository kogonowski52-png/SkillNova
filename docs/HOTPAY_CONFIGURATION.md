# Konfiguracja bramki i oczekiwane dane HotPay

Działający tryb lokalny wymaga oddzielnej bazy Supabase z `app_private.commerce_gateway_accounts`, syntetycznym katalogiem i kontami testowymi. Włącz `KURSAVIO_DEPLOYMENT_ENV=isolated-test`, `KURSAVIO_SALES_MODE=simulator` i `KURSAVIO_COMMERCE_TEST_PROVIDER=local-gateway`. Wymagane są różne adresy loopback aplikacji, Supabase i bramki. Ustaw prywatny plik SQLite w `/tmp/` dla `KURSAVIO_GATEWAY_LAB_DATABASE`, uruchom `npm run gateway:lab` i osobno `npm run commerce:worker`.

| Ustawienie | Rola w laboratorium |
| --- | --- |
| `KURSAVIO_COMMERCE_GATEWAY_ACCOUNT` | UUID rekordu w dedykowanej bazie |
| `KURSAVIO_COMMERCE_GATEWAY_API_KEY` | Uwierzytelnienie inicjalizacji |
| `KURSAVIO_COMMERCE_GATEWAY_READ_KEY` | Uwierzytelnienie odczytu |
| `KURSAVIO_COMMERCE_GATEWAY_WEBHOOK_KEY` | Weryfikacja lokalnych powiadomień |
| `KURSAVIO_COMMERCE_GATEWAY_MACHINE_KEY` | Osobny podpis RPC odpowiadający `gateway_key` w bazie |
| Istniejące `KURSAVIO_COMMERCE_MACHINE_KEY` i `KURSAVIO_COMMERCE_WEBHOOK_KEY` | Obsługa realizacji, poczty i granicy Etapu 8A |

Każdy z sześciu kluczy w laboratorium ma 32 losowe bajty zapisane w hex. Wygeneruj je oddzielnie. Po zastosowaniu migracji oraz `scripts/commerce/fixtures.sql` uruchom `scripts/commerce/gateway-fixtures.sql` w dedykowanej bazie. Przekaż jej nazwę jako `isolated_database`, UUID jako `account_id` i klucz podpisu RPC jako `gateway_machine_key` przez prywatne wejście psql. Skrypt nie zastąpi innej istniejącej konfiguracji. `KURSAVIO_GATEWAY_TEST_CONTROLS=true` włącza wyłącznie przy lokalnym procesie bramki sterowanie usterkami oraz metryki testowe. Żądania tego interfejsu nadal wymagają osobnego klucza odczytu. [Symulator Etapu 8A](PAYMENT_SIMULATOR.md)

W `.env.example` są oddzielne puste miejsca na przyszły identyfikator konfiguracji, sekret usługi HotPay, hasło powiadomień i klucz API. Wydanie nie odczytuje tych wartości. Po uzyskaniu sandboxa wprowadź dane poprzez prywatne ustawienia serwera, po niezależnej weryfikacji zakresu i przeznaczenia kluczy. Produkcyjny `KURSAVIO_SALES_MODE=off` obowiązuje nadal. [Środowiska płatnicze](PAYMENT_ENVIRONMENTS.md)
