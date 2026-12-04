# Odbiór Etapu 8A · Kursavio

Koszyk, checkout, zamówienia, podpisane powiadomienia i przyznawanie dostępu działają w lokalnym środowisku testowym. Klient otrzymuje historię zakupów, testowe potwierdzenie i link do LMS. Administrator widzi rejestr i raporty z PostgreSQL, a operacje eksportu i ponowienia realizacji wymagają MFA i audytu. [Opis funkcji i tras](COMMERCE.md) · [Zrzuty z Chromium](screenshots/stage-8a/README.md)

## Przebieg zakupu

1. Gość dodał kurs „Porządek w arkuszu · kurs testowy” za **29,99 zł**. Koszyk pozostał po odświeżeniu, a następnie został scalony po rejestracji i potwierdzeniu e-maila.
2. Konto potwierdziło warunki, dostarczenie, rozpoczęcie i informację o odstąpieniu. Marketing pozostał niezaznaczony. Serwer zapisał migawki produktów, ceny i dokumentów.
3. Symulator wykonał próbę BLIK bez kodu. PostgreSQL zarejestrował potwierdzenie i przekazał zamówienie do realizacji. Powtórzenie powiadomienia zwróciło istniejący wynik.
4. Worker nadał dostęp do kursu. Klient zobaczył szczegóły, otworzył lekcję i pobrał prywatny plik ćwiczeniowy CSV. W Mailpit znalazły się trzy pojedyncze wiadomości związane z przyjęciem, płatnością i dostępem.

[Checkout](screenshots/stage-8a/05-checkout.png) · [Symulator](screenshots/stage-8a/09-symulator.png) · [Potwierdzona płatność](screenshots/stage-8a/10-platnosc-potwierdzona.png) · [Lekcja po zakupie](screenshots/stage-8a/16-nauka-po-zakupie.png)

## Weryfikacja

| Kontrola | Wynik |
| --- | --- |
| `npm run lint`, `npm run typecheck`, `npm run build` | Zaliczone |
| `npm test` | 94 z 94, w tym 31 nowych przypadków |
| `npm run test:e2e` | 12 z 12 tras publicznych w Chromium |
| `npm run test:supabase` | 28 z 28 scenariuszy PostgreSQL, Auth, PostgREST, Storage i Mailpit |
| `npm run test:commerce` | 9 z 9 scenariuszy w Chromium z lokalnymi usługami i obrazem produkcyjnym |
| `npm run screenshots:stage8a` | 1 przebieg i 24 zrzuty |
| Lokalna baza | 26 migracji zastosowanych od zera oraz zgodna aktualizacja istniejącego katalogu |
| Docker i audyt zależności | Obraz uruchomiony jako `node`. Audyt zgłosił zero podatności |


- Cztery nowe migracje, piętnaście tabel prywatnych i trzynaście tras z operacjami koszyka, klienta, powiadomień i administracji. Test objął czystą bazę oraz aktualizację wcześniejszego schematu ze 101 rekordami katalogu. Zgodność rekordów sprawdzono przed i po.
- Nowy test integracyjny wywołał cztery równoległe próby utworzenia tego samego zamówienia, dwanaście równoległych kopii powiadomienia i osobną udaną próbę. Powstało jedno zamówienie, jedno nadanie dostępu i jedno potwierdzenie na rodzaj. Druga wpłata jest widoczna jako nadpłata. Zdarzenie o tym samym identyfikatorze i zmienionych danych jest odrzucane.
- Sprawdzono późną wpłatę, błędy kwoty, waluty i podpisu, obcy identyfikator, produkt wyłączony i szkic, konflikt ceny, warunków oraz wersji, migawkę pakietu po zmianie składu, odzyskanie realizacji z MFA oraz historię i odbiór poczty po niedostępności Mailpit.
- Chromium zweryfikowało 24 zrzuty, sześć szerokości od 320 do 1920 px, brak poziomego przewijania testowanych tras i klawiaturę w podglądzie koszyka. Pełny audyt dostępności pozostaje odrębnym zadaniem.
- Próba SQL na 5000 syntetycznych zamówieniach, 5000 pozycjach i 1666 opłaconych próbach dała około 9 ms na historię klienta, 33 ms na listę i 35 ms na raport. To lokalny pomiar PostgreSQL w wycofanej transakcji, bez serwera HTTP i ruchu produkcyjnego.
- Audyt npm objął zależności produkcyjne i deweloperskie i zgłosił zero podatności. Porównanie z katalogiem bazowym potwierdziło zgodność publicznych zapowiedzi 40 kursów, w tym cen i programów. Najnowsze prywatne wydania są zgodne z 40 wpisami manifestu Etapu 7C.2. Osiem prywatnych archiwów ma poprawne sumy SHA-256. Materiały komercyjne pozostają poza repozytorium.

## Dalsze warunki

Tryb produkcyjny blokuje symulator i finalizację zamówień. Partner płatniczy, akceptacja działalności nierejestrowanej, rzeczywiste dane sprzedawcy, warunki zakupu i dostępu, potwierdzenia na trwałym nośniku, zwroty, reklamacje, rozliczenia i retencja wymagają odrębnego odbioru. Symulator nie odwzorowuje prowizji, wypłat czy autoryzacji konkretnego operatora. Abonamenty i produkcyjna sprzedaż pakietów pozostają odrębnymi etapami. [Lista warunków](SALES_LAUNCH_CHECKLIST.md) · [Etap 8B](PAYMENTS_STAGE_8B_PLAN.md)
