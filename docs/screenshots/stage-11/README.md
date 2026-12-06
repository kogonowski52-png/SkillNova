# Galeria Etapu 11

Zrzuty widoków publicznych wykonano w rzeczywistym Chromium z buildu standalone w trybie demo. Nazwa pliku zaczyna się od szerokości viewportu. Próby objęły 320, 390 i 1920 px, w tym listy i kategorie bloga, artykuł, spis treści, powiązania, stronę kampanii, lekcję, komunikat cookies, dialog i stan po odmowie. Proces jest odtwarzalny poleceniem `PLAYWRIGHT_CHROMIUM=/usr/bin/chromium npx tsx scripts/seo/capture.ts http://127.0.0.1:3111`.

- [Blog na komputerze](1920-blog.png)
- [Poradnik mobilny](390-artykul.png)
- [Komunikat cookies](1920-komunikat-cookies.png)
- [Preferencje mobilne](390-preferencje.png)
- [Centrum preferencji po odmowie](390-odrzucone-zgody.png)

Sześć widoków administracyjnych pochodzi z zalogowanej sesji testowej z MFA. Widoczne dane pochodzą z syntetycznych prób na lokalnym PostgreSQL. Odtworzenie wymaga odseparowanego Supabase i `KURSAVIO_STAGE11_SCREENSHOTS=1 npm run test:analytics:e2e`.

- [Centrum SEO](1440-centrum-seo.png)
- [Edytor metadanych](1440-edycja-metadanych.png)
- [Prywatne szkice CMS](1440-cms-szkice.png)
- [Analityka](1440-analityka.png)
- [Etapy ścieżki do zakupu](1440-lejek-analityka.png)
- [Raport w trybie ciemnym](1440-analityka-ciemna.png)
