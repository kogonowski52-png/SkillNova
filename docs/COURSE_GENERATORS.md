# Generatory

| Polecenie                                                                       | Wejście i wynik                                                                                           |
| ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `npm run courses:template -- /sciezka/nowy SN-016 excel-od-podstaw excel 0.2.0` | Prywatny folder z podstawowymi plikami schematu                                                           |
| `npm run courses:build -- spec.json /sciezka/materialy`                         | XLSX, CSV, DOCX i PPTX z jawnych danych wejściowych                                                       |
| `npm run courses:pdf -- /sciezka/kurs /sciezka/podrecznik.pdf emerald`          | PDF A4 przez Chromium. Można wejść przez uprzednio spakowany ZIP                                          |
| `npm run courses:pack -- /sciezka/kurs /sciezka/paczka.zip`                     | Spakowana i zwalidowana paczka                                                                            |
| `npm run courses:validate -- /sciezka/paczka.zip`                               | Lokalny raport struktury. Alternatywne wejścia to `inspect`, `dry-run` i `report`                         |
| `npm run courses:import -- /sciezka/paczka.zip`                                 | Przesłanie i raport w Supabase. Wymaga tokenu bieżącej sesji redaktora, zatwierdzenie odbywa się w Studiu |

Specyfikacja `build` obejmuje tablice `workbooks`, `csv`, `documents` i `slides`. Skoroszyt ma nazwane arkusze z wierszami liczb, tekstów albo obiektów `{formula,value}`. Składnia pliku OOXML używa wewnętrznych angielskich nazw funkcji i przecinka jako separatora argumentów. W lekcji trzeba osobno podać zapis właściwy dla docelowych ustawień regionalnych aplikacji.

Generator PDF obsługuje okładkę, spis z odsyłaczami, ilustracje, ćwiczenia, słownik i źródła. Studio zapisuje migawkę wersji, zleca workerowi dokument z jedną z trzech palet i pokazuje poprzednie wersje. PDF przechowywany jest prywatnie. Lokalnie ustaw `PLAYWRIGHT_CHROMIUM` na zainstalowany Chromium.

W **Studio → Generatory materiałów** redaktor może wkleić tę samą specyfikację JSON i pobrać prywatny ZIP. Panel przyjmuje do 256 KiB specyfikacji i do 12 wygenerowanych plików o łącznym rozmiarze do 8 MiB. Pliki można następnie dodać do prywatnego magazynu w zwykłym obiegu Studia. Tekstowy wynik formuły zapisany w buforze XLSX zachowuje np. zera w identyfikatorze `008`.
