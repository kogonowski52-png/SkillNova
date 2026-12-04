# Kursavio · odbiór Etapu 7C.1

Przygotowano pięć kursów graficznych w wersji 0.2.0 i zaimportowano je kolejno jako prywatne szkice z MFA. Wszystkie przeszły walidację, dry run i ponowny import tego samego pliku. Zgodność sześciu wcześniejszych archiwów potwierdzono sumami SHA-256. Stan produkcji wynosi **35 ze 100 zapowiedzi**. Stan publicznego katalogu, ceny i zasady ukończenia zachowano. Pięć nowych wersji czeka na niezależny przegląd. Zamknięcie Etapu 7C.1 obejmuje odbiór prywatny. Płatności pozostają wyłączone.

| ID i kurs | Moduły / lekcje | PDF | Ilustracje w kursie | Projekty / szablony / pliki graficzne | Wideo / audio | Ćwiczenia / pytania quizu / egzaminu | Czas | Cena |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| SN-031 Canva od podstaw | 7 / 25 | 54 | 27 | 1 / 10 / 57 | 1 / 0 | 28 / 25 / 50 | 10 h 29 min | 29,99 zł |
| SN-032 Canva dla zaawansowanych | 8 / 32 | 71 | 35 | 1 / 12 / 76 | 1 / 0 | 33 / 32 / 64 | 14 h 50 min | 39,99 zł |
| SN-033 Photoshop od podstaw | 8 / 32 | 71 | 37 | 3 / 6 / 91 | 1 / 0 | 34 / 32 / 64 | 14 h 50 min | 29,99 zł |
| SN-034 Figma od podstaw | 8 / 32 | 67 | 35 | 3 / 5 / 44 | 1 / 0 | 33 / 32 / 64 | 14 h 52 min | 29,99 zł |
| SN-035 Projektowanie logo | 7 / 28 | 56 | 31 | 5 / 15 / 176 | 1 / 0 | 29 / 28 / 0 | 13 h 10 min | 39,99 zł |

Liczba stron jest identyczna dla CLI i workera. Skontrolowano render każdej z 319 stron obu wydań, klikalne spisy i plansze podglądowe składu. Część końcówek rozdziałów ma dużo białej przestrzeni. Liczba ilustracji uwzględnia diagramy i przykłady w lekcjach. Pliki graficzne obejmują wersje źródłowe i eksporty wg rejestru projektu. Pięć 12-sekundowych MP4 1280 × 720 ma napisy i tekst w LMS. Zweryfikowano ich dekodowanie i rzeczywiste odtwarzanie w Studio. Oddzielnych plików audio nie przygotowano. Zapowiadane audio SN-035 jest pozycją do uzgodnienia z ofertą. SN-035 kończą quizy i projekt. Pozostałe cztery kursy zachowały egzamin z progiem 80%.

## Próby projektów

- **Canva od podstaw.** Kampania fikcyjnej kawiarni Półpiętro obejmuje 16 gotowych kompozycji. W LibreOffice i Inkscape wprowadzono zmiany w PPTX i SVG i ponownie sprawdzono render. Wydruk PDF menu ma fizyczny format A4.
- **Canva dla zaawansowanych.** Kampania Miara Mgły obejmuje 12 postów, 4 banery, ofertę, prezentację i trzy warianty reklamy. Kontrola A/B w źródłach potwierdziła zmianę dwóch linii nagłówka i zachowanie innych elementów kompozycji. Przetestowano zmianę tekstu w PPTX oraz SVG.
- **Photoshop.** Trzy projekty obejmują retusz produktu, baner i obróbkę kolekcji sklepowej. GIMP 3.0.4 wyeksportował i ponownie otworzył po trzy dokumenty PSD i ORA z 3, 4 i 5 warstwami. Sprawdzono nazwy i przełączanie widoczności. Zestaw zawiera 12 prób wejście–wynik. Próba lokalnej korekcji potwierdziła zachowanie pikseli poza maską przed oddzielną korektą światła.
- **Figma.** Trzy własne prototypy lokalne sprawdzono po rozpakowaniu ZIP. Chromium pokrył 18 kombinacji szerokości i projektu, sześć ekranów aplikacji mobilnej, nawigację, fokus, walidację, zmianę danych, filtrowanie i stany błędu. Materiały edytowalne zawierają plansze SVG i PPTX oraz opis odtworzenia w Figma.
- **Projektowanie logo.** Pięć fikcyjnych marek ma brief, moodboard, trzy odrębne kierunki, znak końcowy, wersje do zastosowań i mockupy. Zweryfikowano m.in. eksporty wektorowe PDF, PNG i favicony w rozmiarach 16–48 px. Odbiór prawny podobieństwa znaków pozostaje otwarty.

Dostęp do autoryzowanych środowisk Canva, Adobe Photoshop i Figma oraz wybranych stron pomocy był niedostępny w chmurze. Prywatne raporty oznaczają sprawdzone próby lokalne, materiały syntetyczne, instrukcje odtworzenia i otwarte pytania o plany i funkcje. Zarejestrowano pięć rzeczywistych wywołań ImageGen. Rejestr odnotowuje 769 wpisów pochodzenia i dystrybucji. 132 źródła SVG przeszły kontrolę aktywnej zawartości i zewnętrznych odsyłaczy. Znaki, schematy, układy i obróbka zostały opracowane osobno. Przed sprzedażą potrzebne są niezależne decyzje o prawach do użycia i redystrybucji. [Kryteria odbioru](DESIGN_REVIEW_CHECKLIST.md) · [Polityka zasobów](DESIGN_ASSET_LICENSE_POLICY.md)

## Aplikacja i prywatne wydanie

Zaliczone zostały lint, typecheck, build, 52 testy Vitest, 12 testów publicznych tras Chromium i 28 scenariuszy PostgreSQL/Supabase. Pierwsza seria integracyjna wykryła wygaśnięty klucz lokalnego magazynu certyfikatów. Po jego odnowieniu pełna seria przeszła, także pobieranie certyfikatu przez kursanta i uprawnionego operatora. Kontrola pobrań nowych szkiców potwierdziła 200 dla właściciela oraz 404 dla kursanta i gościa. Materiały obejmują 85 zrzutów ze Studio i widoków kursów oraz 28 zrzutów prototypów.

Paczki SN-011, SN-013 i SN-014 w prywatnym Storage są przypięte do roboczych wersji 0.2.0. Drugi uprawniony recenzent musi odebrać treść, licencje i SHA-256. Testy oddzielnego kursu wykazały działanie uprawnień, weryfikacji wersji, wycofania, audytu i wymuszonego załącznika. Prywatne źródła projektów 7C.1 z SVG, PSD lub ORA są zawarte w odrębnych paczkach w archiwum odbiorczym. [Konfiguracja pobierania](PROJECT_PACKAGE_DOWNLOADS.md)

Prywatna partia obejmuje pięć paczek LMS, pięć paczek edytowalnych, pięć PDF i ich kopie workera, rejestr praw, podgląd prac, audyt 35 kursów i siedem propozycji pakietowych. W archiwum odbiorczym są wersje techniczne i przykłady przeznaczone dla upoważnionych recenzentów. [Standard lekcji](DESIGN_CONTENT_STANDARD.md) · [Gotowość pierwszych 30 kursów](LAUNCH_READINESS_FIRST_30.md)
