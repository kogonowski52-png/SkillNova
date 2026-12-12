# Gotowość po lokalnych próbach Etapu 12B

**Aplikacja i prywatne usługi przeszły lokalne próby Etapu 12B. Odbiór VPS, Etapu 11.2 i gotowość produkcyjna pozostają otwarte.**

| Obszar | Stan | Warunek zamknięcia |
| --- | --- | --- |
| Kod, build i migracje | Zaliczone | Zachować wyniki kompilacji, migracji z pustej bazy i migracji istniejących danych |
| Lokalny handel, oferty, marketing, SEO i prywatność | Zaliczone w dostępnym laboratorium | Zachować dokładny rozdział trybów i blokady integracji produkcyjnych |
| Auth, Mailpit, Studio, LMS i certyfikaty | Mailpit, MFA, Studio z aktywną CAPTCHA, syntetyczny import i prywatny PDF przeszły lokalnie. | Potwierdzić SMTP, SPF, DKIM i DMARC oraz działanie workera na VPS. Odzyskać dwie oryginalne paczki QA i wykonać ich import. |
| Gateway, HotPay offline i Finance | 21 prób pozostaje niewykonanych. Konfiguracje runnera przeszły. Dostępny dysk jest mniejszy niż w poprzedniej przerwanej próbie Docker VFS. | Użyć sekwencyjnego runnera w środowisku testowym z miejscem na Docker i zaliczyć komplet |
| Prywatne wersje i kopie | 0 z 8 historycznych archiwów i 0 z 40 prywatnych kursów. Audyt wszystkich wersji wykazał wyłącznie zapowiedzi 0.1.0. | Pozyskać oryginały, zweryfikować manifesty i przywrócić wersje w izolacji |
| Lokalny Docker i Storage | Przywrócona baza, Auth, REST, Storage i aplikacja przeszły lokalną ścieżkę od logowania do pobrania chronionego materiału. | Powtórzyć na nowej instalacji Compose i zmierzyć RTO/RPO. |
| Prywatny staging | Lokalny HTTPS, SFTP i alarm do Mailpit przeszły. Brak dostępu do VPS. | Zweryfikować instalację, odnowienie TLS, zdalny SFTP, SMTP, alarm, rollback i pełne testy pod obciążeniem. |
| Demo i podgląd | Demo 3000 działa z noindex | Podgląd Cloud jest dostępny dla właściciela środowiska. Odbiór widoków na domenie wymaga instalacji VPS. |

Wydanie produkcyjne nadal wymaga zatwierdzonej infrastruktury z HTTPS, prywatnego Storage i przywracania kopii, monitoringu, oddzielnych sekretów i SPF/DKIM/DMARC. Sprzedaż wymaga recenzji kursów, przeglądu dokumentów i rozliczeń, umowy oraz odbioru sandboxa HotPay. Indeksowanie, rzeczywiste wysyłki i analityka wymagają odrębnej decyzji właściciela oraz potwierdzenia zgodności i kontraktów dostawców. Lokalny test retencji nie ustanawia harmonogramu produkcyjnego. [Warunki sprzedaży](SALES_LAUNCH_CHECKLIST.md) · [Plan wdrożenia](DEPLOYMENT_STAGE_12_PLAN.md) · [Raport Etapu 11.2](STAGE_11_2_RECOVERY_REPORT.md) · [Odbiór Etapu 11.1](STAGE_11_1_REGRESSION_REPORT.md)

[Raport Etapu 12B](STAGE_12B_REPORT.md) · [Raport Etapu 12A](STAGE_12A_REPORT.md) · [Lista uruchomienia](PRODUCTION_DEPLOYMENT_CHECKLIST.md)
