# Etap 12A · przygotowanie stagingu i bezpieczeństwa

Punkt wyjścia to `0fde553a80e3b623b3640889a067274b38cee5b9` na `main`.

**Zakres przygotowawczy został wykonany. Odbiór Etapu 11.2 i gotowość produkcji pozostają otwarte.**

## Wykonane prace i wyniki

| Obszar | Wynik |
| --- | --- |
| Środowisko | Cloud Debian 13, Node 24.22.3, Docker 29.9.2 z VFS, Compose 2.40.3. 5 procesorów widocznych, limit 4 vCPU, około 33 GiB RAM hosta i poniżej 1 GiB wolnego na filesystemie. WSL2 nie dotyczy obecnego hosta. |
| Kod aplikacji | `lint`, TypeScript i build przeszły. 143/143 Vitest, audyt npm 0 zgłoszeń. Nowe odpowiedzi potwierdzenia, resetu i publicznej weryfikacji certyfikatu zwracają `no-referrer` oraz `private, no-store`. |
| Chromium i Supabase | 14/14 prób publicznych i prywatności, 8 prób istniejącego zaplecza zaliczonych, 1 próba QA pominięta. Testy obejmowały RLS, rzeczywistą AAL2, prywatny PDF, LMS, egzamin, certyfikat, generowanie podręcznika i odmowę w checkout. |
| Staging, HTTPS i porty | Oba warianty Compose oraz osobny Commerce Worker przeszły walidację konfiguracji. Na lokalnym Nginx przeszła składnia obu wariantów. HTTPS z własnym certyfikatem testowym potwierdził 401 bez hasła stagingu, 200 gotowości po autoryzacji, 403 dla wewnętrznego REST i 404 dla webhooka. Potwierdzono HSTS, noindex i CSP report-only. |
| Migracje i CI | 53 migracje przeszły w nowej syntetycznej bazie, a powtórzenie użyło rejestru SHA-256. Po wprowadzeniu guardu zewnętrznego przeprowadzono powtórną kontrolę na bazie stagingowej z syntetycznym znacznikiem. Workflow GitHub Actions przygotowano do ręcznego uruchomienia. Nie uruchomiono go w GitHub. |
| Kopie i odtworzenie | Syntetyczną kopię PostgreSQL i Storage zaszyfrowano, odszyfrowano i zweryfikowano sumy. Zmieniony szyfrogram został odrzucony. Pełne odtworzenie świeżej instalacji z aplikacją i Storage, dostarczenie SFTP i alarmy wymagają odrębnego hosta i odbiorcy. |
| Obciążenie | Trzy publiczne trasy, cztery poziomy współbieżności, 1293 żądania i 7 błędów przy 100 klientach. Przypadki prywatne wykonano funkcjonalnie. Test nie jest prognozą docelowego VPS. |
| Historyczne kursy i archiwa | W dostępnej bazie 0 z 40 prywatnych wydań, wyłącznie zapowiedzi `0.1.0`. Odzyskano 0 z 8 oryginalnych archiwów. Nie dostarczono dwóch ZIP QA. |
| Gateway, HotPay offline i Finance | 0 zaliczonych, 0 błędów scenariuszy, 21 wymaganych niewykonanych (9 + 6 + 6). Zweryfikowano deklaracje runnera. Nie powtarzano tworzenia osobnego PostgreSQL przy znanym braku miejsca w Docker VFS. |

## Oddzielny odbiór Etapu 11.2

Oryginalne kursy i archiwa wymagają prywatnych kopii właściciela. Oryginały pozwolą wznowić import QA bez zmian asercji. Brakujące 21 przypadków należy uruchomić w sekwencji dotychczasowego runnera na WSL2 z Docker Desktop lub testowym VPS z wymaganym miejscem. [Procedura odzyskania](PRIVATE_ARCHIVE_RECOVERY.md) · [Laboratoria](INTEGRATION_TEST_ENVIRONMENTS.md)

## Przygotowanie 12A i pozostałe warunki

Przygotowano szablony stagingu, prywatne sieci usług, HTTPS, monitorowanie readiness, nocną kopię i szyfrowane wydawanie partii kursów. Bezpieczny tryb wdrożeń zachowuje kontrolę operatora przed przygotowaniem kopii i migracją. Własny i zewnętrzny Supabase wymagają uruchomienia na docelowym stagingu i pełnej próby odtworzenia. Profil Studio wymaga rozwiązania logowania maszynowego przy CAPTCHA w Supabase Auth. Commerce Worker działa wyłącznie w izolowanym trybie testowym. W tym etapie nie kupowano usług, nie zmieniano DNS, nie publikowano kursów, nie włączano indeksowania, marketingu ani HotPay LIVE.

[Instalacja VPS](VPS_INSTALLATION.md) · [Audyt](PRODUCTION_SECURITY_AUDIT.md) · [Kopie](BACKUP_AND_DISASTER_RECOVERY.md) · [Pomiary](LOAD_TEST_REPORT.md) · [Warunki uruchomienia](PRODUCTION_DEPLOYMENT_CHECKLIST.md)
