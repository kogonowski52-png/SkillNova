# Gotowość po zakresie przygotowawczym Etapu 12A

**Prace przygotowawcze Etapu 12A wykonano. Odbiór Etapu 11.2 i uruchomienie produkcyjne pozostają zablokowane.**

| Obszar | Stan | Warunek zamknięcia |
| --- | --- | --- |
| Kod, build i migracje | Zaliczone | Zachować wyniki kompilacji, migracji z pustej bazy i migracji istniejących danych |
| Lokalny handel, oferty, marketing, SEO i prywatność | Zaliczone w dostępnym laboratorium | Zachować dokładny rozdział trybów i blokady integracji produkcyjnych |
| Auth, Mailpit, Studio, LMS i certyfikaty | Dotychczasowe próby lokalne przeszły. Import dwóch oryginalnych ZIP pozostaje pominięty. | Odzyskać wersje QA i wykonać import z MFA i workerem |
| Gateway, HotPay offline i Finance | 21 wymaganych prób niewykonanych. Docker VFS przerwał tworzenie kontenera. | Użyć sekwencyjnego runnera w środowisku testowym z miejscem na Docker i zaliczyć komplet |
| Prywatne wersje i kopie | 0 z 8 historycznych archiwów i 0 z 40 prywatnych kursów. Audyt wszystkich wersji wykazał wyłącznie zapowiedzi 0.1.0. | Pozyskać oryginały, zweryfikować manifesty i przywrócić wersje w izolacji |
| Lokalny Docker i Storage | Healthcheck Storage przeszedł, a Chromium potwierdził testy prywatnego pliku | Przeprowadzić próbę nowej instalacji z przywróconą bazą i Storage po uzyskaniu prywatnych kopii |
| Staging 12A | Konfiguracja wdrożeniowa i próby lokalne | Uruchomić i odtworzyć pełny staging z prywatnym Storage na odseparowanym hoście, potwierdzić Auth, SFTP i powiadomienia |
| Demo i podgląd | Demo 3000 działa z noindex | Publiczny podgląd wymaga odrębnego potwierdzenia po HTTP 403 |

Wydanie produkcyjne nadal wymaga zatwierdzonej infrastruktury z HTTPS, prywatnego Storage i przywracania kopii, monitoringu, oddzielnych sekretów i SPF/DKIM/DMARC. Sprzedaż wymaga recenzji kursów, przeglądu dokumentów i rozliczeń, umowy oraz odbioru sandboxa HotPay. Indeksowanie, rzeczywiste wysyłki i analityka wymagają odrębnej decyzji właściciela oraz potwierdzenia zgodności i kontraktów dostawców. Lokalny test retencji nie ustanawia harmonogramu produkcyjnego. [Warunki sprzedaży](SALES_LAUNCH_CHECKLIST.md) · [Plan wdrożenia](DEPLOYMENT_STAGE_12_PLAN.md) · [Raport Etapu 11.2](STAGE_11_2_RECOVERY_REPORT.md) · [Odbiór Etapu 11.1](STAGE_11_1_REGRESSION_REPORT.md)

[Raport Etapu 12A](STAGE_12A_REPORT.md) · [Lista uruchomienia](PRODUCTION_DEPLOYMENT_CHECKLIST.md)
