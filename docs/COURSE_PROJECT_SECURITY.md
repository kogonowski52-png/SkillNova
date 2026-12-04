# Bezpieczne projekty i diagnostyka Kursavio

Projekty szkoleniowe uruchamia się wyłącznie w lokalnym lub zatwierdzonym środowisku testowym na syntetycznych danych. Kod jest prywatnym plikiem do pobrania. Serwer Kursavio sprawdza typ, rozmiar, ścieżkę ZIP i uprawnienia do pliku. Kod kursowy wykonuje uczestnik na kopii lokalnej. Zapisy przykładów mogą zachowywać stan bez łączenia go z prawdziwym klientem, kontem, akcją lub wysyłką.

- Trzymaj klucze i hasła w przeznaczonym magazynie lub w prywatnym środowisku procesu. Do szkolenia wystarczy konfiguracja pozbawiona sekretów. Przekazuj wyłącznie uprawnienia wymagane przez daną próbę.
- Dane i propozycje modelu wymagają sprawdzenia typu, pola i reguły biznesowej. Odbiór ręczny należy do człowieka. Informacja z pliku nie decyduje o uprawnieniach ani o skutkach zewnętrznych.
- Używaj minimalnego zapisu diagnostycznego. Stan, operacja, testowy identyfikator i powód zwykle wystarczą. Unikaj ekranów z ustawieniami uwierzytelniania i drukowania środowiska z wartościami.
- Przed zapisaniem wyniku polecenia przepuść jego wyjście przez filtr. Bash zachowuje kod błędu dzięki `set -o pipefail`. Filtrowanie jest uzupełnieniem ograniczania źródła zapisu. Pakiety, artefakty dodatkowe i zrzuty przejrzyj odrębnie, bo filtr obsługuje tekst na standardowym wyjściu.
- W razie ujawnienia oddziel środowisko testowe od produkcyjnego, zapisz zakres, unieważnij odpowiednie lokalne sesje i poufne wartości. Zgłoś wynik bez podawania wrażliwych treści. Zachowaj historię repozytorium i wpisy potrzebne do ustalenia przyczyny.

```bash
set -o pipefail
npm run test:supabase 2>&1 | node_modules/.bin/tsx scripts/ops/diagnostics.ts > /prywatny/katalog/test-supabase.log
```

Filtr ma testy na fikcyjnych danych obejmujące nagłówki sesji, klucze, hasło workera, adres z danymi dostępowymi, wartości w adresie potwierdzenia i JWT. Surowe trace i błędy testowe pozostają tymczasowo prywatne. [Bezpieczeństwo treści](CONTENT_SECURITY.md) · [Worker](CONTENT_WORKER.md)

Mechanizm pobierania zatwierdzonych pełnych paczek opisuje [konfiguracja prywatnych paczek](PROJECT_PACKAGE_DOWNLOADS.md).
