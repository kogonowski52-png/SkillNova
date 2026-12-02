# Bezpieczeństwo

Obecna aplikacja nie przyjmuje płatności ani danych kont. Ulubione są przechowywane lokalnie w przeglądarce. Notatki panelu demonstracyjnego są tymczasowe. Formularz wyszukiwania używa GET i ogranicza zapytanie do 100 znaków. Dane katalogu sprawdza Zod. Treść renderuje React, a JSON-LD serializuje znaki otwierające znaczniki. Odpowiedzi zawierają `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` i bazowe CSP ograniczające zagnieżdżanie, obiekty, bazę adresową i akcje formularzy.

Przed rozszerzeniem zakresu CSP przetestuj politykę zasobów i strategię nonce lub hash z Next.js. Przy autoryzacji stosuj bezpieczne ciasteczka, ochronę przed CSRF i ograniczanie prób. Przy administracji sprawdzaj uprawnienia na serwerze, zapisuj audyt operacji i stosuj RLS w bazie. Prywatne pliki nie trafiają do `public/`. Po weryfikacji uprawnienia wydawaj krótkotrwałe adresy i testuj próby dostępu spoza sesji.

W produkcji używaj TLS, zarządzania sekretami i separacji środowisk. Zatwierdź retencję danych, kopie zapasowe, procedurę przywracania, monitoring zależności oraz proces aktualizacji z lockfile. Przed przyjęciem zamówień oceń ryzyka przetwarzania danych, przygotuj dokumenty sprzedaży i zweryfikuj podpisy zdarzeń operatora płatności. Kontrole Etapu 1 nie zastępują audytu produkcyjnego.
