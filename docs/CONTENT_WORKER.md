# Worker treści

Worker jest oddzielnym procesem z PostgreSQL, Supabase Auth i prywatnym Storage. Administrator środowiska zakłada zweryfikowane konto techniczne Supabase z najniższą rolą i zapisuje jego UUID jako aktywne w `app_private.studio_workers`. W środowisku roboczym użyj wyłącznie konta technicznego i klucza publicznego. Worker potrzebuje `KURSAVIO_SUPABASE_URL`, `KURSAVIO_SUPABASE_PUBLISHABLE_KEY`, `KURSAVIO_STUDIO_WORKER_EMAIL`, `KURSAVIO_STUDIO_WORKER_PASSWORD` i wartości `KURSAVIO_ADMIN_MEDIA_ATTESTATION` zgodnej z bazą. Nie umieszczaj wartości w GitHub ani w warstwach obrazu.

Uruchom `npm run courses:worker` lub zbuduj `docker build -f Dockerfile.studio-worker -t kursavio-worker .`. W środowisku instalacji bez obrazu potrzebny jest Chromium oraz polskie podzbiory czcionki z repozytorium. `--once` przyjmuje jedno zadanie na próbę. Dzierżawa trwa pięć minut i jest odnawiana podczas przetwarzania. Worker ponownie waliduje paczkę. Import wydania chroni blokada PostgreSQL oraz sprawdzenie kluczy źródła i sum plików.

Wdrożenie wymaga sprawdzenia komunikacji z Auth, Storage, PostgREST, limitów wykonania oraz regularnych kopii bazy i materiałów. Monitoruj zadania w błędzie oraz przeterminowane dzierżawy. Do przywrócenia dostępu zmień hasło konta i ponownie uruchom proces. Usunięcie uprawnienia technicznego odbiera dostęp poprzez następne wywołanie RPC.

## Sygnał w Studiu i monitoring procesu

Strona importu przedstawia sygnał odebrany w ostatnich 90 sekundach i stan poszczególnych zadań. Kontener uruchamia się jako użytkownik `node`, z Chromium Headless Shell. Dla małych środowisk można przekazać zweryfikowaną pamięć npm jak przy budowie głównego obrazu.

Uruchamiaj `scripts/ops/studio-worker-health.sql` przez psql co minutę z tożsamości operatorskiej z uprawnieniami tylko do odczytu stanu kolejki i pracy workera. Skrypt zwraca JSON bez treści paczek, nazw kont i identyfikatorów zadań. Ustaw alert przy braku aktywnego workera przez trzy kolejne pomiary i przy wieku najstarszego zadania większym niż pięć minut. Osobno obserwuj liczbę błędów oraz przeterminowanych dzierżaw. Po restarcie nie nadpisuj stanów w produkcji. Worker odzyskuje wygasłe dzierżawy automatycznie.
