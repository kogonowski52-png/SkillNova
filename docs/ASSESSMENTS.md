# Quizy i egzaminy Kursavio

Quiz oceniany może należeć do opublikowanej lekcji, modułu lub działać jako osobny test wiedzy. Egzamin końcowy jest osobną konfiguracją. Ćwiczenia w lekcji pozostają formą samodzielnej praktyki. Kurs z wynikiem otworzysz z programu LMS, a własne podejścia i najlepsze wyniki znajdziesz pod `/panel/egzaminy`.

## Konfiguracja i dotychczasowe wyniki

Tabela `app_private.assessments` wiąże egzamin z wersją kursu i bankiem pytań. Ustaw slug, wydanie, liczbę pytań, poziomy 1–3, próg, opcjonalny czas i limit podejść, przerwę między próbami, minimalną liczbę pytań z modułów i wymagane zaliczenia. Tabela `assessment_question_pool` przypina wydanie każdego pytania. Na koncie uczestnika można ustawić uzgodniony dodatkowy czas przez `exam_adjustments`. Aktywacja nowego wydania jest transakcyjną zmianą pola `current` po walidacji banku, puli i konfiguracji. Stare podejścia i ich wyniki nadal identyfikuje wydanie zapisane w migawce.

Przy próbie egzaminu końcowego serwer sprawdza aktualny dostęp i skonfigurowane wymagania. Wymagane quizy mogą obejmować wszystkie przypisane moduły. Losowanie najpierw uzupełnia minima dla modułów, potem losuje resztę spośród kwalifikujących się pytań. Zapisuje zestaw, kolejność i kolejność wariantów. Edukacyjne quizy mogą wyświetlić własne odpowiedzi i wyjaśnienia po zamknięciu. Wynik egzaminu końcowego zawiera sumę i agregaty według modułów.

Zaliczenie wykorzystuje liczbę punktów i próg zapisany przy rozpoczęciu. Wynik procentowy zaokrągla się w dół na ekranie. Po upływie czasu oceniane są zapisane odpowiedzi, a status podejścia to „Czas minął”. Czas otwartego podejścia pochodzi z bazy PostgreSQL. Rewizje odpowiedzi chronią zapis z więcej niż jednego urządzenia.

Przyszłe ocenianie ręczne może użyć powiązania podejście–pytanie, osobno autoryzowanych recenzji redaktora i punktacji z audytem. Taka forma będzie wymagała własnej rubryki i stanu oczekiwania na ocenę. Obecne rodzaje pytań mają jednoznaczne klucze.

## Lokalne pilotaże

Po uruchomieniu bazy z kursami Etapu 3 zastosuj migracje Etapu 4. Polecenie poniżej uruchamia się na wydzielonej bazie testowej:

```bash
set -o pipefail
export KURSAVIO_AUTH_ORIGIN=http://127.0.0.1:3100
export KURSAVIO_TEST_ASSESSMENTS=true
export PGOPTIONS='-c kursavio.fixture_target=disposable-local'
npm run --silent assessments:seed | psql 'postgresql://postgres:postgres@127.0.0.1:54322/postgres' -v ON_ERROR_STOP=1
```

Dla każdego kursu lokalny import dodaje trzy quizy po trzy pytania i bank 30 pytań egzaminacyjnych. Egzamin wybiera 15 pytań, po pięć z każdego modułu, ma próg 80%, czas 25 minut i minutę przerwy przed ponowieniem. Lokalny test wymaga ustawień Auth jak w Etapie 3, klucza generatora do zapisu PDF oraz konta właściciela dla sprawdzianu korekty. Uruchom `npm run test:supabase` i `npm run screenshots:stage4`. Żądania uruchamiające test zmiany zegara lub wersji wymagają lokalnego kontenera w `KURSAVIO_TEST_LMS_DATABASE_CONTAINER`. [LMS i baza testowa](LMS.md) · [Certyfikaty](CERTIFICATES.md)
