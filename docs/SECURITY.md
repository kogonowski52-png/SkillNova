# Bezpieczeństwo

Obsługę kont zapewnia Supabase po skonfigurowaniu środowiska. Ulubione gości są przechowywane lokalnie w przeglądarce, a notatki panelu demonstracyjnego są tymczasowe. Formularz wyszukiwania używa GET i ogranicza zapytanie do 100 znaków. Dane katalogu sprawdza Zod. Treść renderuje React, a JSON-LD serializuje znaki otwierające znaczniki. Odpowiedzi zawierają `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` i bazowe CSP ograniczające zagnieżdżanie, obiekty, bazę adresową i akcje formularzy.

Przed rozszerzeniem zakresu CSP przetestuj politykę zasobów i strategię nonce lub hash z Next.js. Przy autoryzacji stosuj bezpieczne ciasteczka, ochronę przed CSRF i ograniczanie prób. Przy administracji sprawdzaj uprawnienia na serwerze, zapisuj audyt operacji i stosuj RLS w bazie. Prywatne pliki nie trafiają do `public/`. Po weryfikacji uprawnienia wydawaj krótkotrwałe adresy i testuj próby dostępu spoza sesji.

W produkcji używaj TLS, zarządzania sekretami i separacji środowisk. Zatwierdź retencję danych, kopie zapasowe, procedurę przywracania, monitoring zależności oraz proces aktualizacji z lockfile. Przed przyjęciem zamówień oceń ryzyka przetwarzania danych, przygotuj dokumenty sprzedaży i zweryfikuj podpisy zdarzeń operatora płatności. Kontrole Etapu 1 nie zastępują audytu produkcyjnego.

## Zabezpieczenia Etapu 2

Dane formularzy sprawdza Zod, a operacje konta dodatkowo wymagają bieżącego originu. Lista dozwolonych przekierowań obejmuje lokalne trasy prywatne. Hasła i tokeny pozostają w Supabase Auth i kanałach sesji. Nie zapisuj ciał żądań auth w reverse proxy, APM i analityce poczty.

Limiter aplikacyjny ogranicza próby per adres i per zaufany adres klienta lub globalnie. Klucze limitera to hashe z tajnym losowym kluczem procesu. Produkcja wymaga centralnych limitów i CAPTCHA także w Supabase, ponieważ lokalny limiter nie jest współdzielony przez repliki i nie obejmuje bezpośredniego ruchu do Supabase. E-mail zmienia się po ponownym potwierdzeniu hasła oraz weryfikacji pocztowej.

Role są odczytywane z tabeli, a nie z edytowalnych metadanych. RLS oraz prawa kolumn ograniczają profil, ulubione i pozostałe dane prywatne do aktualnego użytkownika. Zapytania do danych używają projekcji SQL lub parametrów Supabase. React renderuje wprowadzone dane jako tekst. Wersje regulaminów renderują się bez wstawiania HTML do strony.

Prywatny magazyn korzysta z RLS. Podpisany odnośnik jest ważny 60 sekund i działa jak poświadczenie do chwili wygaśnięcia. Serwer sprawdza potwierdzone konto, publikację, wersję, widoczność materiału i uprawnienie. Przyznanie dla płatnego kursu pochodzi z zapisu bazy z ważnością i możliwością odwołania. Publiczna próbka nie odblokowuje innych materiałów.
