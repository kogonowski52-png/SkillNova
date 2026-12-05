# Marketing Kursavio

Centrum marketingowe korzysta z istniejącego konta, katalogu, koszyka, zamówień, LMS oraz ewidencji kosztów. Poczta marketingowa ma oddzielną kolejkę, a jej stan nie zmienia działania poczty dotyczącej kont i zamówień.

Każda funkcja próbna wymaga lokalnej konfiguracji sprzedaży testowej i `KURSAVIO_MARKETING_MODE=mailpit`. Publiczne zapowiedzi nadal prowadzą do informacji o produkcie i zapisu zainteresowania. Realne kampanie, operatorzy reklamowi i śledzenie otwarć pozostają wyłączone.

- [Zgody i newsletter](MARKETING_CONSENTS.md)
- [Kampanie i szablony](EMAIL_CAMPAIGNS.md)
- [Kody i rozliczenia](DISCOUNT_CODES.md)
- [Program poleceń](REFERRAL_PROGRAM.md)
- [Raport odbioru](MARKETING_STAGE_10_REPORT.md)

## Uruchomienie lokalnego odbioru

1. Przygotuj jeden odseparowany projekt z Auth, PostgREST, Storage i Mailpit, zastosuj migracje i załaduj katalog. Włącz syntetyczne produkty z `scripts/commerce/fixtures.sql` zgodnie z instrukcją środowiska płatności. Przeznacz osobny klucz maszyny i poświadczenia wyłącznie do lokalnych testów. [Konfiguracja usług](SUPABASE_SETUP.md) · [Konfiguracja symulatora](PAYMENT_SIMULATOR.md)
2. Serwer i worker korzystają z identycznego originu lokalnego, klucza testowego i publicznego klucza API projektu lokalnego. Na obu ustaw `KURSAVIO_DEPLOYMENT_ENV=isolated-test`, `KURSAVIO_SALES_MODE=simulator`, `KURSAVIO_COMMERCE_TEST_PROVIDER=simulator`, `KURSAVIO_CATALOG_MODE=supabase`, `KURSAVIO_MARKETING_MODE=mailpit` i `KURSAVIO_COMMERCE_MAILPIT_URL=http://127.0.0.1:54324`.
3. W lokalnym panelu marketingowym właściciel z MFA może zmienić początkową pauzę wyłącznie w tym projekcie. Pojedynczy cykl workera uruchamia `npm run commerce:worker -- --once`. W próbie ręcznej odbiorca posługuje się adresem w domenie `example.test` lub `kursavio.test`.
4. W procesie Playwright ustaw `KURSAVIO_TEST_MARKETING=true`, `KURSAVIO_TEST_COMMERCE=true`, `PLAYWRIGHT_BASE_URL` i lokalne parametry z `tests/supabase-fixture.ts`. Polecenie `npm run test:marketing -- --workers=1` wykonuje odbiór. Zmienna `KURSAVIO_STAGE10_SCREENSHOTS=1` zapisuje galerię. Otwarte demo działa w trybie `demo` bez poświadczeń bazy i kolejki.
