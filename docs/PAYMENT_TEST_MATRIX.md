# Macierz prób Etapu 8A

| Obszar | Próba | Wejście |
| --- | --- | --- |
| Kwoty i format | Całkowite grosze, odrzucenie ułamka, format PLN i niezmienny dokument | `tests/commerce.test.ts` |
| Podpis i środowisko | Podpis surowych bajtów, okno czasu, złe klucze, błędna waluta i blokada produkcji | `tests/commerce.test.ts`, `tests/commerce.e2e.ts` |
| Koszyk i konto | Gość po odświeżeniu i logowaniu, dwa urządzenia, usunięcie, zmiana ceny, dokumentu i wersji | `tests/commerce.e2e.ts` |
| Przebieg płatności | Odmowa i anulowanie próby, opóźnienie, ponowienie, zapłata, kurs i prywatny plik | `tests/commerce.e2e.ts` |
| Współbieżność | Cztery checkouty z tym samym kluczem, dwanaście kopii powiadomienia i druga próba | `tests/commerce.e2e.ts` |
| Historia | Pakiet po zmianie składu, kurs po archiwizacji, późna wpłata bez automatycznego dostępu | `tests/commerce.e2e.ts` |
| Odzyskanie procesu | Symulowany brak dostępnej wersji, poprawka, MFA oraz trwały wpis realizacji, awaria Mailpit i wznowienie | `tests/commerce.e2e.ts` |
| Ochrona danych | IDOR klienta, brak zapisu `paid` i nieautoryzowanego RPC, rola redaktora/obsługi, ochrona CSV | `tests/commerce.e2e.ts`, `tests/commerce.test.ts` |
| Migracje | Pusta baza z Auth i Storage oraz aktualizacja wcześniejszego katalogu i kontrola domyślnej blokady | `scripts/commerce/check-migrations.sh` |
| Widoki | Chromium, zrzuty, szerokości 320/390/768/1024/1440/1920, nawigacja klawiaturą i czytelność | `tests/stage8a.capture.ts` |

Uruchom `npm run test:commerce` po przygotowaniu fixture i produkcyjnego obrazu z testową konfiguracją. Projekt wymaga `KURSAVIO_TEST_COMMERCE=true`, standardowych zmiennych testów Auth i administracji, obu origin, Mailpit i skonfigurowanego runtime z `KURSAVIO_DEPLOYMENT_ENV=production` pod `KURSAVIO_TEST_DISABLED_URL`. Próby samodzielnie uruchamiają krótkie cykle workera. Przed serią wyłącz wyłącznie własny proces workera sprzedaży, aby próby awarii miały kontrolowane warunki. [Instrukcja uruchomienia](PAYMENT_SIMULATOR.md)


## Etap 8B

Zestaw Etapu 8B uruchamia się przez `npm run test:gateway` na odseparowanym Supabase i lokalnej bramce. `npm run screenshots:stage8b` sprawdza widoki Chromium. Liczby prób lokalnych i dostawcy są raportowane osobno. [Macierz Etapu 8B](HOTPAY_TEST_MATRIX.md)
