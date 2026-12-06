# Wdrożenie

## Node i VPS

Użyj Node.js 24 i lockfile z Git. Domena kanoniczna dla wszystkich środowisk to `https://kursavio.pl`. Włącz `SITE_INDEXABLE=true` po weryfikacji domeny i decyzji o indeksowaniu. Domyślna konfiguracja wyłącza indeksowanie. Parametry filtrów, nieukończone kursy i panel demo zachowują `noindex` również przy aktywnym indeksowaniu serwisu.

```bash
npm ci
npm run build
```

Polecenie `npm start` kopiuje zasoby do katalogu standalone i uruchamia serwer. Domyślny adres nasłuchu to `127.0.0.1`. Możesz go zmienić przez `KURSAVIO_BIND`, a port przez `PORT`.

Na VPS użyj menedżera procesów i reverse proxy, które terminują HTTPS, narzucają limity i obsługują logi. Na platformie zgodnej z Next.js wybierz tryb App Router z obsługą Node i optymalizacji obrazów. Sprawdź odpowiedzi katalogu, statycznych zasobów oraz błąd 404.

## Kontener

```bash
docker build --build-arg SITE_INDEXABLE=false -t kursavio .
docker run --rm -p 127.0.0.1:3000:3000 kursavio
```

Kontener uruchamia wynik standalone jako użytkownik `node`. Płatności, sekrety i dostawcy zewnętrzni nie są wymagani do uruchomienia Etapu 1.

Jeśli sieć organizacji używa zaufanego proxy TLS, przekaż zestaw certyfikatów CA jako sekret BuildKit. Ogranicza to użycie certyfikatu do instalacji pakietów i zachowuje weryfikację TLS.

```bash
docker build --secret id=npm_ca,src=/ścieżka/do/zaufanych-ca.pem -t kursavio .
```

Jeśli host ma dostęp do rejestru, a proces budowy obrazu korzysta z ograniczonej sieci, najpierw przygotuj cache na hoście. BuildKit montuje go tylko na czas instalacji. npm sprawdza pakiety względem lockfile.

```bash
npm ci --cache /tmp/kursavio-npm
docker build --network=none \
  --build-context npm_cache=/tmp/kursavio-npm/_cacache \
  --build-arg KURSAVIO_NPM_OFFLINE=true \
  -t kursavio .
```

## Runtime Etapu 2

Przekaż serwerowi konfigurację z [SUPABASE_SETUP.md](SUPABASE_SETUP.md) przez sekrety usługi lub plik środowiskowy poza repozytorium. Obraz korzysta z katalogu i Auth po uruchomieniu, bez przekazywania kluczy do kompilacji i bez publicznego klucza serwerowego. Ustaw proxy HTTPS na origin autoryzacji i ogranicz logowanie do metadanych żądań. Bez Supabase produkcja pokazuje komunikat o niedostępności. W izolowanych testach użyj jawnego trybu `KURSAVIO_CATALOG_MODE=demo` lub testowego projektu Supabase.

## LMS

Wdróż dodatkowe migracje przed uruchomieniem nowej wersji aplikacji. Prosty serwer reverse proxy przekazuje żądania Range i wyłącza buforowanie prywatnego ruchu na `/nauka`, `/panel` i `/materialy`. Kontroluj typy plików, rozmiary i prywatną konfigurację Storage. Utrzymuj osobne środowisko lokalne dla pilotaży i testów cofnięcia uprawnień. Instalacja Chromium potrzebna do generowania PDF jest odrębnym zadaniem od produkcyjnego obrazu Node. [Przewodnik LMS](LMS.md)

## Egzaminy i certyfikaty

Zastosuj migracje Etapu 4 przed aktualizacją obrazu i skonfiguruj prywatny Storage. Utrzymuj osobne banki produkcyjne i testowe. Zatwierdzenie wystawcy i domeny weryfikacji jest wymagane do wydawania certyfikatów. Po wdrożeniu sprawdź generowanie dokumentu i otwarcie linku QR. [Konfiguracja certyfikatów](CERTIFICATES.md)

## Administracja Etapu 5

Zastosuj migracje `202612030009`–`202612030015` przed przełączeniem aplikacji. Właściciel musi potwierdzić TOTP dla krytycznych operacji. Skonfiguruj atestację biblioteki i limit reverse proxy przed włączeniem przesyłania plików. Ustaw `KURSAVIO_RELEASE` na identyfikator publikowanego wydania. Weryfikuj TLS, wysyłkę poczty i kopie zapasowe przez właściwe narzędzia dostawcy. Produkcyjne operacje wydawania certyfikatów wymagają zatwierdzonego wystawcy, adresu weryfikacji i serwerowego klucza z Etapu 4. [Biblioteka](MEDIA_LIBRARY.md) · [Uprawnienia](ADMIN_PERMISSIONS.md)

## Sprzedaż Etapu 8A

Zastosuj migracje `202612040002`–`202612040005`. Produkcyjny runtime ma domyślne `KURSAVIO_SALES_MODE=off`. Instalacja fixture, sygnowanie lokalnego webhooka i przetwarzanie testowe wymagają środowiska izolowanego, odrębnych kluczy oraz loopback Auth, Supabase i Mailpit. Worker kolejki uruchamia się jako oddzielny proces `npm run commerce:worker`. [Konfiguracja testowa](PAYMENT_SIMULATOR.md) · [Warunki uruchomienia sprzedaży](SALES_LAUNCH_CHECKLIST.md)


## Etap 8B

Etap 8B dodaje migracje `202612040006`–`202612040008`. Lokalne laboratorium wymaga osobnego Supabase, oddzielnych kluczy, serwera bramki i workera. Tryby `sandbox` i `live` są rozpoznawane, a sprzedaż w obu pozostaje zamknięta. [Instrukcja](HOTPAY_CONFIGURATION.md)

## Etap 11

Do sprawdzenia gotowości użyj `/api/health` i `/api/readiness`. Szczegóły dotyczące VFS, przekazania CA i kontekstu opisuje [budowa Docker](DOCKER_BUILD_RELIABILITY.md). Kolejność przyszłego uruchomienia opisuje [plan Etapu 12](DEPLOYMENT_STAGE_12_PLAN.md).
