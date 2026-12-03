# Szablony certyfikatów

Układ A4 poziomo wykorzystuje papierowe tło, granat, delikatną złotą ramę, fioletowy znak Kursavio i nagłówki Cormorant Garamond. Tekst pomocniczy składa Manrope. Fonty wchodzą do dokumentu z polskimi znakami i mapowaniem Unicode. Kod QR jest rysowany wektorowo i ma czteromodułowy margines. Kliknięcie obszaru QR otwiera tę samą stronę co skan.

Szablon składa tytuły i długie nazwiska w kilku wierszach. W razie potrzeby dostosowuje rozmiar, zachowując obszary nazwiska, tytułu, kompetencji i czytelnego numeru. Funkcja `renderCertificate` buduje oba warianty bez Chromium przy pomocy PDF-lib, fontkit i QRCode. Podręczniki nadal korzystają z odrębnego generatora Chromium.

Próbki do kontroli wygeneruje `npm run certificates:examples`. Zawierają fikcyjne dane i są oznaczone jako przykładowe. Ich tokeny służą ocenie skanowania. W lokalnym środowisku testowym rzeczywiste wydanie zapisuje oddzielne dokumenty z tokenami obecnymi w rejestrze. [Próbka kursu](certyfikaty-testowe/kurs.pdf) · [Próbka ścieżki](certyfikaty-testowe/sciezka.pdf)

Polecenie `npm run certificates:check` wymaga narzędzi Poppler. Sprawdza wymiary, polski tekst i odczyt QR z obrazu wyrenderowanego w 120 dpi.
