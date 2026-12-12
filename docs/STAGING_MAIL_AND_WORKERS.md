# Studio Worker i poczta prywatnego stagingu

## Konto techniczne Studio z aktywną CAPTCHA

GoTrue może wymagać CAPTCHA od publicznych formularzy. Worker 12B odnawia odrębną sesję Auth bez logowania hasłem. Na produkcyjnym obrazie workera potrzebny jest publiczny klucz projektu, UUID konta, plik sesji i klucz atestacji plików. Operatorzy nadal zatwierdzają operacje z użyciem MFA. Migracja `202612060006_studio_worker_least_privilege.sql` ogranicza wykonawcę do aktywnego konta z rolą `student`. Funkcje i polityki Storage nadal sprawdzają przypisanie zadania, dzierżawę i sumy materiałów.

1. W osobnym projekcie stagingowym utwórz potwierdzone konto techniczne z nieużywanym przez ludzi adresem i losowym hasłem. Pozostaw mu rolę `student`, przygotuj wymagane przez aplikację metadane konta i wpisz własny UUID do `KURSAVIO_STUDIO_WORKER_USER_ID` w prywatnym `studio.env`. Przez zweryfikowane połączenie DBA zarejestruj konto, wskazując jego UUID. `INSERT` poniżej nic nie robi, jeżeli konto jest niepotwierdzone lub ma inną rolę. Weryfikuj liczbę zmienionych wierszy. Istniejące wyłączone konto włączaj tylko na podstawie decyzji administratora.

   ```sql
   insert into app_private.studio_workers(user_id)
   select u.id from auth.users u join public.user_roles r on r.user_id=u.id
   where u.id='UUID-KONTA-TECHNICZNEGO' and u.email_confirmed_at is not null
     and r.role='student'
   on conflict (user_id) do nothing;
   ```

2. Zatrzymaj tę instancję workera podczas rejestracji. Na zaufanej maszynie operatora przygotuj prywatny katalog 0700 poza repozytorium i plik 0600 zawierający wyłącznie klucz serwisowy właściwego projektu. Ustaw `KURSAVIO_SUPABASE_URL`, `KURSAVIO_SUPABASE_PUBLISHABLE_KEY` oraz UUID konta. Uruchom skrypt z nową bezwzględną ścieżką sesji.

   ```bash
   KURSAVIO_STUDIO_ENROLL_SERVICE_KEY_FILE=/prywatny/klucz-stagingu \
   KURSAVIO_STUDIO_SESSION_FILE=/prywatny/studio/session.json \
   KURSAVIO_STUDIO_WORKER_USER_ID=UUID-KONTA-TECHNICZNEGO \
     node --import tsx scripts/courses/worker-enroll.ts
   ```

   Skrypt uzyskuje jednorazowe poświadczenie przez administracyjną operację `generateLink`; ta operacja zwraca token operatorowi bez wysyłania poczty. Skrypt wymienia token na sesję oraz weryfikuje tożsamość, rolę i wpis workera. Plik zapisywany jest w trybie 0600 i nie zawiera klucza serwisowego. Nie zapisuj ani nie przekazuj samego poświadczenia w czacie i logach.

3. Przekaż sesję przez zaufane SSH do `KURSAVIO_STUDIO_STATE_DIR`, domyślnie `/var/lib/kursavio/studio`. W obrazie worker działa jako UID 1000. Katalog kontenera musi mieć dostęp do zapisu dla tego UID i tryb 0700, a `session.json` musi mieć właściciela UID 1000 i tryb 0600. Dostarcz tylko `session.json`. Nie montuj klucza operatora, plików innych usług ani wspólnego sejfu kursów w kontenerze workera. Ustaw publiczny klucz projektu i klucz atestacji zgodny z bazą. Następnie użyj `compose --profile studio up -d studio-worker`.
4. Compose blokuje równoległe procesy używające tego katalogu przez `flock`. Worker zapisuje zrotowany token atomowo w tym samym katalogu. Restart nie unieważnia sesji. Sprawdź sygnał życia i kolejkę według `scripts/ops/studio-worker-health.sql`, następnie wygeneruj prywatny PDF i sprawdź jego odczyt. Przy wygaśnięciu lub unieważnieniu sesji wstrzymaj worker, zachowaj stan w odseparowanym prywatnym miejscu i przeprowadź ponowną rejestrację. Przy incydencie wyłącz wpis w `app_private.studio_workers`, unieważnij sesję w Auth i zmień klucz atestacji, jeśli był narażony. Nie kopiuj katalogu sesji do pakietu kursów.

## SMTP i odbiór poczty

W laboratorium kieruj wysyłkę do Mailpit. Poczta stagingu wymaga oddzielnych poświadczeń i zatwierdzonego adresu testowego. Zostaw rzeczywiste kampanie wyłączone.

1. Dla Brevo lub zatwierdzonego odpowiednika dodaj dedykowaną tożsamość nadawcy dla stagingu i wygeneruj odrębny klucz SMTP. Wprowadź host, port STARTTLS, użytkownika, klucz SMTP, nazwę i adres nadawcy w prywatnym `auth.env` lub panelu Supabase. W Brevo użyj klucza SMTP, zamiast klucza API. Własny Auth używa przykładu `deploy/auth.env.example`. Auth potrzebuje dostępu sieciowego do zatwierdzonego SMTP i Turnstile.
2. Przed zmianą DNS uzyskaj zgodę właściciela. Ustal u dostawcy rekordy uwierzytelnienia dla wybranej domeny nadawcy i domeny koperty. Publikuj **jeden** rekord SPF na nazwę, łącząc uprawnionych dostawców zgodnie z panelami. Wstaw wskazane selektory DKIM. Skonfiguruj DMARC z adresami raportowania kontrolowanymi przez właściciela. Przed zaostrzeniem polityki sprawdź zgodność domen SPF/DKIM z adresem From. Nie kopiuj uniwersalnych rekordów z innego projektu.
3. Po akceptacji domeny odczytaj DNS i sprawdź wyniki uwierzytelnienia w nagłówku rzeczywistej wiadomości do zatwierdzonego odbiorcy. Wykonaj rejestrację, potwierdzenie adresu, reset i zmianę hasła, zmianę adresu oraz MFA. Zanotuj czasy i wynik bez zapisywania tokenów. Ustaw alarm dla błędów dostawy. W testach 12B personel, reset, zmiana adresu, AAL2 oraz alarm kopii były testowane lokalnie. Odbiór u dostawcy i SPF/DKIM/DMARC dla docelowej domeny są otwarte.

## Oddzielny Commerce Worker

Commerce Worker obsługuje wyłącznie izolowane laboratorium z dostawcą testowym i Mailpit na loopback. Na osobnym hoście użyj `deploy/compose.commerce-lab.yaml` albo runnera opisującego całe laboratorium. Przed przyszłą obsługą rzeczywistych zamówień potrzebne są zatwierdzony kontrakt rozliczeń, odrębna tożsamość i sieć, idempotencja na poziomie usług i bazy, obsługa powtórzeń i awarii, polityka oczyszczania kolejki oraz monitoring z alarmami. Trzeba także zatwierdzić SMTP powiadomień transakcyjnych, zakres retencji danych i niezależnie przejść pełne testy operatora, zwrotów i uzgadniania. Zmiana trybu workera oraz włączenie sprzedaży i przychodzących webhooków wymagają osobnego odbioru.
