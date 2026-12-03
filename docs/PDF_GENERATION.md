# Podręczniki i czytnik PDF

Generator w `scripts/lms/build-materials.ts` używa Node.js i Playwright Chromium do druku stron A4. Źródłem rozdziałów jest ten sam walidowany JSON co w LMS. Skład zawiera indywidualną okładkę, logo, wersję, klikalny spis treści, numerowane strony, przykłady, zadania, rozwiązania, słownik i źródła. Font Manrope zawiera polskie znaki i trafia do PDF wraz z tekstem możliwym do zaznaczenia. Polecenie `npm run lms:materials` korzysta z przeglądarki Playwright. Wariant z systemowym Chromium używa `PLAYWRIGHT_CHROMIUM=/ścieżka/do/chromium`. Budowanie podręczników to osobne zadanie na hoście lub w kontenerze Playwright z pasującą wersją, poza obrazem uruchomieniowym aplikacji.

Generator renderuje tekst, proste tabele, wykresy, diagramy, zadania i wyjaśnienia. Interakcje ma odtwarzać sam LMS. Dla nowych kursów dobierz drukowane odpowiedniki ilustracji i przypisów. Po zmianie dokumentu sprawdź każdą stronę, kopię tekstu, odnośniki i skalę. Oryginalne pilotaże są przechowywane jako jawne fixture w `docs/materialy-testowe/`.

## Dostęp i sposoby czytania

W widoku materiałów przycisk „Otwórz PDF” ładuje czytnik PDF.js i jego worker dopiero na żądanie. Czytnik obsługuje zmianę stron, zoom, pełny ekran, ponowienie i otwarcie w czytniku przeglądarki. Widok wbudowany pobiera dane przez sesyjną trasę z obsługą pojedynczych zakresów HTTP. Każde nowe żądanie weryfikuje uprawnienie i dostaje aktualny podpisany URL Storage. Dane są przesyłane strumieniowo. Pobranie kopii oraz natywny czytnik używają krótkiego przekierowania do Storage. Dokumenty testowe mają tagi dostępności i osadzoną warstwę tekstową. Wbudowany widok rysuje stronę na canvasie, więc zaznaczenie tekstu i odczyt dokumentu przez technologie asystujące korzystają z natywnej alternatywy.

## Magazyn

Metadane obejmują nazwę, opis, wersję, MIME, wielkość do 50 MiB, stan publikacji i klucz powiązanej lekcji. Dozwolone rozszerzenia to PDF, XLSX, DOCX, PPTX, CSV, TXT, ZIP, PNG, JPEG, WebP, MP3 i MP4. Tylko PDF, obrazy, MP3 i MP4 mają podgląd w aplikacji, z dodatkową kontrolą MIME i polityką CSP. Inne pliki są pobierane jako załączniki z prywatnego Storage. Komercyjne dokumenty umieszczaj wyłącznie w prywatnym magazynie. Przyszłe znakowanie dokumentów może używać identyfikatora zamówienia z operacji wykonywanej po kontroli dostępu. Podpisany adres ogranicza czas pobrania. Po pobraniu odbiorca dysponuje kopią.

Certyfikaty z Etapu 4 korzystają z odrębnego generatora PDF-lib uruchamianego w Node.js wewnątrz obrazu aplikacji. [Skład certyfikatu](CERTIFICATE_DESIGN.md)
