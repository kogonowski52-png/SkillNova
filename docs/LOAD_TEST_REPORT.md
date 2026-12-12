# Lokalne próby obciążeniowe Etapu 12A

Krótki przebieg sprawdzał standalone Next.js na `127.0.0.1:3180`, z syntetycznym trybem demo bez zapytań do Supabase. Obciążanie trwało ok. sześciu sekund na poziom. Klient i aplikacja dzielili środowisko Debian 13 z limitem cgroup 4 vCPU i 32 GiB RAM. Mierzono stronę główną, katalog i wyszukiwanie `Excel`, bez zewnętrznego ruchu i bez zapisywania danych użytkownika. Czasy zawierają pobranie odpowiedzi. Każdy klient wykonywał kolejne żądanie po otrzymaniu poprzedniego.

| Równocześni klienci | Żądania | Błędy | P95 główna / katalog / wyszukiwanie | Żądania/s | Średnia CPU aplikacji | Szczyt RSS aplikacji |
| ---: | ---: | ---: | --- | ---: | ---: | ---: |
| 10 | 259 | 0 | 400 / 379 / 384 ms | 42,5 | 1,4 rdzenia | 480 MiB |
| 25 | 312 | 0 | 705 / 634 / 634 ms | 50,8 | 1,3 rdzenia | 497 MiB |
| 50 | 350 | 0 | 1062 / 1008 / 1047 ms | 54,7 | 1,3 rdzenia | 517 MiB |
| 100 | 372 | 7 (1,9%) | 2155 / 2059 / 2067 ms | 52,0 | 1,4 rdzenia | 547 MiB |

P95 liczono dla poprawnych odpowiedzi. System plików miał około 4,5 MiB mniej wolnego miejsca w pierwszej fali i bez zmiany mierzalnej przez próbnik w trzech następnych. Środowisko odmówiło odczytu liczników `/proc/PID/io` z procesu mierzącego. Zmiana wolnego miejsca dotyczy całego workspace. Średnie CPU i maksimum RSS dotyczą jednego procesu aplikacji, bez klienta, bazy i workerów.

| Scenariusz | Stan |
| --- | --- |
| Logowanie i LMS | W istniejącym izolowanym Supabase przeszło logowanie i odbiór lekcji, postępów i notatek. Bez próby 10–100 równoczesnych logowań. |
| Prywatny podręcznik i egzamin | Przeszedł podpisany odczyt PDF, losowanie, punktacja i współbieżne zakończenie jednego syntetycznego egzaminu. Bez pomiaru obciążenia tych endpointów. |
| Generowanie PDF | Przeszedł rzeczywisty przypadek wygenerowania podręcznika przez syntetycznego Studio Workera. Brak pomiaru wielu równoległych generatorów. |
| Import kursów | Wymagana próba oryginalnych dwóch ZIP pominięta. Brak archiwów blokuje pomiar na oryginalnych pakietach. |
| Checkout testowy | Przeszedł dotychczasowy test izolacji API checkout. Brak pomiaru wydajności checkout pod obciążeniem. Gateway, HotPay offline i Finance czekają na osobny host. |

Profil 6 vCPU / 12 GB jest przydziałem wyjściowym do testu. Pomiary krótkiej próby wskazują wzrost opóźnień i błędy przy 100 klientach. Potwierdzenie pojemności wymaga prób przez HTTPS ze współdzielonym PostgreSQL i prywatnym Storage oraz osobnych fal dla loginu, LMS, egzaminu, generowania, importu i checkoutu. Przed nimi stwórz syntetyczne konta i zatwierdzone paczki, ustaw granice przyrostu danych i użyj odrębnego hosta testowego lub lokalnego runnera płatności. Każdą falę oceniaj po odsetku błędów, p95, CPU, RSS, operacjach na dysku i kolejce. Potwierdź także zachowanie zapory i limitów proxy pod realistyczną mieszanką adresów źródłowych.

Odtworzenie pomiaru publicznego w Linux lub WSL2. `PID_APLIKACJI` wskazuje proces standalone tego checkoutu.

```bash
node scripts/ops/controlled-load.mjs 3180 PID_APLIKACJI 6
```

Skrypt przyjmuje wyłącznie port loopback i odczyty trzech wskazanych tras. Nie wysyła żądań modyfikujących dane. [Odbiór Etapu 12A](STAGE_12A_REPORT.md)

## Dłuższy pomiar Etapu 12B

Publiczne odczyty trzech tras powtórzono w falach 25–27 sekund z 10, 25, 50 i 100 klientami. Pierwszy przebieg używał HTTP i dema. Drugi korzystał z lokalnego HTTPS, Basic Auth, Nginx i zapytań do syntetycznej bazy PostgREST. W drugim przebiegu klient czekał co najmniej jedną sekundę między żądaniami i dodatkowo zwalniał po `429`. Każdy przebieg używał jednego adresu źródłowego. P95 w tabeli to najwyższy P95 poprawnych odpowiedzi spośród strony głównej, katalogu i wyszukiwania.

| Transport | Klienci | Żądania | Błędy | Najwyższy P95 | CPU procesu | Szczyt RSS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| HTTP demo | 10 | 1362 | 0 | 298 ms | 1,3 rdzenia | 637 MiB |
| HTTP demo | 25 | 1371 | 0 | 599 ms | 1,3 rdzenia | 661 MiB |
| HTTP demo | 50 | 1331 | 0 | 1283 ms | 1,3 rdzenia | 681 MiB |
| HTTP demo | 100 | 1294 | 2 (0,2%) | 2723 ms | 1,3 rdzenia | 700 MiB |
| HTTPS z PostgreSQL | 10 | 170 | 0 | 1249 ms | 0,3 rdzenia | 526 MiB |
| HTTPS z PostgreSQL | 25 | 410 | 0 | 1123 ms | 0,7 rdzenia | 633 MiB |
| HTTPS z PostgreSQL | 50 | 764 | 230 (30,1%) | 1503 ms | 0,9 rdzenia | 654 MiB |
| HTTPS z PostgreSQL | 100 | 1601 | 1073 (67,0%) | 1638 ms | 0,9 rdzenia | 772 MiB |

HTTP odnotował po jednym `TIMEOUT` na stronie głównej i wyszukiwaniu przy 100 klientach. W Etapie 12A zapisano zbiorczą liczbę siedmiu błędów bez kodów, więc przypisanie przyczyny pozostaje otwarte. W HTTPS wszystkie błędy to odpowiedzi `429` zgodne ze skonfigurowanym limitem Nginx 20 żądań/s na IP. W tej próbie nie wystąpiły `5xx`.

W czasie fal HTTPS liczniki współdzielonego syntetycznego PostgreSQL wzrosły o 9360 zatwierdzonych transakcji, 3 wycofane, 8 odczytanych bloków i 3 450 280 trafień w bufor. Liczniki obejmują równoległe próby na tej bazie. Odczyt `/proc/PID/io` był niedostępny. Największy ubytek wolnego miejsca w fali wynosił ok. 279 MiB i zbiegał się z przygotowaniem odrębnej kopii bazy do odtwarzania. Czas kolejek importu i generowania sprawdzono funkcjonalnie bez obciążenia 10–100 równoległymi zadaniami.

Kontrolowany przebieg TLS korzysta ze sprawdzonego certyfikatu lokalnej CA, pliku Basic Auth 0600 i ograniczenia do loopback. Zmienne `KURSAVIO_LOAD_HTTPS=true` i `KURSAVIO_LOAD_BASIC_FILE` opisuje `scripts/ops/controlled-load.mjs`. Profile wydajności i limity powinny zostać ocenione na docelowej maszynie z mieszanką adresów oraz ruchem Auth, LMS, egzaminów, Storage, workerów i checkoutu. Profil 6 vCPU / 12 GB RAM pozostaje do potwierdzenia. [Raport Etapu 12B](STAGE_12B_REPORT.md)
