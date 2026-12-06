# Odzyskanie prywatnych archiwów kursów

Sprawdzono katalog `/workspace/kursavio-private/`, pozostałe dostępne lokalizacje pod `/workspace`, przestrzeń pobrań i dostępne artefakty tej instancji. Katalog prywatny i pliki odbiorcze nie były dostępne. Nie można ustalić stanu poprzedniego środowiska ani kopii właściciela z obecnego środowiska. Historyczne raporty dokumentują wcześniejszy odbiór i podają, gdzie szukać pierwotnych kopii.

| Partia i nazwa archiwum | Oczekiwana suma SHA-256 | Rzeczywista suma | Rozmiar | Dostępność i integralność | Źródło zatwierdzonej kopii do sprawdzenia |
| --- | --- | --- | --- | --- | --- |
| 7A.1 · archiwum odbiorcze partii | Manifest 7A.1 | — | — | Niedostępne, niesprawdzone | Prywatny załącznik rozmowy 7A.1 lub kopia właściciela |
| 7A.2 · archiwum odbiorcze partii | Manifest 7A.2 | — | — | Niedostępne, niesprawdzone | Prywatny załącznik rozmowy 7A.2 lub kopia właściciela |
| 7A.3 · archiwum odbiorcze partii | Manifest 7A.3 | — | — | Niedostępne, niesprawdzone | Prywatny załącznik rozmowy 7A.3 lub kopia właściciela |
| 7B.1 · `Kursavio-7B1-prywatny-odbior.tar.gz` | `SHA256SUMS-odbior.txt` z 7B.1 | — | — | Niedostępne, niesprawdzone | Prywatny załącznik 7B.1 lub kopia z `kursavio-private/stage-7b.1/` |
| 7B.2 · `Kursavio-7B2-prywatny-odbior.tar.gz` | Manifest 7B.2 | — | — | Niedostępne, niesprawdzone | Prywatny załącznik rozmowy 7B.2 lub kopia właściciela |
| 7B.3 · archiwum odbiorcze partii | Manifest 7B.3 | — | — | Niedostępne, niesprawdzone | Prywatny załącznik rozmowy 7B.3 lub kopia właściciela |
| 7C.1 · archiwum odbiorcze partii | Manifest 7C.1 | — | — | Niedostępne, niesprawdzone | Prywatny załącznik rozmowy 7C.1 lub kopia właściciela |
| 7C.2 · `Kursavio-7C2-prywatny-odbior.tar.gz` | `5235f718ec280422189ec4ad7b1ed562f47a55e0b07753f085bc49019badf187` | — | — | Niedostępne, niesprawdzone | Prywatny załącznik rozmowy 7C.2 lub kopia właściciela |

Nazwy i sumy oznaczone nazwą partii wymagają manifestu oryginalnego wydania. Weryfikacji rozmiaru i sumy nie da się wykonać bez rzeczywistych plików. W lokalnym PostgreSQL zapytanie o identyfikatory SN-001–SN-040 i wersję 0.2.0 zwróciło **0 z 40**. Rekordy publicznego katalogu i syntetyczne pilotaże nie zawierają tych wydań.

## Procedura właściciela

1. Otwórz poprzednie prywatne rozmowy Codex dla każdej partii 7A.1–7C.2. Pobierz oryginalne `.tar.gz` oraz odpowiadający mu plik SHA-256 przez **Zapisz jako…**. Jeśli załącznik wygasł, użyj zatwierdzonej kopii właściciela z tamtego odbioru. Zachowaj źródło i pierwotną nazwę w rejestrze.
2. Umieść kopię roboczą każdej partii w oddzielnym katalogu z dostępem wyłącznie dla uprawnionych osób, poza checkoutem. Przed rozpakowaniem wykonaj `sha256sum --check SHA256SUMS-odbior.txt` z katalogu partii, używając rzeczywistej nazwy manifestu. Dla 7C.2 porównaj dodatkowo wynik `sha256sum Kursavio-7C2-prywatny-odbior.tar.gz` z jawną sumą w tabeli. Zapisz rozmiar przez `stat -c '%s' plik.tar.gz`. Przy rozbieżności pozostaw kopię w odseparowanym katalogu i pozyskaj inną kopię.
3. Po pozytywnej weryfikacji obejrzyj listę plików poleceniem `tar -tzf plik.tar.gz`. Wyodrębnij zatwierdzone paczki do prywatnego katalogu. Dla zestawu Studia umieść oryginalne `Excel-od-podstaw.zip` i `ChatGPT-od-podstaw.zip` w wersji 0.2.0 w odseparowanym katalogu QA i wskaż go przez `KURSAVIO_STUDIO_PRIVATE_QA_DIR`.
4. Odtwarzaj wersje w wydzielonej bazie i w prywatnym Storage. Użyj walidacji, dry run i importu Studia z uprawnieniami i MFA. Porównaj stan 40 identyfikatorów, wersji, stanów szkiców i sum materiałów z manifestem. Sprawdź odczyt przez uprawnioną rolę i odmowę na zwykłym koncie. Udokumentuj drugą weryfikację, zachowaj oryginalne archiwa, ich manifesty i kopię zapasową. [Format paczki](COURSE_PACKAGE_FORMAT.md) · [Import i odbiór](COURSE_IMPORT.md)
