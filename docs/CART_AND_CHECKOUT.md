# Koszyk i zamówienie

Koszyk gościa jest zapisany przez serwer w ciasteczku HttpOnly. Przechowuje identyfikatory i ostatnią wyświetloną cenę do sygnalizowania zmian. Konto używa PostgreSQL i scala pozycje po zalogowaniu lub potwierdzeniu rejestracji. Powtórne dodanie produktu zachowuje jeden egzemplarz, limit koszyka wynosi 12. Konto może odczytać koszyk na innym urządzeniu po załadowaniu widoku.

Baza odrzuca produkt spoza odseparowanej listy testowej, kurs bez gotowości publikacyjnej, ukrytej kategorii, bez bieżącej wersji LMS, zarchiwizowany lub bez jednej obowiązującej dodatniej ceny PLN. Kwoty przetwarza jako całkowite grosze. W koszyku porównuje aktualną cenę z poprzednią i pokazuje uprawnienia z ich terminami. Dwie pozycje zawierające ten sam kurs lub otwarte zamówienie z pokrywającym się dostępem wymagają korekty przed finalizacją. [Zasady dostępu](PAYMENT_ENTITLEMENTS.md)

Checkout wymaga zweryfikowanego konta, a zamówienie testowe dodatkowo adresu `example.test` lub `kursavio.test`. Dane ograniczają się do UUID konta i potwierdzonego e-maila. Warunki, dostarczenie, rozpoczęcie i informacja o odstąpieniu mają własne nienaznaczone pola. Marketing jest osobnym opcjonalnym polem i nie uruchamia wysyłki. Teksty testowe identyfikują symulację.

Baza wylicza odcisk SHA-256 z identyfikatora klienta, rewizji, warunków, składu produktu, kursów, cen i uprawnień. Złożenie zamówienia porównuje go z aktualną projekcją pod blokadą koszyka. Konflikt otwiera aktualne podsumowanie i czyści oświadczenia. Powtórzenie użytego klucza z identyczną treścią zwraca istniejące zamówienie. Zmiana treści pod tym samym kluczem powoduje odmowę. Migawki zachowują kwoty, aktualne przy zakupie tytuły, wersje, zakres i teksty dokumentów. Strona szczegółów pokazuje przygotowane do pobrania potwierdzenie testowe.

## Testowy kod rabatowy

Zmiany reguły, kwot pozycji lub dostępności zmieniają odcisk checkoutu i wymagają ponownego potwierdzenia. PostgreSQL rezerwuje limit kodu z zamówieniem, zapisuje rabat na każdej pozycji i rozlicza płatność w pełnych groszach. [Rezerwacje i przypadki graniczne](DISCOUNT_CODES.md)
