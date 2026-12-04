# Odbiór operatora przez właściciela

1. Uzyskaj bezpośrednio od HotPay potwierdzenie, czy sprzedawca prowadzący działalność nierejestrowaną może korzystać z planowanych usług. Ustal wymagane dane weryfikacyjne, zakres BLIK i szybkich przelewów oraz ewentualny dostęp do kart i portfeli.
2. Zapytaj o rzeczywisty sandbox transferów, oddzielną usługę i dane testowe, procedurę zgłoszenia testowej domeny HTTPS oraz oficjalny kontrakt odczytu transakcji. Poproś o techniczny przykład powiadomienia, podpisu, ponowienia i potwierdzenia odbioru.
3. Przygotuj dostępny opis produktów, warunki dostarczania treści i zasady dostępu. Właściciel oraz niezależni recenzenci zatwierdzają dane sprzedawcy, warunki zakupu i materiały. [Gotowość 40 kursów](LAUNCH_READINESS_FIRST_40.md)
4. Zapisz uzyskane dane tylko w ustawieniach sekretów odseparowanego serwera testowego. Po potwierdzeniu protokołu przypisz powiadomienia do publicznego wąskiego endpointu HTTPS na tym serwerze. Baza, Storage i administracja pozostają prywatne. [Konfiguracja](HOTPAY_CONFIGURATION.md)
5. Zweryfikuj próbę BLIK, przelew, anulowanie, rzeczywiste powiadomienie, odczyt, ponowienie i dostęp do kursu syntetycznego. Ustal otrzymane wyniki oddzielnie od prób laboratoryjnych. Utrzymaj produkcyjny `KURSAVIO_SALES_MODE=off` i sprawdź odpowiedzi odmowy.

Autopay pozostaje alternatywą, jeśli HotPay nie potwierdzi modelu sprzedawcy lub zakresu metod. Weryfikacja partnera i formalności pozostają zadaniami właściciela. [Regulaminy HotPay](https://hotpay.pl/umowy-i-regulaminy/) · [Kontakt HotPay](https://hotpay.pl/kontakt/)

Etap 8B.1 kompletował adapter na podstawie przekazanego wyciągu. W odbiorze operatora właściciel potwierdza dostęp do testowej usługi oraz parametry podpisu, PLN, metod płatności, hostów, ścieżek i semantyki odczytu. Do czasu potwierdzenia zestaw testowy wystawia wyłącznie lokalny transport protokołu. [Procedura odbioru sandboxa](HOTPAY_SANDBOX_ACCEPTANCE.md)
