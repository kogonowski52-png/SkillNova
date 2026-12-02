# Wdrożenie

## Node i VPS

Użyj Node.js 24 i lockfile z Git. W środowisku produkcyjnym przekaż `SITE_URL` z poprawnym origin HTTPS przy budowie. Włącz `SITE_INDEXABLE=true` po weryfikacji domeny i decyzji o indeksowaniu. Domyślna konfiguracja wyłącza indeksowanie. Parametry filtrów, nieukończone kursy i panel demo zachowują `noindex` również przy aktywnym indeksowaniu serwisu.

```bash
npm ci
npm run build
```

Polecenie `npm start` kopiuje zasoby do katalogu standalone i uruchamia serwer. Domyślny adres nasłuchu to `127.0.0.1`. Możesz go zmienić przez `SKILLNOVA_BIND`, a port przez `PORT`.

Na VPS użyj menedżera procesów i reverse proxy, które terminują HTTPS, narzucają limity i obsługują logi. Na platformie zgodnej z Next.js wybierz tryb App Router z obsługą Node i optymalizacji obrazów. Sprawdź odpowiedzi katalogu, statycznych zasobów oraz błąd 404.

## Kontener

```bash
docker build --build-arg SITE_URL=https://akademia.example --build-arg SITE_INDEXABLE=false -t skillnova .
docker run --rm -p 127.0.0.1:3000:3000 skillnova
```

Podany adres domeny jest przykładowy. Kontener uruchamia wynik standalone jako użytkownik `node`. Płatności, sekrety i dostawcy zewnętrzni nie są wymagani do uruchomienia Etapu 1.

Jeśli sieć organizacji używa zaufanego proxy TLS, przekaż zestaw certyfikatów CA jako sekret BuildKit. Ogranicza to użycie certyfikatu do instalacji pakietów i zachowuje weryfikację TLS.

```bash
docker build --secret id=npm_ca,src=/ścieżka/do/zaufanych-ca.pem -t skillnova .
```

Jeśli host ma dostęp do rejestru, a proces budowy obrazu korzysta z ograniczonej sieci, najpierw przygotuj cache na hoście. BuildKit montuje go tylko na czas instalacji. npm sprawdza pakiety względem lockfile.

```bash
npm ci --cache /tmp/skillnova-npm
docker build --network=none \
  --build-context npm_cache=/tmp/skillnova-npm/_cacache \
  --build-arg SKILLNOVA_NPM_OFFLINE=true \
  -t skillnova .
```
