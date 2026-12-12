# Kopie zapasowe i odtwarzanie Kursavio

## Trwałe wydanie kursów

Repozytorium Git zawiera kod i dokumentację. Dla każdej nowej partii operator przygotowuje prywatny katalog wydania z oryginalnymi paczkami, źródłami, PDF, materiałami edytowalnymi, bankami pytań, projektami, grafikami oraz istniejącymi nagraniami. Historia wersji ma wymieniać identyfikator kursu, wersję, status, zakres, źródło i powiązania w Storage. Wiersz z brakiem nagrania lub innego wymagania wymaga udokumentowanej decyzji przy odbiorze. Z obiektami powiąż migawkę PostgreSQL i Storage z tego samego okna zapisu.

Na zaufanym komputerze właściciela wygeneruj certyfikat i klucz kopii. Klucz trzymaj poza VPS w zaszyfrowanym magazynie, z kopią kontrolowaną przez właściciela. VPS potrzebuje wyłącznie certyfikatu publicznego. Przykład przygotowania odbiorcy.

```bash
umask 077
openssl req -x509 -newkey rsa:3072 -days 730 -subj '/CN=Kursavio Backup Owner' \
  -keyout /PRYWATNA_SCIEZKA/owner-key.pem -out /PRYWATNA_SCIEZKA/owner-recipient.pem
```

Narzędzie `sealed-bundle.py` pakuje pełną partię do jednego pliku i umieszcza w środku manifest nazw, rozmiarów i SHA-256. Pakiet stosuje CMS z AES-256-GCM i odbiorcę X.509. Plik powstaje poza repozytorium. Potwierdź jego sumę zgodnie z zewnętrznym rejestrem właściciela.

```bash
python3 scripts/ops/sealed-bundle.py seal /PRYWATNY_KATALOG/partia \
  /PRYWATNY_KATALOG/Kursavio-partia-2026-001.cms /PRYWATNY_KATALOG/owner-recipient.pem
sha256sum /PRYWATNY_KATALOG/Kursavio-partia-2026-001.cms
python3 scripts/ops/sealed-bundle.py recover /PRYWATNY_KATALOG/Kursavio-partia-2026-001.cms \
  /PRYWATNY_KATALOG/proba-odczytu /PRYWATNY_KATALOG/owner-recipient.pem /PRYWATNY_KATALOG/owner-key.pem
```

Przechowuj dwa niezależne egzemplarze szyfrogramu, z których jeden jest poza VPS i poza środowiskiem roboczym. Co najmniej jeden zasób kontroluje bezpośrednio właściciel. Całą partię pobiera się jako jeden plik w prywatnej sesji SFTP albo z zatwierdzonego magazynu z dostępem wyłącznie dla wskazanych osób. Odbiorca sprawdza sumę, odszyfrowuje i porównuje historię ze zgłoszeniem wydania. Odnotowanie dwóch kopii i próby odczytu kończy odbiór partii. Historyczne archiwa podlegają osobnej weryfikacji. [Odzyskanie wydań 7A–7C](PRIVATE_ARCHIVE_RECOVERY.md)

## Codzienna kopia stagingu

- Własny Supabase używa zatrzymanej migawki nazwanego wolumenu PostgreSQL i plikowego Storage. Zachowuje konfigurację, obrazy źródłowe i sumy. W oknie nocnym skrypt zatrzymuje wejście, aplikację i aktywne workery przed zatrzymaniem usług danych. Po zebraniu plików startuje usługi, które działały. Przy błędzie zachowuje prywatne pliki diagnostyczne.
- Dla zewnętrznego projektu uruchom kopie i retencję dostawcy. Hostowy eksport wykonuje `pg_dump` oraz odczyt obiektów przez HTTPS S3 ze stagingowym profilem tylko do odczytu. Wymaga zweryfikowanego znacznika bazy, kontroluje bezpieczne klucze obiektów i porównuje liczbę oraz dostępny rozmiar z metadanymi. Zaplanuj wspólne okno bez zapisów niezależnych od aplikacji, w tym przez panel dostawcy i integracje. Skonfiguruj `PGSERVICEFILE`, `KURSAVIO_STAGING_DATABASE_ID`, `KURSAVIO_S3_ENDPOINT` i `KURSAVIO_S3_PROFILE`. Dane dostępu trzymaj wyłącznie w plikach profili 0600.
- Szyfrogram i zewnętrzny SHA-256 trafiają do odrębnego serwera SFTP. Sprawdź jego fingerprint i przypnij go w `known_hosts` konta kopii. Skrypt pobiera przesłaną kopię roboczą i sprawdza sumę przed zmianą nazwy na pozycję gotową. Zdalne konto ma dostęp tylko do wyznaczonego katalogu kopii. Odrębny właścicielski proces zatwierdza retencję w magazynie z blokadą usuwania. Lokalna rotacja dotyczy tylko automatycznych pakietów stagingu po udanym wysłaniu, domyślnie po 14 dniach. Wartość `0` w konfiguracji utrzymania wyłącza lokalną rotację.
- Własny Supabase wymaga dostępnego obrazu pomocniczego `ghcr.io/supabase/mailpit:v1.31.3` do odczytu wolumenów. Przygotuj go świadomie na hoście. Ustaw pliki `deploy/systemd/kursavio-backup.service`, `kursavio-backup.timer` i `kursavio-backup-alert.service` w `/etc/systemd/system`, potem uruchom `sudo systemctl daemon-reload`. Po pierwszej sprawdzonej kopii włącz `sudo systemctl enable --now kursavio-backup.timer`. Timer startuje od 02:15 UTC z odchyleniem do 15 minut. Błędy trafiają do dziennika systemowego i opcjonalnie na ustalony adres przez skonfigurowane lokalne `sendmail`. Wykonaj próbę alarmu przed uznaniem, że powiadomienia docierają. W przeglądzie uwzględnij okno niedostępności, miejsce na kopię oraz czas od ostatniego sukcesu.
- Przed migracją uruchom `deploy/release.sh apply --staging-approved`. Dla zewnętrznego Supabase dodatkowo wskaż rzeczywiście utworzony punkt odtworzenia dostawcy. Raport wydania zapisuje identyfikator punktu, commit i wyniki smoke testów.

## Procedura odtworzenia

1. Zamroź ruch i zachowaj aktualną bazę do analizy. Na oddzielnym hoście testowym pobierz szyfrogram i SHA-256, porównaj sumę z rejestrem, odszyfruj do nowego prywatnego katalogu przez `recover`. Klucza nie przenoś na zwykły VPS. Sprawdź i zapisz czas odtwarzania.
2. Dla kopii plikowej wykonaj `bash scripts/lab/course-backup.sh verify KATALOG` oraz `restore-volumes KATALOG`. Podłącz **nowe** wolumeny PostgreSQL i Storage jako zewnętrzne w nowej instalacji Compose, z tymi samymi ścieżkami `/var/lib/postgresql/data`, `/mnt` i identyfikatorem `TENANT_ID`. Z rejestru wybierz zgodne obrazy, ustawienia backendu plikowego i ten sam commit aplikacji. Przywróć ustawienia i sekrety z zatwierdzonej osobnej kopii. Przy odtwarzaniu istniejącej bazy pierwsze uruchomienie wykonaj bez migracji i bez zasiewania.
3. Dla Supabase zarządzanego użyj odtworzenia kopii dostawcy w nowym projekcie zgodnie z jego procedurą. Eksport SQL i kopia bajtów są niezależną drogą odzyskania. Przy odtwarzaniu obiektów przez Storage API nadaj prywatność zasobnikom i odtwarzaj według oryginalnego klucza. Zachowaj polityki i ograniczenia bazy. Przed odbiorem porównaj powiązania w `storage.objects`, wersje danych i licencje z inwentarzem. Przepisanie obiektów bez uzgodnienia z metadanymi wymaga korekty przed uruchomieniem.
4. Uruchom bazę, Auth, REST i Storage, potem aplikację za prywatnym proxy, z wyłączoną sprzedażą i wysyłką zewnętrzną. Potwierdź `health`, `readiness`, test logowania z MFA, dostęp do materiału przez uprawnionego kursanta, odmowę dla obcego konta, odczyt PDF i stan egzaminów. Porównaj SQL inwentarza, SHA-256 rzeczywistego pobrania ze Storage, liczbę kursów i historię wersji. Na końcu sprawdź proces workerów i działanie rollbacku obrazu. Publikacja i migracje po odtworzeniu wymagają osobnego zatwierdzenia.
5. Udokumentuj RPO i RTO po wykonaniu pełnej próby. Nocny harmonogram daje cel RPO do 24 godzin pod warunkiem potwierdzonej, codziennej kopii. Zmierzonego RTO całej instalacji obecnie brak.

W Etapie 12A przeprowadzono zaszyfrowanie i odszyfrowanie syntetycznej pary bazy i materiałów, weryfikację manifestów i próbę odrzucenia zmienionego szyfrogramu. Dostępny Cloud nie miał miejsca na nową, odseparowaną instalację PostgreSQL, Auth, Storage i aplikacji. Poprzednia próba odtworzyła bazę oraz bajty wolumenów, a bieżący staging aplikacyjny i prywatny Storage były testowane w istniejącym laboratorium. [Raport](STAGE_12A_REPORT.md)

## Odbiór transportu i katalogów w 12B

Przygotuj dziesięć prywatnych katalogów poza checkoutem. Powtórz ten układ na trwałym dysku właściciela lub w zatwierdzonym magazynie. Lokalny katalog prób Cloud jest roboczy.

```bash
install -d -m 700 "$HOME/kursavio-sejf"
for d in oryginaly paczki-lms podreczniki materialy-zrodlowe projekty nagrania banki-pytan manifesty kopie-postgresql kopie-storage; do
  install -d -m 700 "$HOME/kursavio-sejf/$d"
done
```

`deploy/transfer-backup.sh` stosuje tę samą procedurę odczytu zwrotnego co kopia okresowa. Możesz wskazać prywatny plik SSH przez `KURSAVIO_BACKUP_SSH_CONFIG`, np. z niestandardowym portem, osobną tożsamością i plikiem z przypiętym odciskiem hosta. Lokalny test 12B przesłał zaszyfrowaną próbkę po SFTP, odczytał ją zwrotnie i zweryfikował odzyskane bajty. Odbiorca Mailpit potwierdził alarm kopii wysłany przez lokalny adapter SMTP. Osobno przywrócono PostgreSQL i Storage wraz z GoTrue, PostgREST i aplikacją na nowych portach. Zachowanie ścieżki `/mnt` i identyfikatora backendu było konieczne do odczytu bajtów. W teście pełnej ścieżki aplikacji uprawniony kursant pobrał próbkę po podpisanym przekierowaniu, a gość i obce konto uzyskali odmowę. Właściwe konto SFTP poza VPS, docelowy timer, alarm u właściciela i RTO/RPO osobnej instalacji pozostają do potwierdzenia. [Raport 12B](STAGE_12B_REPORT.md)
