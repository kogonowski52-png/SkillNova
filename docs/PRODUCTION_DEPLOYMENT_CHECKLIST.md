# Lista odbioru przed wdrożeniem Kursavio

Stan po wykonanym zakresie przygotowawczym 12A. Pełny odbiór i produkcja pozostają zablokowane.

- [x] Repozytorium i wersja startowa Etapu 12A zweryfikowane.
- [x] Konfiguracje Compose dla własnego i zewnętrznego Supabase. Tylko proxy publikuje porty.
- [x] Lokalna próba TLS i blokad HTTP w Nginx oraz testy aplikacji w Chromium.
- [x] Szyfrowanie kopii, weryfikacja integralności i migracje z kontrolą sum w syntetycznych próbach.
- [x] Przygotowane pliki dla ręcznego workflow, smoke testu, obrazu z SHA i rollbacku aplikacji.
- [ ] Zaliczyć 9 przypadków Gateway, 6 HotPay offline i 6 Finance w izolacji.
- [ ] Odzyskać osiem pierwotnych archiwów i zatwierdzić integralność 40 prywatnych kursów oraz pełny import dwóch paczek QA.
- [ ] Uruchomić oba przewidziane warianty lub zatwierdzony wybrany staging. Zatwierdzić zaporę, TLS i odnowienie, SMTP, Turnstile, i logowanie/MFA. Zatwierdzić wymagane role i bezpieczną tożsamość Studio Workera.
- [ ] Potwierdzić kopie poza VPS, retencję, alarmy i odtworzenie całej aplikacji, PostgreSQL, Auth i prywatnego Storage w nowej instalacji. Zmierzyć RTO oraz odtwarzalność powiązań kursów.
- [ ] Zaliczyć dłuższe próby z ruchem HTTPS, DB, LMS, egzaminami, PDF, importem oraz checkoutem. Zatwierdzić budżet 6 vCPU / 12 GB RAM i wzrost danych na dysku.
- [ ] Uruchomić i zweryfikować pipeline obrazu oraz smoke i rollback na stagingu. Przypiąć zweryfikowane wersje narzędzi i obrazów, zweryfikować skan systemowych zależności kontenerów.
- [ ] Odebrać polityki prywatności, dostępu, retencji, RLS i egzekwowane CSP na docelowym środowisku. Zatwierdzić bezpieczną procedurę migracji i odtwarzania przed zmianami produkcyjnymi.
- [ ] Odrębnie zatwierdzić publikację kursów, produkcyjny checkout, umowę z operatorem i odbiór sandboxa, reklamę oraz indeksowanie. Wszystkie pozostają wyłączone.

[Instalacja VPS](VPS_INSTALLATION.md) · [Audyt](PRODUCTION_SECURITY_AUDIT.md) · [Wyniki 12A](STAGE_12A_REPORT.md)
