# Odtworzenie laboratoriów integracyjnych

Każdy wiersz korzysta z osobnego zakresu fixtures. Testy można wykonywać kolejno po przełączeniu usługi, zachowując istniejące wolumeny. Zapisuj logi i konfigurację w prywatnym katalogu roboczym poza checkoutem.

| Tryb runnera | Supabase API | Baza i kontener | Aplikacja i transport | Zestawy |
| --- | --- | --- | --- | --- |
| `base` | `127.0.0.1:54321` | `postgres` w `supabase_db_kursavio-local` | Aplikacja 3103 w bieżącym odbiorze. Mailpit 54324. | Commerce, Supabase, Offers, Marketing, Analytics |
| `gateway` | `127.0.0.1:54335` | `kursavio_8b_laboratory` w `kursavio-e2e-db` | Aplikacja i bramka na osobnych lokalnych portach. Bramka korzysta z własnej SQLite w `/tmp/`. | Gateway |
| `hotpay` | `127.0.0.1:54345` | `kursavio_8b1_hotpay_offline` w `kursavio-e2e-db` | Aplikacja 3135, transport protokołu 3136 uruchamiany przez istniejącą próbę. | HotPay E2E |
| `finance` | `127.0.0.1:54345` | `kursavio_8b1_hotpay_offline` w `kursavio-e2e-db` | Aplikacja 3141. Zestaw używa modelu zamówień HotPay offline. | Finance |

## Przygotowanie

1. Sprawdź `df -h /workspace`, `free -h` i lokalne porty. Przygotuj osobne instancje PostgreSQL, Auth, REST i Storage oraz Mailpit. W każdej instancji przypisz Auth, REST i Storage do bazy wskazanej w tabeli. Zachowaj dokładną nazwę kontenera wymaganą przez fixture. Ustaw `site_url` na lokalny origin aplikacji, a na liście `additional_redirect_urls` umieść jego `/auth/potwierdzenie`. Ustaw ten sam origin w `KURSAVIO_AUTH_ORIGIN` i `PLAYWRIGHT_BASE_URL`. Włącz potwierdzenia adresu, TOTP i bezpieczną zmianę e-maila. Skieruj SMTP do tego samego lokalnego Mailpit, którego API podajesz w `KURSAVIO_TEST_MAILPIT_URL` i `KURSAVIO_COMMERCE_MAILPIT_URL`. Udostępnij porty wyłącznie w odseparowanym środowisku testowym.
2. Zastosuj wszystkie migracje kolejno i uruchom `npm run catalog:seed`, przekazując wyjście do wskazanej lokalnej bazy. Użyj dedykowanych kluczy publicznego i service role oraz odrębnych kluczy maszynowych i powiadomień. Ustaw `SITE_INDEXABLE=false`, `KURSAVIO_DEPLOYMENT_ENV=isolated-test` i `KURSAVIO_SALES_MODE=simulator`. Wstaw syntetycznego, potwierdzonego recenzenta w domenie `example.test` lub `kursavio.test`, wgraj syntetyczne przedmioty do prywatnego Storage i zastosuj `scripts/commerce/fixtures.sql`. Parametry psql przekaż przez plik roboczy chroniony trybem 0600. `fixtures.sql` oczekuje `isolated_test=1`, UUID recenzenta i klucza `machine_key`.
3. Dla `base` zastosuj `scripts/commerce/stage9-fixtures.sql`. Wprowadź seedy `lms:seed` i `assessments:seed` zgodnie z kontraktem istniejących skryptów i aktywuj lokalnego wystawcę z `test_only=true`. `scripts/lab/seed-learning.mjs` przyjmuje docelowy prywatny plik poza checkoutem. Tworzy lokalnego operatora, workera, próbkę Storage i wariant atestacji odpowiadający bazie. Do procesu aplikacji i testów załaduj ten plik. Uruchom `npm run courses:worker` z tym samym środowiskiem i potwierdź jego sygnał. Ustaw flagi fixture `KURSAVIO_TEST_AUTH`, `KURSAVIO_TEST_ADMIN`, `KURSAVIO_TEST_COMMERCE`, `KURSAVIO_TEST_OFFERS`, `KURSAVIO_TEST_MARKETING`, `KURSAVIO_TEST_LMS`, `KURSAVIO_TEST_ASSESSMENTS` i `KURSAVIO_TEST_STORAGE` na `true`. Przygotuj dwa zatwierdzone ZIP Studia. Do odbioru analityki włącz `KURSAVIO_ANALYTICS_MODE=local` wyłącznie w tym laboratorium. W razie zaległości poczty uruchom zwykły odizolowany worker z `npm run commerce:worker -- --once` aż do obsłużenia wymagalnych syntetycznych wpisów.
4. Dla `gateway` zastosuj `scripts/commerce/gateway-fixtures.sql` z nazwą bazy, UUID konta i odrębnym kluczem maszynowym. Ustaw `KURSAVIO_TEST_GATEWAY=true`, provider `local-gateway`, `KURSAVIO_GATEWAY_TEST_CONTROLS=true`, zmienne `KURSAVIO_COMMERCE_GATEWAY_*` i ścieżkę `KURSAVIO_GATEWAY_LAB_DATABASE` w prywatnym katalogu pod `/tmp/`. Dla `hotpay` i `finance` zastosuj `scripts/commerce/hotpay-fixture.sql` oraz odpowiednio `KURSAVIO_TEST_HOTPAY=true` lub `KURSAVIO_TEST_FINANCE=true`. Ustaw provider `hotpay-offline` i odrębne `KURSAVIO_HOTPAY_OFFLINE_*`. Przygotuj klucz prywatnego Storage dla dokumentów finansowych. [Warianty płatności](PAYMENT_ENVIRONMENTS.md) · [Konfiguracja HotPay](HOTPAY_CONFIGURATION.md)
5. W projekcie utworzonym przez Supabase CLI użyj `python3 scripts/lab/auth-network.py kursavio-local ŚCIEŻKA_PROJEKTU`, jeśli odczyt lokalnych szablonów Auth przez proxy jest blokowany. Ścieżka musi wskazywać rzeczywisty katalog projektu pod `/workspace/scratch/`. Skrypt sprawdza etykiety, sieć, montowania i odczyt szablonu. Utrzymuj istniejące reguły proxy na zewnątrz. Włącz transport do Mailpit wyłącznie w sieci tego laboratorium.

## Przebieg

Zbuduj aplikację poleceniem `npm run build`. Przygotuj dla każdego wiersza osobny plik środowiskowy 0600. Uruchamiaj po zapisaniu stanu poprzedniego laboratorium. Dostępne są tryby `base`, `gateway`, `hotpay`, `finance`, w tej kolejności. Przykład kontroli i wykonania bazy.

```bash
node --env-file=/workspace/scratch/kursavio-lab/base.env \
  --env-file=/workspace/scratch/kursavio-lab/learning.env --import tsx \
  scripts/lab/regression.mjs base /workspace/scratch/kursavio-lab/results --check --start-app

node --env-file=/workspace/scratch/kursavio-lab/base.env \
  --env-file=/workspace/scratch/kursavio-lab/learning.env --import tsx \
  scripts/lab/regression.mjs base /workspace/scratch/kursavio-lab/results --start-app
```

Dla pozostałych trybów podmień nazwę środowiska i katalog wyników. `--start-app` startuje standalone na loopback i, dla Gateway, istniejącą aplikację bramki. Usługi Supabase, Mailpit i Studio są przygotowywane przed uruchomieniem runnera. Bez `--start-app` runner sprawdza już działającą aplikację. `--check` kończy się po kontroli gotowości. Sprawdza konfigurację, porty, nazwę bazy, funkcje migracji, syntetyczne dane, dostępność Auth/Mailpit, gotowość aplikacji, wymagane pliki QA, sygnał Studia i wymagalną kolejkę. Przy pełnym przebiegu zapisuje wyniki Playwright jako JSON. Brak danych, błąd lub wymagane pominięcie przerywają odbiór. Dwie dotychczasowe galerie mają status opcjonalny.

Baza Etapu 11.1 zrealizowała oddzielne zestawy istniejących poleceń Playwright z wyjątkiem próby zależnej od oryginalnych ZIP, zatem pełna bramka `base` obecnie zgłasza brak archiwów. Oddzielne konfiguracje Supabase na 54335 i 54345 oraz kontener z wymaganymi bazami nie były dostępne. Weryfikacja startu tych usług i ich scenariusze pozostają otwarte. [Raport testów](STAGE_11_1_REGRESSION_REPORT.md)

Pełne migracje sprawdza `bash scripts/seo/check-upgrade.sh --fresh`. Bez parametru skrypt odtwarza stan Etapu 10 i sprawdza aktualizację oraz zachowanie danych. Obie próby tworzą nowe tymczasowe bazy we wskazanym lokalnym kontenerze. `scripts/lab/check-stage11-1.sql` sprawdza naprawę ustawień i lejek na wydzielonej bazie syntetycznej w wycofywanej transakcji.

## Etap 11.2 · odseparowany runner dla Docker Desktop z WSL2 lub VPS

Na testowym WSL2 włącz integrację z Docker Desktop. Na VPS użyj lokalnego Docker Engine z Compose v2 przez `/var/run/docker.sock`. Użyj Node 24, npm i Chromium dla Playwright. Sprawdź, czy miejsce na dysku Dockera i w katalogu roboczym ma przynajmniej 6 GiB zapasu. Sprawdź dostępność portów aplikacji 3130, 3131, 3135, 3136, 3141 oraz API i Mailpit 54335, 54336, 54345, 54346. Usuń konflikt portów przez zatrzymanie własnego laboratorium zgodnie z jego instrukcją, zachowując wolumeny.

```bash
npm ci
npx playwright install chromium
npm run build
mkdir -p -m 700 "$HOME/kursavio-lab"
node scripts/lab/payment.mjs all "$HOME/kursavio-lab" --check-config
node scripts/lab/payment.mjs all "$HOME/kursavio-lab"
```

Na komputerze z już działającym Chromium możesz wskazać jego ścieżkę przez `PLAYWRIGHT_CHROMIUM`. Skrypt przyjmuje również pojedynczy tryb `gateway`, `hotpay` lub `finance`. Każde uruchomienie tworzy prywatny katalog z wynikami i jednorazowymi sekretami. Zestawy uruchamiają się przez dotychczasowy `scripts/lab/regression.mjs`. Gateway otrzymuje własny PostgreSQL i testową bramkę, a HotPay i Finance korzystają kolejno z odrębnego PostgreSQL i transportu offline. Compose publikuje API i Mailpit tylko na loopback, a baza, Auth, REST i Storage korzystają z wewnętrznej sieci. Skrypt zachowuje wolumeny po zatrzymaniu swoich kontenerów. Przekazując wynik, udostępnij raport przypadków bez plików środowiskowych.

Kontrola `--check-config` potwierdza deklaracje Compose i nie uruchamia usług. W Cloud próba utworzenia PostgreSQL zakończyła się błędem VFS `no space left on device` przed startem kontenera. Brak wyniku Playwright dla tych trzech zestawów pozostaje blokerem. [Raport](STAGE_11_2_RECOVERY_REPORT.md)

## Odbiór lokalny Etapu 12B

Sprawdzenie `node scripts/lab/payment.mjs all "$HOME/kursavio-lab" --check-config` zweryfikowało oba profile konfiguracji. Pełny przebieg obejmujący 9 prób Gateway, 6 HotPay offline i 6 Finance wymaga osobnego hosta z rezerwą na Docker i syntetyczne wolumeny. Próba ponowienia wiadomości Commerce do Mailpit korzysta z podstawowego laboratorium i ma osobny wynik. Studio można dodatkowo sprawdzić, ustawiając `KURSAVIO_STUDIO_MACHINE_TEST_USER_ID` na UUID zarejestrowanego konta `student` w lokalnej bazie, uruchamiając tylko tego workera i wybierając próbę „konto techniczne importuje syntetyczny szkic i generuje prywatny PDF” w projekcie `supabase`. [Konfiguracja workera](STAGING_MAIL_AND_WORKERS.md) · [Raport Etapu 12B](STAGE_12B_REPORT.md)
