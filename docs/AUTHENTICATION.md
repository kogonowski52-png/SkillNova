# Autoryzacja Kursavio

Next.js App Router korzysta z oficjalnych `@supabase/ssr` i `@supabase/supabase-js`. Ciasteczka są HttpOnly, SameSite=Lax i Secure na HTTPS. Proxy odświeża sesję, a serwer sprawdza aktualnego użytkownika i potwierdzenie e-maila. Prywatne strony nie są prerenderowane ani współdzielone w cache. Przekierowania po logowaniu akceptują listę wewnętrznych tras. Google może zostać podłączony później. Obecne trasy i formularze nie oferują przycisku społecznościowego.

- `/rejestracja` wymaga imienia, adresu, dwóch zgodnych haseł i akceptacji bieżącego regulaminu. Potwierdzenie zapoznania się z informacją o prywatności i opcjonalny marketing są zapisane odrębnie.
- `/logowanie` wymaga potwierdzonego adresu. Wysyłka linków i rejestracja zwracają ogólny komunikat, żeby nie ujawniać, czy konto istnieje.
- `/zapomniane-haslo` wysyła wiadomość o resecie. Opcja weryfikacji inicjuje ponowną wysyłkę potwierdzenia rejestracji. `/auth/potwierdzenie` odbiera token z fragmentu URL i weryfikuje po świadomej akcji użytkownika. Fragment nie jest częścią żądania GET. Krótkie podpisane ciasteczko wiąże reset z konkretną sesją. Po zmianie hasła następuje wylogowanie i ponowne logowanie.
- `/panel` i podstrony wymagają konta. `/panel-demo` to osobna, jawna demonstracja sposobu nauki. W ustawieniach można edytować profil, zarządzać zgodami i komunikacją, zmienić hasło, potwierdzić zmianę e-maila, pobrać własne dane i złożyć wniosek o usunięcie.
- Ulubione gościa są lokalne. Po zalogowaniu transakcja scala je z listą dla aktualnego konta i usuwa duplikaty. RLS i funkcje RPC używają `auth.uid()`, a przeglądarka usuwa kopię gościa dopiero po potwierdzonym scaleniu.
- `/administracja` sprawdza rolę na serwerze. Administrator może nadać dostęp do opublikowanego kursu. Wyłącznie superadmin może zmienić rolę innego potwierdzonego konta. Edytor i pomoc to odrębne role przygotowane pod przyszłe funkcje.

## Dokumenty i poczta

Wersje regulaminu i polityki publikuj po akceptacji właściciela. Wstaw jeden rekord dla `terms` i jeden dla `privacy` z wersją, tytułem, treścią i zatwierdzeniem w `approved_at`. Po zatwierdzeniu treść wersji jest niezmienna. Aktualizacja wymaga nowej wersji. Wycofanie wersji zapisuje `withdrawn_at`. Formularz i trigger rejestracyjny wymagają aktualnych, zaakceptowanych dokumentów. Mechanizm działa także przy rejestracji kierowanej bezpośrednio do Supabase.

Wgraj HTML dla confirmation, recovery i email-change w ustawieniach Supabase Auth. Dla wdrożenia z własnym systemem wysyłki dostępne są warianty tekstowe oraz szablony powitania i bezpieczeństwa. GoTrue wysyła potwierdzenie, reset i zmianę adresu. Powitanie i dodatkowe powiadomienia wymagają podłączenia odpowiednich zdarzeń w systemie wysyłki. Sam szablon nie inicjuje wiadomości.

Wniosek o usunięcie jest rejestrowany i nie zmienia automatycznie stanu konta. Właściciel rozpatruje go z uwzględnieniem zasad retencji, w tym przyszłych danych sprzedażowych.

## Adres konta i preferencje

Zmiana adresu w Supabase Auth odłącza dotychczasowe zgody marketingowe i anuluje oczekujące wysyłki do starego adresu. Nowy adres wymaga własnego potwierdzenia. Usunięcie konta zatrzymuje komunikację i zachowuje minimalną historię decyzji zgodnie z polityką retencji do zatwierdzenia. [Zgody marketingowe](MARKETING_CONSENTS.md)
