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
