# Etap 12B · odbiór lokalny i przygotowanie prywatnego stagingu

**Początek prac:** `38e333c06a00d72f821944cd3cf57681cb99f53a` na `main`. **Rewizja wyniku:** commit `main` zawierający ten raport. Jego pełny SHA zwraca `git log -1 --format=%H -- docs/STAGE_12B_REPORT.md`.

## Instalacja i bezpieczeństwo

| Obszar | Wynik |
| --- | --- |
| VPS właściciela | Brak udostępnionego hosta i dostępu SSH. Przygotowano procedurę pierwszego połączenia, drugi dostęp kontrolny przed zmianami SSH, zaporę, Docker, katalogi trwałe, pomiar zasobów i rotację logów. Odbiór dotyczy lokalnego laboratorium. |
| Aplikacja i Supabase | Standalone Next.js, PostgreSQL, GoTrue, PostgREST i prywatny Storage działały na syntetycznych danych w środowisku roboczym. Podgląd właściciela w Codex Cloud używa osobnego trybu demo i `SITE_INDEXABLE=false`. |
| HTTPS i ograniczenia | Lokalny Nginx z zaufanym certyfikatem testowym obsłużył HTTPS, Basic Auth, `noindex` i limity ruchu. Wcześniejszy smoke proxy potwierdził odcięcie webhooków oraz prywatność REST. Domena `staging.kursavio.pl`, certyfikat publicznego CA i odnowienie czekają na zatwierdzoną instalację. |
| Dostęp i sekrety | Testy przeszły na syntetycznych rolach, MFA oraz uprawnieniach do prywatnych plików. Podczas rejestracji workera administrator używa klucza serwisowego jednorazowo. Proces workera otrzymuje publiczny klucz projektu, sesję konta technicznego i klucz atestacji, a Docker nie publikuje portu workera. |
| Produkcja | DNS pozostał bez zmian. Sprzedaż, HotPay LIVE, rzeczywiste zwroty, kampanie i indeksowanie nie były uruchamiane. |

[Instalacja VPS](VPS_INSTALLATION.md) · [Audyt bezpieczeństwa](PRODUCTION_SECURITY_AUDIT.md)

## Workery i poczta

- GoTrue z włączoną CAPTCHA odrzucił zwykłe logowanie hasłem bez odpowiedzi CAPTCHA. Operator zarejestrował potwierdzone konto techniczne `student` z aktywnym wpisem Studia. Test potwierdził utrwalenie rotacji tokenu i sygnał życia po dwóch osobnych uruchomieniach. Compose blokuje równoległy zapis tokenu przez `flock`, a PostgreSQL sprawdza aktualny stan, rolę i uprawnienia konta.
- Operator z MFA zatwierdził syntetyczną paczkę. Przypisany Studio Worker przetworzył materiał, zapisał szkic i wygenerował prywatny podręcznik. Odczyt podpisanego pliku potwierdził sygnaturę `%PDF`. Oryginalne dwie paczki QA pozostają niedostępne.
- Commerce Worker w osobnym syntetycznym scenariuszu przetworzył zdarzenia testowe, obsłużył awarię dostawy i ponowił wysyłkę do testowej skrzynki. Przed produkcyjnym przetwarzaniem zamówień pozostają umowa i odbiór dostawcy, odrębna tożsamość usługi, monitoring kolejki, uzgodnienia, zwroty i zatwierdzone SMTP.
- Mailpit potwierdził rejestrację i potwierdzenie adresu, reset hasła, zmianę adresu oraz ścieżki MFA. Dodano instrukcję konfiguracji Brevo. Odbiór SMTP dostawcy oraz SPF, DKIM i DMARC wymagają zatwierdzonej domeny nadawcy, odbiorcy i poświadczeń.

[Studio Worker i SMTP](STAGING_MAIL_AND_WORKERS.md)

## Płatności

| Laboratorium | Wymagane | Wykonane w Etapie 12B |
| --- | ---: | ---: |
| Gateway | 9 | 0 |
| HotPay offline | 6 | 0 |
| Finance | 6 | 0 |

Runner `all --check-config` zweryfikował konfiguracje Compose. Poprzednia próba budowy w Docker VFS nie miała wystarczającego miejsca przy około 1,7 GB wolnego. Podczas prób 12B dostępne było kilkaset MB, z minimum około 169 MB. Pełny runner wymaga odseparowanego hosta lub wolumenu z odpowiednią rezerwą. Istniejące dane pozostały zachowane. Próba ponowienia wiadomości Commerce jest osobnym scenariuszem.

[Laboratoria integracyjne](INTEGRATION_TEST_ENVIRONMENTS.md)

## Kopie, odtwarzanie i odzyskiwanie kursów

- Utworzono prywatny katalog roboczy poza repozytorium z podkatalogami na oryginały, LMS, podręczniki, źródła, projekty, nagrania, banki pytań, manifesty, PostgreSQL i Storage. Trwały magazyn kontrolowany przez właściciela oraz niezależna kopia u właściciela pozostają do uruchomienia.
- `sealed-bundle.py` przygotował i odszyfrował kopię testową. Przy lokalnym OpenSSH sprawdzono przypięcie klucza hosta, przesłanie SFTP, odczyt zwrotny przed zmianą nazwy i zgodność sumy po odszyfrowaniu. Alarm kopii rzeczywiście dotarł przez SMTP do Mailpit. Harmonogram, zdalny serwer kopii i alarm poza maszyną wymagają odbioru na docelowym VPS.
- Zweryfikowano manifest pary syntetycznych kopii PostgreSQL i Storage. Odtworzono PostgreSQL, GoTrue, PostgREST i Storage na osobnych portach i katalogach w tym samym laboratorium. Chromium zaliczył test aplikacji na przywróconych danych. Gość i nieuprawniony kursant otrzymali odmowę, a uprawniony kursant pobrał oryginalne bajty próbki przez podpisany link `303`. Healthcheck i readiness przeszły. Odbiór pełnej odrębnej instalacji obejmuje wdrożeniowy Compose, pomiar RTO/RPO, zdalne kopie i uprawnienia do oryginalnych wersji.
- Stan odzyskiwania historycznego pozostaje otwarty. Dostarczono **0 z 8** oryginalnych archiwów, odzyskano **0 z 40** prywatnych wersji, a dwie wymagane paczki QA pozostają niedostępne. Na próbę użyto danych syntetycznych. Historyczne kopie zachowano.

[Kopie i odtwarzanie](BACKUP_AND_DISASTER_RECOVERY.md) · [Odzyskiwanie oryginałów](PRIVATE_ARCHIVE_RECOVERY.md)

## Wydajność

| Klienci | HTTP demo, błędy / żądania | Maks. P95 HTTP | HTTPS z bazą, błędy / żądania | Maks. P95 HTTPS |
| ---: | ---: | ---: | ---: | ---: |
| 10 | 0 / 1362 | 298 ms | 0 / 170 | 1249 ms |
| 25 | 0 / 1371 | 599 ms | 0 / 410 | 1123 ms |
| 50 | 0 / 1331 | 1283 ms | 230 / 764 | 1503 ms |
| 100 | 2 / 1294 | 2723 ms | 1073 / 1601 | 1638 ms |

Fale trwały ok. 25–27 sekund. HTTP przy 100 klientach zarejestrował dwa przekroczenia czasu, na stronie głównej i w wyszukiwaniu. Starych siedmiu błędów nie da się przypisać do tej samej przyczyny na podstawie zapisanych pomiarów. HTTPS z jednego adresu źródłowego otrzymał przy 50 i 100 klientach wyłącznie odpowiedzi `429` od Nginx, zgodne z limitem 20 żądań/s na IP. Szczyt RSS procesu aplikacji wyniósł 700 MiB dla HTTP oraz 772 MiB dla HTTPS. Wykonano funkcjonalne próby chronionych ścieżek. Nadal trzeba zmierzyć pełną współbieżną mieszankę Auth, LMS, egzaminów, Storage, importu, PDF i checkoutu wraz z kolejkami oraz przyrostem bazy. Odpowiedniość 6 vCPU / 12 GB RAM / 100 GB pozostaje do potwierdzenia na VPS.

[Pomiary CPU, pamięci, bazy i dysku](LOAD_TEST_REPORT.md)

## Kod, obrazy i odbiór wizualny

- Lokalnie przeszły ESLint, TypeScript, build Next.js i 146 testów jednostkowych. `npm audit --omit=dev` zgłosił 0 podatności. Walidacja obu deklaracji Compose z profilem `studio` i kompilacja pakietu Workera przez esbuild przeszły. Testy integracyjne korzystały z rzeczywistego lokalnego Auth, REST i Storage oraz Chromium. Lokalny test Studio uruchomił osobny proces Workera. Przeszły też test prywatnego PDF w LMS i współbieżnego zakończenia egzaminu. Obraz zmienionego workera i wdrożeniowy rollback na VPS wymagają jeszcze odbioru.
- `staging-candidate.yml` pozostał nieuruchomiony bez potwierdzonego limitu lub zgody na koszt. Odbiór na VPS nadal obejmuje build obrazów, identyfikację przez SHA, skan zależności, smoke, kopię przed migracją, migrację i rollback.
- Zapisano 24 zrzuty, po 12 widoków w 1440 × 960 i 390 × 844, w Chromium z rzeczywistą lokalną aplikacją i syntetycznymi kontami. Monitoring lokalny sprawdzono na `/api/readiness`. Zrzuty są prywatnym artefaktem roboczym poza Git. Zrzuty przypisane do domeny VPS będą możliwe po jego uruchomieniu.

[Gotowość wydania](RELEASE_READINESS.md) · [Lista odbioru](PRODUCTION_DEPLOYMENT_CHECKLIST.md)
