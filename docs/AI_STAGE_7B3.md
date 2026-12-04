# Etap 7B.3 · kreatywna sztuczna inteligencja, automatyzacja i aplikacje

Wydanie z 4 grudnia 2026 r. obejmuje pięć prywatnych szkiców w wersji 0.2.0. Techniczny odbiór każdego zakończył się pomyślnie. Każdy nadal czeka na niezależną recenzję. W katalogu zachowano ceny, formaty zapowiedzi, stan `coming_soon`, wersje 0.1.0 i warunki certyfikacji. Wydania pozostają przed dopuszczeniem sprzedaży. [Stan kategorii AI](AI_CATEGORY_REPORT.md)

## Zakres oddanych wydań

| Kurs | Wersja | Moduły / lekcje | PDF CLI / worker | Ilustracje | Prompty | Projekty | Wideo / audio | Pozostałe pliki | Ćwiczenia | Quiz / egzamin | Minuty | Cena |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| SN-009 · Tworzenie grafik za pomocą AI | 0.2.0 | 7 / 27 | 58 / 58 | 23 | 81 | 1 | 0 / 0 | 9 | 30 | 27 / 54 | 687 | 39,99 zł |
| SN-010 · Tworzenie materiałów wideo z AI | 0.2.0 | 7 / 25 | 45 / 45 | 8 | 75 | 1 | 6 / 0 | 9 | 28 | 25 / 50 | 649 | 39,99 zł |
| SN-011 · Automatyzacja pracy z AI | 0.2.0 | 8 / 30 | 49 / 49 | 8 | 70 | 3 | 0 / 0 | 9 | 33 | 30 / 72 | 772 | 49,99 zł |
| SN-013 · Tworzenie stron internetowych z AI | 0.2.0 | 8 / 32 | 54 / 54 | 10 | 80 | 3 | 1 / 0 | 9 | 35 | 32 / 64 | 849 | 39,99 zł |
| SN-014 · Tworzenie aplikacji z Codexem | 0.2.0 | 10 / 35 | 60 / 60 | 10 | 105 | 3 | 0 / 0 | 12 | 38 | 35 / 0 | 891 | 39,99 zł |

Pozostałe pliki obejmują wymienione w programie materiały dodatkowe z wyłączeniem ilustracji, wideo, audio i głównego podręcznika. Kurs SN-014 kończy się quizami i oceną projektu. Zgodnie z kartą nie ma egzaminu końcowego ani certyfikatu. Trzy podręczniki mają mniejszą objętość niż dolna wartość orientacyjna, odpowiednio 49 zamiast 55, 54 zamiast 60 i 60 zamiast 65 stron. Pełne karty promptów i materiały uzupełniające są dostępne oddzielnie. Nie przygotowano samodzielnych nagrań audio. Pliki MP4 z SN-010 mają własny dźwięk w filmie.

## Dowody wykonania

- **SN-009.** Oryginalny arkusz sześciu kadrów i rzeczywista edycja ImageGen. Edycja zachowała gumkę i kolor okładki. Jego pionowe położenie odbiegło od wzorca. Zachowano oba wyniki, dokładne polecenia i zmierzoną różnicę. Kompozycje i formaty pliku przeszły kontrolę graficzną.
- **SN-010.** Pięć storyboardów, sześć MP4, autorski montaż lokalny, napisy SRT. Film końcowy trwa 40 s i ma 1000 klatek. Wszystkie pliki przeszły pełne dekodowanie oraz kontrolę napisów. Próbkę odtworzono w Studio.
- **SN-011.** Trzy działające automatyzacje bez zewnętrznej wysyłki. Dziesięć prób na kopii potwierdziło równoległość, walidację, ponowienie i ręczną kontrolę. Sześć równoległych zgłoszeń dało jeden zapis i pięć powtórek. Odtworzono też tygodniowy raport 78 minut.
- **SN-013.** Trzy witryny i dziewięć tras. Osiemnaście prób wymiarów głównych widoków, nawigacja klawiaturą i trzy formularze z zerem zewnętrznych transmisji. Wykorzystano trzecią rzeczywistą operację ImageGen. Montaż 12 s pokazuje rzeczywiste widoki w Chromium. Nie przeprowadzano audytu terenowych metryk ani pełnego audytu WCAG.
- **SN-014.** Trzy działające aplikacje, sześć testów jednostkowych modelu i 18 kombinacji szerokości. Sprawdzono dodawanie, edycję, usunięcie, zachowanie po przeładowaniu, filtr, eksport, liczenie oraz błędy odczytu i zapisu. Styczniowy bilans po próbie osiągnął oczekiwane 3365,48 zł. Odtworzono też pracę w rozpakowanej paczce oraz zachowano faktyczny diff w odizolowanym repozytorium i testy przed oraz po poprawce. Materiał opisuje pracę bieżącej sesji Codex. Nie uruchomiono dodatkowego CLI, IDE ani API Codex.

Działające źródła HTML i JavaScript dla SN-013 oraz SN-014 wydano w oddzielnych, prywatnych paczkach w archiwum odbiorczym. Studio blokuje aktywne typy w ZIP. Prywatne wersje kursowe zawierają instrukcje, zrzuty, ćwiczenia i bezpieczne bloki z fragmentami kodu. [Standard projektu](COURSE_PROJECT_STANDARD.md) · [Bezpieczeństwo projektów](COURSE_PROJECT_SECURITY.md)

## Kontrola Kursavio i bezpieczeństwo

- Zaliczone npm run lint, npm run typecheck i npm run build, 41 testów jednostkowych, 12 testów publicznych tras Chromium oraz 27 testów Playwright z Supabase. Dodatkowe testy maskowania obejmują m.in. tokeny, cookies, nagłówki, zmienne i adresy URL. Raporty testów zapisano przez filtr.
- Pięć paczek miało walidację bez ostrzeżeń, dry run i import z MFA. Ponowny import tego samego pliku zwrócił ten sam ukończony wpis. Pięć PDF z CLI i pięć z workera sprawdzono na poziomie stron A4, odczytu i odsyłaczy. Sprawdzono podgląd lekcji, kopiowanie promptu, ćwiczenie, widok banków, odtwarzanie i layout 320, 390, 768 oraz desktop.
- Wszystkie użyte typy prywatnych plików zwróciły 200 właścicielowi i 404 na koncie kursanta oraz bez sesji. Student nie może odczytać szkiców. W lokalnym środowisku testowym nie ma publicznych zasobników Kursavio.
- Wcześniejsza diagnostyka mogła wypisać wartości zmiennych i nagłówki próby Playwright. Sprawdzono zachowane archiwa i samą diagnostykę. Dwa nadal odnawialne tokeny wcześniejszych sesji testowego workera unieważniono. Po korekcie i ponownym uruchomieniu potwierdzono poprawne przetwarzanie z jego zwykłej roli. Dotyczyło to wyłącznie lokalnego środowiska. Wynik skanowania po wzorcach i OCR ma ograniczony zakres.
- Przygotowano 92 zrzuty Studia z Chromium oraz odrębne rzeczywiste zrzuty projektów i materiałów. Źródła, banki, komercyjne materiały, sekretne wartości, zrzuty i surowe ślady sesji są poza Git. Zachowano pięć wcześniejszych archiwów i sprawdzono ich SHA-256.

## Recenzja i przyszłe decyzje

Przeprowadzono trzy rzeczywiste operacje ImageGen i 60 prób redakcyjnych dla tej partii. Pełna ocena funkcji generatywnych wideo, interfejsów n8n, Make, Zapier, dodatkowych interfejsów konta Codex i zakresu licencji wymaga niezależnego wykonania. Czytano dokumentację repozytoriów OpenAI, Git, n8n, MDN i Playwright. Część bezpośrednich stron pomocy była niedostępna z Cloud. Niezależnie trzeba odebrać treści, klucze i dostępność na aktualnych wersjach produktów. [Macierz prób](AI_TOOL_TEST_MATRIX.md) · [Kryteria recenzji](AI_CREATIVE_REVIEW_CHECKLIST.md)

Opracowano dziewięć prywatnych koncepcji przyszłych pakietów, porównanych z istniejącą ofertą. Projekt nie wprowadza nowych cen ani sprzedaży. Odbiór właściciela obejmuje arkusz gotowości 30 szkoleń, listę różnic między kursami, rejestr aktualności i archiwum z sumą SHA-256. Etap 7C nie został rozpoczęty.
