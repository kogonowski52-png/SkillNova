# Konfiguracja Supabase dla właściciela

## Zarządzany projekt i import

1. Utwórz projekt w panelu Supabase i wybierz region europejski. Użyj osobnych projektów do testów i produkcji. Zapisz hasło bazy w zasobach sekretów, a nie w Git. Wybór płatnego planu jest decyzją właściciela.
2. Zainstaluj oficjalne Supabase CLI i połącz się z właściwym projektem przez `supabase link --project-ref …`. Porównaj projekt z panelem i wykonaj `supabase db push`. Dla przygotowanego środowiska Owner SQL możesz wykonać migracje kolejno w SQL Editor. Użyj połączenia administracyjnego i zatrzymuj przy pierwszym błędzie.
3. Uruchom import z katalogu repozytorium po wdrożeniu migracji. Użyj bezpośredniego połączenia bazy lub trybu session pooler z panelu. Dane połączenia przechowuj w zasobach sekretów.
   ```bash
   set -o pipefail
   npm run --silent catalog:seed | psql "$KURSAVIO_DATABASE_URL" -v ON_ERROR_STOP=1
   ```
4. W środowisku aplikacji podaj `KURSAVIO_SUPABASE_URL`, `KURSAVIO_SUPABASE_PUBLISHABLE_KEY` i `KURSAVIO_AUTH_ORIGIN=https://kursavio.pl`. Wygeneruj serwerowy `KURSAVIO_AUTH_FLOW_SECRET` przez `openssl rand -hex 32`. Kod nie używa klucza `sb_secret_…` ani `service_role`. Legacy anon JWT jest obsługiwany w środowisku testowym.
5. W ustawieniach URL Supabase Auth ustaw Site URL na `https://kursavio.pl`. Dodaj dokładnie `https://kursavio.pl/auth/potwierdzenie` do listy dopuszczonych przekierowań. Na testach użyj osobnego projektu i dokładnego originu testowego.
6. W Auth włącz potwierdzanie adresu, podwójne potwierdzenie zmiany e-maila i bezpieczną zmianę hasła. Ustaw minimum 12 znaków oraz limity sign-in, signup, resetu, resend i potwierdzania zgodnie z wielkością ruchu. Wyłącz anonimowe logowanie i grupy dostawców, których jeszcze nie używasz. Włącz Turnstile w Supabase Auth. Sekret Turnstile ustaw tylko po stronie Supabase, publiczny klucz w `KURSAVIO_TURNSTILE_SITE_KEY`. Aktywacja ochrony w Supabase obejmuje również żądania kierowane bezpośrednio do API.
7. Skonfiguruj SMTP i szablony przed odblokowaniem rejestracji. Wstaw faktycznie zatwierdzone dokumenty do `legal_documents` zgodnie z [procedurą autoryzacji](AUTHENTICATION.md). Sprawdź rejestrację, pocztę oraz reset na koncie testowym.
8. Załóż i zweryfikuj własne konto. W SQL Editor jako właściciel odczytaj jego UUID z Auth Users, porównaj adres z panelem i wykonaj `select app_private.bootstrap_owner('<uuid zweryfikowanego konta>');`. Funkcja działa jeden raz i zapisuje audyt. Po zalogowaniu zweryfikuj widoczność panelu administracji.
9. Zbuduj obraz aplikacji i podłącz reverse proxy TLS według [DEPLOYMENT.md](DEPLOYMENT.md). Sekrety przekaż wyłącznie w runtime. Jeżeli korzystasz z limitów per IP, proxy musi ustawiać od nowa `X-Forwarded-For` zanim włączysz `KURSAVIO_TRUST_PROXY=true`.

Konfiguracja usług i zatwierdzenie dokumentów produkcyjnych należą do wdrożenia. Produkcyjny build bez Supabase raportuje niedostępność katalogu i kont. Do lokalnego przeglądania statycznej wersji katalogu służy `KURSAVIO_CATALOG_MODE=demo`.

## Środowisko testowe

W checkoutcie uruchom `supabase start`. Lokalna konfiguracja korzysta z PostgreSQL 17, Mailpit i szablonów `supabase/templates`. Dane inicjalizacyjne wprowadź tak samo jak wyżej, z lokalnym połączeniem zwróconym przez `supabase status`. Import SQL pozostaje odrębny od migracji. Skonfiguruj aplikację na origin `http://127.0.0.1:3100` i port `3100`, a skrzynkę lokalną na port `54324`. Dokumenty testowe wprowadzaj wyłącznie do projektu lokalnego. Środowisko zewnętrzne wymaga rzeczywistych dokumentów i włączonego Turnstile.

Uruchamiaj testy integracji na jednorazowej bazie lokalnej. Po migracjach i imporcie przygotuj dokumenty i rekordy testowe:

```bash
PGOPTIONS='-c kursavio.fixture_target=disposable-local' psql \
  "postgresql://postgres:postgres@127.0.0.1:54322/postgres" \
  -v ON_ERROR_STOP=1 -f tests/fixtures/supabase-local.sql
```

W osobnym procesie testowym ustaw `KURSAVIO_TEST_AUTH=true`, `PLAYWRIGHT_BASE_URL=http://127.0.0.1:3100`, lokalne dane dostępowe aplikacji i testowy klucz `KURSAVIO_TEST_SERVICE_KEY` z `supabase status`. Uruchom `npm run test:supabase` i `npm run screenshots:stage2`. Test prywatnego magazynu wymaga dodatkowo przesłania pliku tekstowego zawierającego „QA wyłącznie” do `kursavio-private-materials/qa/paid-sample.txt` z poziomu lokalnego Studio oraz utworzenia zweryfikowanego właściciela zgodnie z krokiem 8. Ustaw `KURSAVIO_TEST_STORAGE=true`, `KURSAVIO_TEST_OWNER_EMAIL` i `KURSAVIO_TEST_OWNER_PASSWORD` w procesie testowym. W razie potrzeby wskaż lokalny adres Mailpit za pomocą `KURSAVIO_TEST_MAILPIT_URL`.

## SMTP i domena

W Supabase Auth ustaw host, port i uwierzytelnianie SMTP od wybranego dostawcy. Adres nadawcy powinien należeć do zweryfikowanej domeny. Adresy w dokumentacji są propozycją konfiguracji i wymagają utworzenia skrzynki lub potwierdzenia tożsamości nadawcy. W DNS opublikuj rekord SPF zgodny z dostawcą, klucze DKIM dostawcy oraz DMARC dla nadawczej domeny. Sprawdź zgodność domen SPF/DKIM z adresem From oraz dostarczalność na kontach testowych. Wyłącz przepisywanie linków przez dostawcę, jeśli linki z fragmentem nie są zachowywane.

W panelu Auth dla trzech szablonów transakcyjnych ustaw tematy „Potwierdź adres e-mail w Kursavio”, „Ustaw nowe hasło w Kursavio” oraz „Potwierdź zmianę adresu w Kursavio”. Są też zdefiniowane w konfiguracji lokalnego Supabase CLI.
