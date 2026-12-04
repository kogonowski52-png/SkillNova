# Kursavio · odbiór Etapu 7C.2

Pięć kursów SN-036–SN-040 przeszło walidację, dry run i prywatny import z MFA jako wydanie 0.2.0. Ponowienie tej samej sumy rozpoznało wcześniejsze zadanie. Zachowano siedem poprzednich archiwów i zweryfikowano ich SHA-256. Katalog, ceny, slugi, zasady certyfikacji i publiczne zapowiedzi pozostają zachowane. Kursavio ma **40 ze 100 przygotowanych kursów**, w tym komplet 10 prywatnych szkiców graficznych. Recenzja, publikacja oraz sprzedaż pozostają odrębnymi decyzjami.

| Kurs | Moduły / lekcje | PDF CLI / worker | Ilustracje | Projekty / szablony / pliki graficzne | Wideo / czas / audio źródłowe | Ćwiczenia / pytania quizu / egzaminu | Czas | Cena |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| SN-036 Tworzenie grafik reklamowych | 8 / 32 | 66 / 67 | 33 | 3 / 15 / 93 | 2 / 2:08 / 0 | 33 / 32 / 64 | 14 h 45 min | 39,99 zł |
| SN-037 Identyfikacja wizualna marki | 8 / 32 | 59 / 59 | 30 | 3 / 18 / 105 | 2 / 2:08 / 0 | 33 / 32 / 64 | 15 h 01 min | 39,99 zł |
| SN-038 Fotografia produktowa | 7 / 28 | 59 / 59 | 37 | 3 / 3 / 56 | 2 / 2:08 / 0 | 29 / 28 / 56 | 12 h 57 min | 29,99 zł |
| SN-039 CapCut od podstaw | 7 / 28 | 53 / 53 | 22 | 3 / 6 / 9 | 9 / 8:08 / 6 | 29 / 28 / 56 | 12 h 59 min | 29,99 zł |
| SN-040 Projektowanie e-booków | 8 / 32 | 61 / 61 | 29 | 3 / 12 / 129 | 2 / 2:08 / 0 | 33 / 32 / 64 | 14 h 47 min | 29,99 zł |

Próg egzaminu w pięciu nowych wydaniach wynosi 80%. Wideo obejmuje 17 klipów w kursach, łącznie 16 min 40 s. Liczba audio SN-039 obejmuje oddzielne WAV z mową i tłem, dołączone do prywatnych źródeł. Dwa wcześniejsze kursy Canva oraz Figma, Photoshop i projektowanie logo nadal wymagają prób w odpowiednich narzędziach. Do SN-035 przygotowano dodatkowe polskie MP3 o długości 85 s, z autorską transkrypcją i syntetycznym głosem. Ścieżka pozostaje w oddzielnym odbiorze przed przypięciem do właściwego wydania.

## Rzeczywiste próby

- **Kampanie.** Trzy firmy korzystają z odrębnych kompozycji w pięciu formatach. Ustalono pola spadu 216 × 303 mm i cięcia A4 210 × 297 mm w trzech demonstracyjnych PDF RGB. Porównanie sześciu SVG potwierdziło, że między A i B zmienia się wyłącznie nagłówek. Próba fizyczna druku, profil i specyfikacje serwisów są otwarte.
- **Identyfikacja.** Trzy systemy mają po sześć zastosowań, 18 edytowalnych szablonów i po 13 stron księgi z 11 odsyłaczami. Skontrolowano pary kolorów, edytowalne pola, wydruk próbny w PDF i księgi. Odbiór fizyczny opakowań, praw oraz podobieństw pozostaje otwarty.
- **Fotografia.** W Blender Cycles 4.3.2 przygotowano 12 symulacji na trzech modelach i 10 schematów. Parametry opisują sceny 3D. Fizyczna sesja nie była możliwa w chmurze. Trzy lokalne korekty zmieniły 540, 540 i 545 pikseli, przy zerowej liczbie zmian poza maskami. Oddano osobne PNG, źródła i porównania WebP/JPEG. GIMP otworzył trzy dwuwarstwowe ORA i pozwolił zmienić widoczność warstwy korekty.
- **Montaż.** FFmpeg złożył filmy 36, 72 i 54 s. Dołączono 12 oryginalnych animowanych klipów źródłowych, pliki SRT i CSV, storyboardy, osobną mowę syntetyczną i autorskie podkłady WAV. Z rozpakowanej kopii MLT wyrenderowano 36-sekundową oś obrazu pierwszego projektu. Pięć lokalnych instruktaży ma po 64 s. Rzeczywisty CapCut, uprawnienia planu i wymagania kanałów czekają na odbiór.
- **Publikacje.** PDF mają 20, 22 i 32 strony, działający spis i przejście powrotne. Źródła DOCX i Markdown dają się edytować. Trzy EPUB przeszły EPUBCheck 5.2.1. Sprawdzono rzeczywiste XHTML w Chromium od 320 px, kliknięto odsyłacz i przetestowano powiększenie tekstu. Odbiór na czytnikach sprzętowych i pełna walidacja PDF/UA pozostają otwarte.

Zarejestrowano cztery rzeczywiste użycia ImageGen. Fotografie syntetyczne, rendery, rysunki wektorowe, korekty i synteza mowy mają odrębne pochodzenie. Materiały praw i oznaczeń czekają na niezależny odbiór. Podręczniki wykonano istniejącym generatorem, sprawdzając render wszystkich stron. Cztery tytuły mają taką samą liczbę stron w CLI i workerze. W SN-036 są 66 i 67 stron. Obie kopie przeszły odczyt i kontrolę spisów, a rozbieżność paginacji pozostaje udokumentowana. [Standard publikacji](EBOOK_PRODUCTION_STANDARD.md) · [Próby zdjęć i wideo](PHOTO_VIDEO_REVIEW_CHECKLIST.md)

## Aplikacja

Osobne pobieranie przyjmuje wybrane grafiki i media. Zachowano 12 MiB dla ZIP i 96 MiB wspólnego budżetu dekompresji, kontrolę powiązania z lekcją i wydaniem, prywatny Storage, SHA-256, MFA dwóch operatorów, wymuszony załącznik i audyt. Trzy większe źródła 7C.1 rozdzielono logicznie. Pięciu wersjom SN-031–SN-035 przypięto 32 paczki, gotowe do niezależnego odbioru. Odczyt właściciela, zgodność bajtów i odmowę na zwykłym koncie potwierdzono. Pierwotne pliki PDF i ICO pozostały w zachowanym odbiorze 7C.1. Nadanie dostępu przetestowano na wydzielonym syntetycznym kursie. [Procedura prywatnych paczek](PROJECT_PACKAGE_DOWNLOADS.md)

Zaliczone są lint, typecheck, build, 63 testy Vitest, 12 testów publicznych tras Chromium i 28 scenariuszy PostgreSQL/Supabase. Pięć szkiców otrzymało prywatne zrzuty programu, ćwiczeń, materiałów, wideo, ofert, egzaminów, telefonu i trybu ciemnego. Wyniki źródłowe oraz arkusze kontroli znajdują się w prywatnym archiwum. Etap 8 ma plan techniczny bez wdrożenia koszyka, zawierania umów i uruchomienia płatności. [Gotowość 40 kursów](LAUNCH_READINESS_FIRST_40.md) · [Etap 8](PAYMENTS_STAGE_8_PLAN.md)
