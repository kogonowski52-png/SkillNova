# Etap 8 · plan koszyka, zamówień i przyszłych płatności

## Stan aplikacji

Katalog przechowuje aktywność produktu, ceny PLN w groszach z historią, przypisania kursów do ścieżek i pakietów oraz warianty okresowe. Skład produktu trzeba odczytać z bazy i zapisać osobno przy zakupie. Obecne wyświetlenie ceny jest częścią zapowiedzi. `course_entitlements` przyjmuje wielokrotne źródła dostępu (w tym zakup i subskrypcję), źródłowy identyfikator, datę wygaśnięcia i cofnięcia. LMS sprawdza dostęp po stronie bazy. Procesy koszyka, zamawiania, prób płatności, rozrachunków i zwrotów pozostają przyszłą pracą. Repo zawiera kontrakt adaptera i kandydatów HotPay oraz Autopay. [Katalog i baza](DATABASE.md) · [Architektura aplikacji](ARCHITECTURE.md)

## Zamówienie i próba płatności

1. Koszyk trzyma identyfikatory produktów i ilości. Serwer odczytuje aktualne ceny, dostępność, politykę promocji i rozbicie kursów. Klient potwierdza pełną kwotę oraz warunki przed utworzeniem zamówienia. Jeśli cena zmieniła się od ekranu przeglądu, wyświetl zaktualizowaną propozycję do potwierdzenia.
2. W transakcji zapisz pozycje i sumy w groszach, PLN, identyfikatory oferty i cen, komplet kursów, wersję warunków oraz tożsamość kupującego. Rabat jest osobną pozycją z zakresem, ważnością, regułą limitu i audytem. Punkt do ustalenia to podatki, sposób alokacji częściowego zwrotu i warunki identyfikacji sprzedawcy.
3. Przygotuj próbę płatności z osobnym identyfikatorem i idempotencją na granicy żądania. Dwie próby mogą przypaść do zamówienia, a tylko jedna zaspokaja należność. Zapisz identyfikator operatora, daty i bezpieczną informację diagnostyczną. Klient po powrocie odczytuje stan zamówienia z serwera.
4. Powiadomienia z adaptera sprawdzają podpis, niezmienny identyfikator, kwotę, walutę i właściwą próbę. W razie braku dostatecznej informacji użyj autoryzowanego odczytu operatora. Zapisz idempotentne zdarzenie i zgodne przejście stanu z blokadą transakcyjną. Błąd i powtórzenie nie mogą wycofać wcześniej potwierdzonej płatności. Późna płatność lub zapłacone dwa razy wymaga sprawdzenia i ewentualnego zwrotu w procesie operatora.
5. Przyznaj uprawnienia z migawki z potwierdzoną płatnością. Unikaj rozjazdu między statusem i uprawnieniami dzięki transakcji albo idempotentnej kolejce do odzyskiwania. Zwrot cofa źródło związane z daną pozycją i zamówieniem. Inne aktywne zakupy, dostęp ręczny lub okresowy ocenia się według ich źródeł. Dokumenty certyfikatów i postęp stosują odrębne zasady Kursavio.

## Obsługa klienta i rozliczenia

Widok klienta składa się z zamówień, potwierdzeń, dokumentu rozliczeniowego, stanu dostępu i ścieżki zgłoszenia. Panel obsługi pokazuje zamówienie, próby, rozrachunek, daty decyzji i zwrot. Operacje krytyczne wymagają MFA, właściwej roli i celu audytu. Dokument archiwalny zachowuje powiązanie ze źródłowym zakupem. Minimalizuj dane osobowe, ustal retencję, nie przechowuj danych kart płatniczych i nie zapisuj podpisów w logach. Integracja rozliczeń porównuje kwotę brutto, prowizję, wypłatę i korekty na podstawie oficjalnego zestawienia operatora.

Najpierw kurs pojedynczy i pakiet jednorazowy. Abonament obejmuje zakres, okres, wygaśnięcie, przerwanie oraz cofnięcie i wymaga osobnego odbioru. Przy zwrocie części pakietu przyjmij jedno udokumentowane rozbicie na pozycje. Przed wprowadzeniem kodów sprawdź próby nadużyć, publikowanie rabatu i wymagane odniesienia cenowe. Przyjmij odrębne zasady dla wznawiania niedokończonych zakupów i bezpłatnych lekcji.

## Bramki przed wdrożeniem

- Właściciel potwierdza bezpośrednio u HotPay i Autopay dopuszczalny typ sprzedawcy, warunki działalności nierejestrowanej, rachunek rozliczeniowy, weryfikację, koszty, faktury i zwroty. Dostępność usługi i aktualne warunki pozostają niepotwierdzone.
- Niezależny odbiór obejmuje obowiązki informacyjne, potwierdzenie na trwałym nośniku, regulamin, rozliczenia, reklamacje, VAT oraz właściwe wymagania dotyczące rozpoczęcia świadczenia i odstąpienia od umowy o treść cyfrową. Wymogi i interpretację potwierdza osoba odpowiedzialna za sprawy prawne i rozliczenia.
- Sandbox operatora pokrywa wygaśnięcie i powrót klienta, duplikaty, podpis niedopasowany do danych, opóźnienie komunikatu, błędną kwotę lub walutę, zamówienie opłacone dwiema próbami, nieaktualną cenę, zwrot całości i części, cofnięcie uprawnień, audyt oraz spójność rozrachunków. Konta, umowy i prawdziwe transakcje wymagają odrębnej decyzji.
