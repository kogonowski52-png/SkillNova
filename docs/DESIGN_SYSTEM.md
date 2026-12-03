# System wizualny Kursavio

Kursavio to Akademia Kompetencji Online z domeną produkcyjną [kursavio.pl](https://kursavio.pl). Hasło marki brzmi „Wiedza, która otwiera możliwości.” Znak litery K tworzą proste płaszczyzny z koralowym detalem. [Wersja na jasnym tle](../public/brand/logo-light.svg) wykorzystuje ciemny logotyp, a [wersja na ciemnym tle](../public/brand/logo-dark.svg) biały. [Sam znak](../public/brand/mark.svg) jest używany w faviconie i metadanych organizacji.

| Rola                           | Kolor     |
| ------------------------------ | --------- |
| Tekst                          | `#171d33` |
| Tekst pomocniczy               | `#525970` |
| Powierzchnia strony            | `#fcfbf8` |
| Obramowania                    | `#e8e5e5` |
| Indygo                         | `#5846d9` |
| Linki i stany aktywne          | `#4936c4` |
| Lawendowa powierzchnia         | `#f0ecff` |
| Ciemny granat                  | `#151a30` |
| Koralowy akcent na ciemnym tle | `#ffc6ae` |

Plus Jakarta Sans Variable odpowiada za nagłówki, Manrope Variable za treść i nawigację. Lokalne podzbiory Latin i Latin Extended obsługują polskie znaki. Licencje OFL fontów są w `public/fonts`. Ikony pochodzą z Lucide, a przyciski korzystają z wzorca Slot/CVA shadcn/ui. Wzór certyfikatu wykorzystuje papierową kolorystykę i czytelne oznaczenie statusu dokumentu.

## Fotografia i okładki

Fotografia otwierająca oraz 100 ilustracji katalogu są oryginalnymi zasobami wygenerowanymi dla tego projektu. Przedstawione osoby są częścią ilustracji. Każda zapowiedź ma własny plik WebP o wymiarach 528 × 296 w `public/images/courses`, nazwany tak samo jak slug kursu. Okładki dobieramy po obiekcie przewodnim tematu, kompozycji i palecie. Materiały wykorzystują m.in. makiety arkuszy i edytorów, fotografię przedmiotową oraz papierową scenografię. Pliki nie zawierają znaków towarowych narzędzi. Wzmianki o narzędziach należą do tekstowych tytułów kursów.

Ikony kategorii mają kod kolorystyczny niezależny od koloru okładki. Karty zachowują stałe miejsce ceny i akcji. Na stronie kursu okładka prowadzi do panelu ceny, zawartości i dostępności. Układ telefonu umieszcza panel przed długim opisem. W menu, kartach i przyciskach stosujemy widoczny fokus, odpowiedniki ikon w etykietach i respektujemy prefers-reduced-motion. Pełny audyt WCAG 2.2 AA jest odrębnym zadaniem.

## Audyt Etapu 1B

| Obszar            | Zmiana po przeglądzie poprzedniej wersji                                                                                                             |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Otwarcie strony   | Jedno hasło marki i krótki opis typów kursów. Fotografia z ramą i bezpłatną lekcją tworzą spójną kompozycję także na telefonie.                      |
| Nagłówek          | Główna akcja kieruje do rzeczywiście dostępnej lekcji. Konta mają etykietę „w planie”. Mega menu łączy kategorie i przykładowe ścieżki wejścia.      |
| Katalog           | Odrębne obrazy zastąpiły wielokrotnie używane kadry. Cena i wejście do programu mają stałe miejsce na karcie.                                        |
| Szczegóły kursu   | Cena, planowane formaty i dostępność są widoczne u góry. Skróty prowadzą do programu, materiałów i sposobu zaliczenia.                               |
| Ścieżki i pakiety | Ilustrowane otwarcia stron pomagają rozróżnić program w określonym celu od zestawu tematycznego. Karty pokazują skład, kompetencje i planowaną cenę. |
| Certyfikat        | Wzór ma oznaczenie dokumentu i przykładowe pola. Tekst obok opisuje warunki uzyskania certyfikatu po wdrożeniu.                                      |

Raport techniczny i wyniki weryfikacji znajdują się w [PROGRESS.md](../PROGRESS.md).

## Środowisko nauki

Panel lekcji ma oddzielną ramę z granatowym tekstem, jasnym papierowym tłem i lawendowymi stanami interakcji. Lewa kolumna prowadzi po modułach, środkowa ma ograniczoną szerokość czytania, a prawa mieści zadania pomocnicze. Na telefonie program staje się wysuwanym dialogiem. Narzędzia trafiają pod lekcję i mają skrót z nagłówka. Tryb ciemny zachowuje hierarchię i wyraźny fokus, a tryb skupienia redukuje nawigację. Tabele przewijają się w obrębie komponentu. [Zrzuty Etapu 3](screenshots/stage-3/)

## Egzaminy i certyfikaty

Egzamin ma neutralną przestrzeń pracy, duże warianty odpowiedzi, numerowaną nawigację, flagę powtórki i wskaźnik zapisu. Statusy są opisane tekstem, z kolorem jako dodatkową informacją. Tryb ciemny zachowuje tę samą hierarchię. Wydruk certyfikatu korzysta z osobnej palety i typografii. [Szablony PDF](CERTIFICATE_DESIGN.md)
