# System nauki Kursavio

Trasa `/nauka/[course]` wznawia ostatnią lub pierwszą dostępną lekcję. Konto bez aktywnego uprawnienia widzi zapis na opublikowany kurs bezpłatny albo komunikat o dostępie. Bezpośrednie otwarcie lekcji przez gościa prowadzi do logowania i wraca na dozwoloną trasę. Dotychczasowy adres publicznej lekcji AI działa niezależnie.

Dedykowany interfejs ma rozwijany program, wskaźnik postępu, przyciski następnej i poprzedniej lekcji, własne notatki, zakładkę, pliki, spis treści i zgłoszenie problemu. Mobilny program otwiera się w oknie dialogowym z klawiaturowym zamknięciem. Tryb ciemny zapamiętuje preferencję w przeglądarce. Tryb skupienia minimalizuje nawigację. Panel konta pokazuje wznowienie, ostatnią aktywność, ukończenie bieżącej wersji i kursy z wygasłym dostępem. Notatki i zakładki można filtrować po kursie. Prywatne dane są dostępne w eksporcie JSON konta.

## Kursy pilotażowe

[Domowy budżet w Excelu](materialy-testowe/podrecznik-budzet.pdf) prowadzi od tabeli do formuł, odchyleń i decyzji budżetowej. [Skuteczne prompty AI](materialy-testowe/podrecznik-prompty.pdf) obejmuje cztery części polecenia, pracę ze źródłem, kontrolę wyniku i zadanie zespołowe. Każdy pilot ma trzy moduły, sześć lekcji, ćwiczenia i zadanie końcowe. Oba są lokalnymi danymi testowymi bez pozycji produktu w publicznym katalogu.

Symulator arkusza rozpoznaje SUMA, ŚREDNIA, MIN i MAX nad zakresem jednej kolumny oraz dodawanie lub odejmowanie dwóch komórek z zakresu B2:C5. Warsztat promptów składa tekst z czterech wybranych części lokalnie. Sprawdzanie odpowiedzi w lekcji służy ćwiczeniu i nie zapisuje ocen. Mechanizm egzaminów i certyfikatów ma odrębny zakres.

## Uruchomienie lokalne

Po uruchomieniu Supabase i migracji z Etapu 2 zastosuj nowe migracje i import katalogu. Załaduj lokalne fixture dokumentów z [instrukcji Supabase](SUPABASE_SETUP.md). Przygotuj materiały poleceniem `npm run lms:materials`. Wskaż lokalny Supabase i w procesie testowym ustaw `KURSAVIO_TEST_LMS=true` oraz `KURSAVIO_TEST_SERVICE_KEY`. Polecenie poniżej wgrywa pliki do lokalnego Storage, a dane kursów przekazuje do lokalnego PostgreSQL:

```bash
set -o pipefail
export PGOPTIONS='-c kursavio.fixture_target=disposable-local'
npm run --silent lms:seed | psql 'postgresql://postgres:postgres@127.0.0.1:54322/postgres' -v ON_ERROR_STOP=1
psql 'postgresql://postgres:postgres@127.0.0.1:54322/postgres' -v ON_ERROR_STOP=1 -f tests/fixtures/lms-access-local.sql
```

Ustaw `KURSAVIO_TEST_AUTH=true` i `PLAYWRIGHT_BASE_URL` jak dla Etapu 2. Test mutacji wersji i wygaśnięcia wymaga wskazania własnego lokalnego kontenera w `KURSAVIO_TEST_LMS_DATABASE_CONTAINER` z dozwoloną nazwą `supabase_db_kursavio-local` lub `kursavio-e2e-db`. Uruchom `npm run test:supabase` i `npm run screenshots:stage3`. Kursy pilotażowe możesz otworzyć z działu „Bezpłatne kursy z zapisem” w „Moich kursach”.

W Etapie 4 widok nauki pokazuje przypisane quizy, wymagania egzaminu i dostępny certyfikat. Postęp lekcji, zaliczenie i wystawienie dokumentu są zapisywane jako osobne zdarzenia. [Quizy i egzaminy](ASSESSMENTS.md)
