# Etap 8B.1 · odbiór adaptera HotPay offline

4 grudnia 2026 r.

Adapter zaawansowanego API przelewów przygotowano na podstawie wyciągu dokumentacji przekazanego w zadaniu. Inicjalizacja, powiadomienia i odczyt przeszły próby w osobnym środowisku testowym z lokalnym transportem protokołu. Bezpośrednie otwarcie oficjalnych źródeł z tego środowiska nadal było blokowane przez proxy HTTP 403. [Źródła i kontrakt](HOTPAY_INTEGRATION.md)

## Zakres odbioru

- Inicjalizacja podpisuje formularz SHA-256, wysyła kwotę wyliczoną z groszy i zapisuje prywatny URL bez wymagania fikcyjnego identyfikatora płatności. Przed wysyłką istnieje trwała próba rozliczenia. Utrata odpowiedzi lub niejednoznaczna odmowa uruchamia odczyt bez ponowienia inicjalizacji.
- Notyfikacja z `SECURE` i ważnym podpisem przechodzi kontrolę usługi, referencji, identyfikatora i kwoty. HTTP 200 wymaga trwałej obsługi. Zaobserwowano 1 zapis zdarzenia `SUCCESS` oraz 23 poprawne potwierdzenia jego ponowienia przy 24 równoległych wysyłkach. Powstało 1 uprawnienie i 1 wpis potwierdzenia przyznania dostępu. Lekcja i prywatne CSV były dostępne dopiero po przyznaniu dostępu.
- Odczyt zachowuje wszystkie poprawnie sparsowane rekordy i dokładną kwotę `KWOTA`. Pusta lista ponawia kontrolowany odczyt, nieznany status oraz kilka rekordów trafiają do wyjaśnienia. Nawet status zapisany jako `SUCCESS` wewnątrz `TRANSAKCJE` nie nadaje uprawnień bez potwierdzenia znaczenia przez operatora. Druga zweryfikowana wpłata ma ślad w rejestrze finansowym.
- Awaria zapisu webhooka zwróciła HTTP 503. Sprawdzono późniejsze ponowienie notyfikacji, powiadomienie przed zapisaniem odpowiedzi inicjalizacji, restart workera, brak dostępności poczty i ochronę przed przejęciem identyfikatora płatności z innej próby.
- Trasa HotPay jest dostępna wyłącznie w trybie offline i zwraca HTTP 404 w trybie produkcyjnym. Panel pokazuje stan testów offline, kolejkę oraz blokadę LIVE. Monitor wskazuje źródło limitu i zachowuje historyczne wpisy. [Zrzuty panelu](screenshots/stage-8b1/README.md)

## Wyniki techniczne

| Sprawdzenie | Wynik |
| --- | --- |
| ESLint, TypeScript, produkcyjny build Next.js | Zaliczone |
| Vitest | 128 zaliczonych, w tym 19 testów protokołu HotPay |
| Playwright, publiczne trasy | 12 zaliczonych |
| Playwright, PostgreSQL, Supabase i Storage | 28 zaliczonych |
| Playwright, regresja zamówień i symulatora | 9 zaliczonych |
| Playwright, regresja bramki laboratoryjnej | 9 zaliczonych |
| Playwright, właściwy protokół HotPay offline | 6 zaliczonych |
| Migracje | 30 migracji na czystej bazie. Aktualizacja zachowała wcześniejsze zamówienie symulatora, próbę i zdarzenie bramki oraz katalog |
| Docker | Pełna wieloetapowa budowa repozytorium i uruchomienie kontenera jako `node`. Instalacja npm użyła certyfikatu środowiska przekazanego jako sekret BuildKit |
| Materiały prywatne | 40 zapowiedzi i prywatnych wersji zgodnych z poprzednim zestawieniem. Sumy wszystkich ośmiu archiwów zgodne |

Migracja `202612040009_hotpay_offline.sql` dopuszcza konto HotPay wyłącznie jako konto testowe i zachowuje rozdzielenie kanałów. Rozszerza zapis identyfikatorów zewnętrznych, przechowuje zweryfikowany URL w prywatnej próbie oraz dodaje tożsamości płatności i obserwacje odczytu. Zmiana źródła limitu jest kompatybilna z wcześniejszymi rekordami.

## Stan operatora

| Operacja zewnętrzna | Liczba |
| --- | --- |
| Rzeczywiste wywołania płatniczego API HotPay | 0 |
| Transakcje autoryzowanego sandboxa | 0 |
| Powiadomienia operatora | 0 |
| Rzeczywiste obciążenia i zwroty | 0 |

Do odbioru potrzeba autoryzowanego sandboxa, potwierdzenia usługi w PLN, akceptacji sprzedawcy, udostępnionych metod, reguł przekierowań i bieżącej listy IP. Konieczne są również oficjalne znaczenia i typy statusów dla rekordów odczytu, reguły ponowień i potwierdzanie płatności w praktyce. Bieżące wydanie zachowuje tryb produkcyjny OFF. Transport zwrotów pozostaje wyłączony. [Warunki odbioru sandboxa](HOTPAY_SANDBOX_ACCEPTANCE.md) · [Plan Etapu 8C](PAYMENTS_STAGE_8C_PLAN.md)
