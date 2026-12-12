# Instalacja stagingu Kursavio na VPS

Profil wyjściowy to 6 vCPU, 12 GB RAM i 100 GB NVMe, Ubuntu 24.04 LTS, Docker Engine, Compose v2 oraz Node.js 24 do pracy z repozytorium. Obraz aplikacji zawiera Node 24. Profil przeznaczamy do próby odtworzenia i pomiaru z prawdziwymi danymi. [Pomiary](LOAD_TEST_REPORT.md)

## Pierwsze połączenie w Etapie 12B

Do uruchomienia potrzebne są adres VPS, użytkownik SSH i zaufany odcisk klucza hosta z konsoli dostawcy. Poproś o klucz publiczny osoby uruchamiającej staging i dodaj go do wskazanego konta przez konsolę dostawcy. Klucz prywatny zostaje u jego właściciela. Dodaj do `~/.ssh/known_hosts` klucz hosta zweryfikowany w konsoli dostawcy. Potem nawiąż pierwszą sesję z wymuszoną kontrolą klucza hosta.

```bash
ssh -o StrictHostKeyChecking=yes -i ~/.ssh/kursavio UZYTKOWNIK@ADRES_IP
```

Najpierw sprawdź logowanie drugą, niezależną sesją oraz dostęp przez konsolę. Dopiero wtedy zmieniaj reguły SSH lub zapory. Ustaw proponowany `staging.kursavio.pl` i odnawianie HTTPS tylko po odrębnej zgodzie właściciela na DNS. Lokalna próba HTTPS z osobnym CA nie ustanawia domeny VPS. Monitoruj `docker stats --no-stream`, `df -h`, `free -h`, `compose ps` i logi `monitor`; limity i rotacja logów kontenerów znajdują się w deklaracjach. [Raport 12B](STAGE_12B_REPORT.md)

## 1. Serwer i pierwsze logowanie

1. Po decyzji o zakupie wybierz serwer z tym profilem, oddzielną usługę kopii poza nim i osobny projekt do stagingu. W panelu VPS zapisz odcisk klucza hosta. Połącz się poleceniem `ssh -i ~/.ssh/kursavio USER@ADRES_IP` i porównaj odcisk przed zaakceptowaniem. Utwórz użytkownika systemowego `kursavio` z imiennym kluczem SSH. Przetestuj drugą sesję. Następnie wyłącz logowanie hasłem i bezpośrednie SSH roota. Zachowaj dostęp przez konsolę dostawcy.
2. W zaporze dostawcy i hosta ogranicz SSH do adresu administratora lub sieci prywatnej. Udostępnij TCP 80 i 443 dla domeny stagingowej. W Ubuntu przed aktywacją UFW dodaj swoje reguły, np. `sudo ufw allow from ADRES_IP_ADMINA to any port 22 proto tcp`, `sudo ufw allow 80/tcp`, `sudo ufw allow 443/tcp` i `sudo ufw enable`. Sprawdź reguły dostawcy również dla IPv6. Porty publikowane przez Docker mogą omijać zaporę UFW. W plikach Compose tylko `edge` publikuje porty.
3. Zainstaluj aktualizacje Ubuntu. Następnie użyj oficjalnej instrukcji instalacji Docker Engine dla swojej wersji Ubuntu. Zainstaluj `docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin` z zatwierdzonego repozytorium Docker. Potwierdź wersje przez `docker version` i `docker compose version`. Dostęp do grupy `docker` daje wysokie uprawnienia na hoście. Nadaj go wyłącznie dedykowanemu administratorowi i kontu wykonującemu kopię.
4. Zainstaluj `git python3 openssl ca-certificates curl apache2-utils openssh-client certbot`, Node.js 24 z zatwierdzonego źródła i, jeśli potrzeba, klienta PostgreSQL oraz AWS CLI dla wariantu zewnętrznego. Utwórz katalogi. Klon pobierz jako użytkownik `kursavio`. Dla prywatnego repozytorium użyj klucza tylko do odczytu. [Dokumentacja Docker Engine](https://docs.docker.com/engine/install/ubuntu/)

   ```bash
   sudo install -d -o kursavio -g kursavio -m 700 /etc/kursavio /var/lib/kursavio
   sudo install -d -o kursavio -g kursavio -m 700 /srv/kursavio /var/lib/kursavio/backup /var/lib/kursavio/release-reports
   sudo install -d -m 755 /var/lib/kursavio/tls /var/lib/kursavio/acme
   sudo -u kursavio -H git clone https://github.com/kogonowski52-png/SkillNova.git /srv/kursavio/app
   ```

## 2. Konfiguracja instalacji

5. Jako `kursavio` przejdź do `/srv/kursavio/app`. Wybierz zweryfikowany commit. Skopiuj po jednym przykładzie z `deploy/` jako `stack.env`, `app.env`, `studio.env`, `auth.env` i `maintenance.env` do `/etc/kursavio`. Ustaw tryb 0600. Wskaż nazwę domeny stagingowej, obrazy z właściwym znacznikiem commita i zweryfikowany digest dla proxy. Wygeneruj unikalny `KURSAVIO_AUTH_FLOW_SECRET` (np. przez `openssl rand -hex 32`). Utwórz użytkownika HTTP Basic Auth interaktywnie przez `htpasswd -cB /etc/kursavio/staging.htpasswd NAZWA`. Hasła przekazuj zaufanym testerom przez prywatny kanał. Plik zawiera hashe. Nadaj prawo odczytu procesowi roboczemu Nginx w kontenerze. Na hoście możesz ustawić 0644 dla samego pliku przy katalogu /etc/kursavio 0700. Sekrety i klucze prywatne zachowują 0600.
6. Wybierz jeden z wariantów. Układ wymaga wolnej podsieci 172.30.242.0/28. Jeśli jest zajęta, zmień ją zarówno w Compose, jak i w listach `allow` w konfiguracji Nginx.

   - **Własny Supabase.** Ustaw `KURSAVIO_VARIANT=self-hosted` w konfiguracji utrzymania. Uruchom `node deploy/init-self-hosted-secrets.mjs /etc/kursavio/self-hosted.keys` i skopiuj wartości do czterech odpowiednich pól `stack.env`. Każda instalacja ma własne klucze i nową bazę. W `auth.env` skonfiguruj osobny SMTP i Turnstile stagingu. W `app.env` podaj odpowiadający mu klucz publiczny Turnstile. Compose dodaje adres i klucz publiczny Supabase. Admin aplikacji potrzebuje osobnej roli i TOTP. Studio Worker ma swój profil, odrębną tożsamość bez roli administracyjnej i klucz atestacji zgodny z bazą. Uruchom profil `studio` dopiero po rejestracji odrębnej sesji technicznej, weryfikacji CAPTCHA dla zwykłych użytkowników i odbiorze workera. [Procedura workera i poczty](STAGING_MAIL_AND_WORKERS.md)
   - **Zewnętrzny Supabase.** Ustaw `KURSAVIO_VARIANT=external` i zachowaj oddzielny, zatwierdzony projekt stagingowy dostawcy. W `app.env` ustaw HTTPS API i publiczny klucz projektu. Włącz potwierdzenia kont, bezpieczną zmianę e-maila, MFA, skonfiguruj Turnstile i przypisz SMTP w panelu. Włącz trzy szablony z `supabase/templates/`, ustaw `Site URL` na domenę stagingu i dodaj tylko dokładne HTTPS `/auth/potwierdzenie` do adresów powrotu. Użyj usługi libpq `kursavio-staging` z `sslmode=verify-full`, zaufanym CA i hasłem w pliku `pgpass` 0600. Po niezależnym potwierdzeniu identyfikatora projektu umieść poniższy znacznik w **tej jednej bazie stagingowej** i wpisz ten sam UUID do `KURSAVIO_STAGING_DATABASE_ID` w konfiguracji utrzymania. Migracja i eksport bez zgodnego UUID zatrzymają się.

   ```sql
   create schema kursavio_deployment;
   revoke all on schema kursavio_deployment from public, anon, authenticated;
   create table kursavio_deployment.staging_target (
     singleton boolean primary key default true check(singleton),
     id uuid not null
   );
   insert into kursavio_deployment.staging_target(id) values ('TUTAJ-WSTAW-WLASNY-UUID');
   ```

## 3. HTTPS, staging i pierwszy odbiór

7. Jeśli właściciel zatwierdzi domenę stagingową, dodaj dla niej właściwy adres w DNS. Najpierw, póki Nginx nie zajmuje portu 80, wystaw certyfikat przez `sudo certbot certonly --standalone -d DOMENA_STAGING`. Przepisz certyfikat i klucz przez `sudo bash deploy/install-tls.sh DOMENA_STAGING /etc/letsencrypt/live/DOMENA_STAGING /var/lib/kursavio/tls`. Po uruchomieniu proxy przełącz odnowienie na webroot `/var/lib/kursavio/acme` poleceniem `certbot reconfigure --cert-name DOMENA_STAGING --webroot -w /var/lib/kursavio/acme`. W hooku wdrożeniowym po udanym odnowieniu uruchom `install-tls.sh` z właściwą ścieżką i przeładuj Nginx przez `compose exec -T edge nginx -s reload`. Przetestuj odnawianie przez `certbot renew --dry-run` po weryfikacji domeny.
8. W katalogu repozytorium załaduj przygotowany, własny plik utrzymania. Dla własnego Supabase uruchom zależności i dopiero potem załóż schemat. Dla wersji zewnętrznej pomiń polecenie uruchomienia bazy.

   ```bash
   set -a
   . /etc/kursavio/maintenance.env
   set +a
   source deploy/common.sh
   compose config --quiet
   # Tylko własny Supabase.
   compose up -d --wait db auth rest storage
   bash deploy/migrate.sh --staging-approved
   compose up -d --wait app edge monitor
   ```

9. Opcjonalnie zasiej **wyłącznie publiczne dane demonstracyjne na świeżym stagingu** po przeglądzie wygenerowanego SQL z `npm run --silent catalog:seed`. Własna baza przyjmuje go przez `compose exec -T db psql -X -U postgres -d postgres -v ON_ERROR_STOP=1`, zewnętrzna przez wcześniej sprawdzoną usługę `kursavio-staging`. Uruchom `bash deploy/release.sh smoke`. Odwiedź HTTPS z użyciem hasła stagingu, sprawdź rejestrację, potwierdzenie poczty z testowym odbiorcą, role, MFA, prywatny odczyt i odmowę dostępu. Skontroluj `compose logs monitor`, przestrzeń dyskową i `scripts/ops/studio-worker-health.sql` po dopuszczeniu tożsamości workera. Sprawdź, czy nie ma żadnych publicznych portów bazy, Auth, REST ani Storage.
10. Commerce Worker ma osobny obraz i plik `compose.commerce-lab.yaml` dla testowego hosta Linux i konfiguracji loopback, zgodnie z bieżącym kontraktem workerów. Do odbioru płatności użyj dotychczasowego runnera z osobnymi portami, syntetycznymi kontami i Mailpit. Live, rzeczywiste wysyłki, reklamy i indeksowanie są wyłączone w stagingu.

## 4. Kopia, aktualizacja i odzyskanie

11. Przygotuj oddzielnego odbiorcę szyfrowania i konto SFTP poza VPS. Ustaw systemd z plików `deploy/systemd/`. Wykonaj pierwszą kopię i test odczytu, włącz timer dopiero po potwierdzeniu ścieżek i powiadomień. [Kopie i odtwarzanie](BACKUP_AND_DISASTER_RECOVERY.md)
12. Przed aktualizacją użyj ręcznie uruchamianego workflow **Kursavio staging candidate** na zatwierdzonym bezpłatnym runnerze. Zapisz SHA obrazu i commit. Opcjonalna publikacja wysyła wyłącznie obrazy kodu do GHCR. Zaktualizuj prywatny plik wskazujący obrazy, zachowując poprzedni plik. Pobierz ten sam commit na VPS. W wariancie zarządzanym utwórz dodatkowo punkt odtworzenia u dostawcy i ustaw `KURSAVIO_RESTORE_POINT`. Uruchom `bash deploy/release.sh apply --staging-approved`. Skrypt robi kopię, weryfikuje powiązanie obrazu z commitem, wykonuje migracje i zapisuje smoke test w prywatnym katalogu.
13. Przy awarii aplikacji zatrzymaj dopływ ruchu do stagingu. Jeśli poprzedni obraz obsługuje aktualny schemat, wskaż jego prywatny plik Compose i wykonaj `bash deploy/release.sh rollback-app --schema-compatible`. Przy niezgodności lub problemie z danymi odtwórz kompletną kopię w odseparowanym projekcie i wykonaj próbę dostępu przed skierowaniem ruchu. [Lista odbioru](PRODUCTION_DEPLOYMENT_CHECKLIST.md)
