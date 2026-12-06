# Odzyskanie prywatnych archiwów kursów

Audyt Etapu 11.2 objął dostępne katalogi, pobrania, historię plików Git oraz wolumeny bieżącego Docker Engine. Osiem archiwów i dwie paczki QA nie są dostępne w tej instancji. W poprzednich prywatnych rozmowach Codex mogą istnieć zatwierdzone odnośniki. Do tych rozmów i kopii właściciela nie było dostępu z bieżącej sesji. [Wynik audytu wszystkich 40 kursów](STAGE_11_2_RECOVERY_REPORT.md)

| Partia | Nazwa / fraza do wyszukania | Manifest lub oczekiwana suma | Źródło nazwy i kopii |
| --- | --- | --- | --- |
| 7A.1 | `Kursavio-7A1-prywatny-odbior.tar.gz` * | `SHA256SUMS.txt` | Prywatna rozmowa o wydaniu 7A.1, commit `c8b02f1`. Zawiera też kopie materiałów z Etapu 6. |
| 7A.2 | `Kursavio-7A2-prywatny-odbior.tar.gz` * | Manifest 7A.2 | Prywatna rozmowa o wydaniu 7A.2, commit `5393664`. |
| 7A.3 | `Kursavio-7A3-prywatny-odbior.tar.gz` * | Manifest 7A.3 | Prywatna rozmowa o wydaniu 7A.3, commit `e55ca72`. |
| 7B.1 | `Kursavio-7B1-prywatny-odbior.tar.gz` | `SHA256SUMS-odbior.txt` | Potwierdzona nazwa. Poprzedni katalog `/workspace/kursavio-private/stage-7b.1/`, commit `824e3df`. |
| 7B.2 | `Kursavio-7B2-prywatny-odbior.tar.gz` | Manifest 7B.2 | Potwierdzona nazwa. Prywatna rozmowa o wydaniu 7B.2, commit `33f6965`. |
| 7B.3 | `Kursavio-7B3-prywatny-odbior.tar.gz` * | Manifest 7B.3 | Prywatna rozmowa o wydaniu 7B.3, commit `9a8e23e`. |
| 7C.1 | `Kursavio-7C1-prywatny-odbior.tar.gz` * | Manifest 7C.1 | Prywatna rozmowa o wydaniu 7C.1, commit `f4ed5d2`. |
| 7C.2 | `Kursavio-7C2-prywatny-odbior.tar.gz` | `5235f718ec280422189ec4ad7b1ed562f47a55e0b07753f085bc49019badf187` | Potwierdzona nazwa i oczekiwana suma. Prywatna rozmowa o wydaniu 7C.2, commit `6b24ff0`. |

\* Odtworzona fraza wyszukiwania według udokumentowanego wzorca. Pełnej nazwy tych pięciu plików trzeba szukać w oryginalnym odnośniku lub manifeście. Dla wszystkich ośmiu archiwów rzeczywista suma i rozmiar czekają na weryfikację.

## Odzyskanie oryginalnych wersji

1. Otwórz prywatne rozmowy Codex lub prywatny dysk z odbiorami w tabeli. Pobierz każde archiwum, jego oryginalny plik sum i zbiorczy manifest partii na dysk kontrolowany przez właściciela. W obsługiwanym kliencie Codex użyj **Zapisz jako…**. Jeśli nadal masz dostęp do starej maszyny, odczytaj prywatny katalog i skopiuj pliki wraz z manifestami. Zapisz źródło, nazwę, rozmiar i sumę po pobraniu. Jeśli odnośniki wygasły i stare środowisko jest niedostępne, potrzebna jest kopia przechowywana przez właściciela. W tym czacie wystarczy przekazać prywatny dostęp do oryginałów i manifestów.
2. W odseparowanym katalogu poza repozytorium porównaj `sha256sum PLIK` z oczekiwaną sumą z uwierzytelnionego manifestu. Dla 7C.2 sprawdź także sumę z tabeli. Przed rozpakowaniem odrzuć ścieżki bezwzględne, elementy `..`, duplikaty, dowiązania i wpisy urządzeń. Porównaj oczekiwany rozmiar po rozpakowaniu z dostępnym miejscem. Użyj świeżego katalogu roboczego i narzędzia z filtrem bezpiecznego rozpakowania. Zachowaj oryginał. Dopuszczone przez manifest paczki poddaj istniejącej walidacji ZIP, bez uruchamiania zawartego w nich kodu, w tym makr.
3. Dla QA odszukaj pierwotne `Excel-od-podstaw.zip` i `ChatGPT-od-podstaw.zip`, oba w wersji **0.2.0**. Sprawdź najpierw Etap 6 i jego kopie dołączone do 7A.1. Wskaż katalog plików przez `KURSAVIO_STUDIO_PRIVATE_QA_DIR`. Test wymaga pustej bazy w zakresie tych dwóch wersji, ról, MFA i aktywnego workera do przeprowadzenia pełnego importu. Gdy wersje już istnieją, scenariusz przechodzi drogą inspekcji zamiast części importowej.
4. Dla odzyskania kursów wybierz wszystkie wydania potwierdzone w manifestach i importuj od najstarszej wersji w świeżej bazie, przez walidację, dry run i potwierdzony przez uprawnionego operatora import szkicu w Studiu z MFA. Zestaw kurs, wersję, rozmiar i dokładne SHA-256, podłącz prywatne podręczniki i materiały, sprawdź banki pytań oraz przypnij paczki projektowe do odpowiednich wersji i lekcji. Katalog ma nadal wskazywać tylko zapowiedzi. Porównaj raport SQL z manifestami, pobierz reprezentatywne prywatne obiekty po zalogowaniu i potwierdź odmowę poza uprawnionymi rolami. [Import kursów](COURSE_IMPORT.md) · [Paczki projektowe](PROJECT_PACKAGE_DOWNLOADS.md)

## Kompletna kopia instalacji Docker z plikowym Storage

Procedura zachowuje fizyczny katalog PostgreSQL, dane i role, konfigurację PostgreSQL, wszystkie bajty plikowego Storage w `/mnt`, wersje obrazów, commit aplikacji i manifest SHA-256. Codzienna kopia powinna trafić na szyfrowany nośnik lub do prywatnego magazynu z kontrolą dostępu. Zapisz osobno ustawienia aplikacji, Supabase i workerów oraz ich sekrety w magazynie właściciela. Przy zewnętrznym Storage S3 użyj wersjonowanego eksportu wszystkich prywatnych obiektów z pełnym rejestrem kluczy, wersji i sum w tym samym oknie bez zapisu. Poniższe polecenie plikowe jest przeznaczone dla nazwanych wolumenów Docker.

1. Przygotuj okno serwisowe. Wstrzymaj zapisy aplikacji, importerów, workerów i procesów okresowych. Poczekaj na zakończenie trwających zadań. Zatrzymaj Storage i PostgreSQL w tej kolejności, w tej samej instalacji. Wykonaj z repozytorium poniższe polecenia ze ścieżką do nowego prywatnego katalogu poza Git.

   ```bash
   bash scripts/lab/course-backup.sh backup KONTENER_DB KONTENER_STORAGE /prywatny/kursavio/kopia-YYYYMMDD
   bash scripts/lab/course-backup.sh verify /prywatny/kursavio/kopia-YYYYMMDD
   ```

2. Po weryfikacji zabezpiecz kopię i przywróć kolejno PostgreSQL i Storage, następnie Auth, REST, aplikację oraz workery. Zachowaj pliki z okna kopii i rejestr osoby wykonującej.
3. W nowej instalacji użyj tej samej głównej wersji PostgreSQL, obrazu zgodnego z `images.txt` i ustawień odpowiadających kopii. Uruchom `bash scripts/lab/course-backup.sh restore-volumes /prywatny/kursavio/kopia-YYYYMMDD`. Skrypt zweryfikuje manifest i tar, utworzy dwa nowe nazwane wolumeny i porówna bajty oraz uprawnienia z kopią.
4. Podłącz **nowe** wolumeny do nowej konfiguracji Compose jako `external: true`, z nazwami wypisanymi przez skrypt. Ścieżki montowania to `/var/lib/postgresql/data` oraz `/mnt`. Sprawdź konfigurację z `postgres-config.tgz` i dopasuj bezpieczne ustawienia sieci, TLS i nazwy usług do nowej instalacji. Z magazynu sekretów odtwórz spójne dane Auth, podpisy i ustawienia Storage, w szczególności identyfikator tenanta i ścieżkę backendu. Najpierw uruchom odseparowane PostgreSQL i Storage, następnie Auth, REST i aplikację z wyłączoną sprzedażą, wysyłką zewnętrzną i indeksowaniem. Połącz się przez prywatną sieć.
5. Wykonaj `scripts/lab/course-inventory.sql` przez psql, sprawdź uprawnienia i MFA oraz porównaj próbkę obiektów z manifestem kopii. Zatwierdź odtwarzanie dopiero po porównaniu wszystkich wersji i powiązań oraz próbie prywatnego odczytu. Dotychczasową instalację i oryginały pozostaw dostępne do uzgodnionego rollbacku.
