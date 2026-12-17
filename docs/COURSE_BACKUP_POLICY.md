# Przechowywanie i przekazanie partii kursów

Partię zamyka trwała, odtwarzalna kopia przyjęta przez właściciela. Utrzymuj dwa niezależne egzemplarze szyfrogramu w co najmniej dwóch miejscach. Jednym jest wersjonowany prywatny magazyn pod kontrolą właściciela, a drugim jego lokalny zaszyfrowany dysk albo niezależny magazyn z odrębnymi uprawnieniami i historią. Zachowuj poprzednie wersje, pierwotne manifesty i pokwitowania. Retencję i ewentualne usunięcie zatwierdza właściciel. Środowisko robocze Codex służy do przygotowania i transportu. Trwałość wymaga pobrania i weryfikacji poza nim. [Procedury kopii systemowych](BACKUP_AND_DISASTER_RECOVERY.md)

## Zawartość partii

Jeden prywatny katalog każdej partii zawiera rejestr wydania i pięć osobnych katalogów kursów. Dla każdej wersji zachowaj:

- kompletny i zwalidowany ZIP LMS `kursavio.course/1` z `manifest.json` zawierającym sumy i rozmiary wpisów;
- edytowalne źródła lekcji, podręczników, grafik, arkuszy, projektów i banków pytań, instrukcje odtworzenia oraz wersje wymaganych narzędzi;
- gotowy podręcznik PDF, materiały praktyczne z plikami startowymi i rozwiązaniami, oddzielne paczki projektu, źródła i pliki odtwarzalne zaplanowanych nagrań, napisy lub transkrypcje;
- banki w formacie importu, reguły oceniania i powiązania z właściwą wersją, rejestr źródeł i praw, raport jakości oraz plik `SHA256SUMS` dla pełnego drzewa kursu;
- identyfikatory Studio, wersje, wyniki walidacji, powiązania kurs–lekcja–materiał z prywatnym Storage i informacje potrzebne do odtworzenia w tej samej wersji schematu.

Rejestr partii zawiera kolejny numer, pięć ID i wersji, SHA-256 każdego ZIP, datę, commit aplikacji, wersje narzędzi, listę wymaganych elementów, sposób szyfrowania i status odbioru. Klucze, tokeny, prawdziwe dane kursantów i sekrety aplikacji przechowuj osobno. Poza repo przygotuj osobne katalogi na materiał roboczy, partię gotową do zaszyfrowania i odtwarzanie. Katalogi mają prawa 0700, pliki 0600. Dane egzaminu pozostają w archiwum autorskim i prywatnym schemacie. [Format paczki](COURSE_PACKAGE_FORMAT.md) · [Paczki projektowe](PROJECT_PACKAGE_DOWNLOADS.md)

Paczka ZIP podlega limitom Studio, w tym 40 MiB całego ZIP i 25 MiB pojedynczego wpisu. Większe media przechowuj również jako osobny, prywatny zasób w archiwum. W rejestrze wskaż, w którym kroku powiązać je z wersją i lekcją po imporcie. Przygotowując kopię całej instalacji, dodatkowo zarchiwizuj spójną parę PostgreSQL i Storage. Archiwum partii pozwala ponownie zaimportować kursy. Kopia instalacji zachowuje także konta, uprawnienia, historię nauki i powiązania odtworzone z bazy. [Odtwarzanie usług](BACKUP_AND_DISASTER_RECOVERY.md)

## Przekazanie i bezpieczne odtworzenie

1. Właściciel tworzy parę klucza i certyfikatu na zaufanym urządzeniu, zabezpiecza klucz we własnym magazynie i przekazuje operatorowi **publiczny certyfikat**. Odcisk potwierdza z operatorem innym kanałem. Klucz prywatny pozostaje na urządzeniu właściciela i w jego zaszyfrowanej kopii.
2. Operator sprawdza sumy wszystkich plików i zamraża zestaw. Z istniejącego checkoutu uruchamia polecenia poniżej, wskazując prywatny katalog i nową nazwę pliku. Zestaw przekazania obejmuje szyfrogram i plik z jego SHA-256. Sumę zapisuje się też w potwierdzanym rejestrze odbioru, a nie wyłącznie w tym samym przesyle.

   ```bash
   umask 077
   python3 scripts/ops/sealed-bundle.py seal /prywatny/kursavio/partia-01 \
     /prywatny/kursavio/Kursavio-7R-partia-01-r01.cms /prywatny/certyfikat-wlasciciela.pem
   (cd /prywatny/kursavio && sha256sum Kursavio-7R-partia-01-r01.cms > Kursavio-7R-partia-01-r01.sha256)
   ```

3. W Codex Cloud podaj linki do gotowych plików w tym czacie i użyj **Zapisz jako…** w obsługiwanym kliencie Codex. Właściciel może pobrać gotowy plik przez uwierzytelniony podgląd osobisty, jeżeli plik jest tam udostępniony na czas odbioru. Dla większych archiwów użyj uzgodnionego prywatnego SFTP albo magazynu z prawem pobrania dla właściciela. Porównaj rozmiar i sumę po odczycie. Zapis pliku w katalogu Cloud lub wyłącznie działający link nie rozstrzyga odbioru. W publicznym GitHubie trzymaj kod i dokumentację techniczną bez zawartości prywatnych wydań, kluczy, tokenów i linków z tajnymi parametrami.
4. Właściciel porównuje SHA-256 na własnym komputerze. Na Linuksie używa `sha256sum -c Kursavio-7R-partia-01-r01.sha256`, na macOS `shasum -a 256 -c Kursavio-7R-partia-01-r01.sha256`, a w PowerShell `Get-FileHash .\Kursavio-7R-partia-01-r01.cms -Algorithm SHA256`. Następnie odtwarza kopię do nowego prywatnego katalogu i sprawdza pliki wewnętrzne. Nie przenosi klucza na VPS ani Cloud.

   ```bash
   python3 scripts/ops/sealed-bundle.py recover /prywatny/kursavio/Kursavio-7R-partia-01-r01.cms \
     /prywatny/kursavio/proba-odtworzenia-01 /prywatny/certyfikat-wlasciciela.pem /prywatny/klucz-wlasciciela.pem
   ```

5. Sprawdź manifest wszystkich kursów, ponów `courses:dry-run` dla całej odtworzonej partii i otwórz reprezentatywny PDF i materiał każdego kursu. Dla pełnego odbioru wykonaj import do odseparowanego Studio i kontrolę prywatnych zasobów. Po weryfikacji skopiuj szyfrogram do drugiego niezależnego miejsca i potwierdź jego sumę po pobraniu. Powtórz próbę po zmianie narzędzi, nośnika lub klucza. Zachowaj zatwierdzoną kopię każdej wcześniejszej wersji w rejestrze.
6. Pokwitowanie obejmuje numer partii i rewizję, rozmiar szyfrogramu, SHA-256, datę, dwa kontrolowane miejsca, wynik odtworzenia i osobę potwierdzającą. W rejestrze ogólnym wystarczą identyfikatory pokwitowań oraz wynik. Jeśli kopia lub odczyt się nie powiodły, popraw bieżącą partię i wstrzymaj start następnej do czasu nowego pokwitowania.

## Wynik próby syntetycznej 7R.0

Próbka SN-99070 zawierała jeden moduł, jedną lekcję, prywatny bank z jednym pytaniem, CSV, pięciostronicowy PDF, `import.zip`, źródła, raport QA i manifesty. Dry run zgłosił zero ostrzeżeń. Niezależne przeliczenie CSV dało 41 zł. Przygotowano szyfrogram testowym certyfikatem, a przez Chromium pobrano rzeczywisty ZIP przekazania do oddzielnego katalogu. Z pobranej kopii sprawdzono SHA-256, odszyfrowano pliki oddzielnym kluczem próby, porównano całe wydanie i powtórzono dry run. Zmieniony szyfrogram został odrzucony bez pozostawienia katalogu odtworzenia.

Rozmiar ZIP przekazania wyniósł 259 590 bajtów. Suma SHA-256 ZIP to `e2c5aa6c56019c738110fe6dde4b4903e1bb8b06d810dc51c0495aaf50c353c0`. Wewnątrz znajduje się osobna suma pliku CMS `7abe685769e2d837e0c95487e89d37563e84b1c7ac33ed579153b31e2ea74e29`. Próbka jest dostępna do zapisania na własnym komputerze z załączonego w rozmowie linku. Wynik laboratoryjny potwierdza drogę techniczną. Potwierdzenie pobrania przez właściciela i konfiguracja dwóch trwałych miejsc są otwarte przed pierwszą partią. [Raport gotowości](COURSE_PRODUCTION_MASTER_PLAN.md#gotowość-do-partii-01)
