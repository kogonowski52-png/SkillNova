# Plan przygotowania wdrożenia produkcyjnego

1. **Staging.** Wybierz VPS z Node.js 24 lub zatwierdzonym kontenerem standalone. Uruchom działa­nie z nieuprzywilejowanym użytkownikiem, reverse proxy, HTTPS i limitami żądań. Przygotuj oddzielną bazę, SMTP i prywatny Storage. Utrzymaj globalne noindex i płatności testowe. Sprawdź migracje w obu kierunkach procedury odzyskania, kolejkę workerów i czas przywrócenia kopii.
2. **Produkcja.** Przygotuj osobne role, dostęp administracyjny z MFA, zarządzanie sekretami, monitoring zasobów, wiarygodny harmonogram kopii bazy i materiałów oraz odtwarzanie w izolacji. Zapisz sposób odwrócenia wdrożenia aplikacji, w tym kompatybilność schematu ze starszą wersją. W CI buduj obraz, uruchamiaj testy, skan zależności i smoke test po restarcie.
3. **Treści i sprzedaż.** Udostępnij pierwsze kursy dopiero po recenzji, próbie LMS, walidacji cen, dokumentów, faktur i certyfikatów. HotPay wymaga uzgodnienia umowy, odbioru prawnego i rozliczeniowego oraz zatwierdzonej konfiguracji. Zweryfikuj ponowienia powiadomień, zwroty i nadpłaty w laboratorium.
4. **Indeksowanie i pozyskiwanie.** Z właścicielem zatwierdź DNS i Search Console, otwórz indeksowanie po audycie stagingu i sprawdź sitemapę. Analitykę i marketing uruchamiaj dopiero po odbiorze polityki, zgodach i potwierdzonym pomiarze testowym. Wydatki oraz aktywacja usług wymagają decyzji właściciela.

Dobór CPU i RAM poprzedź pomiarem współbieżności strony i osobno workerów importu/PDF. Przechowywanie oszacuj według rozmiaru obrazu i warstw Docker, rozmiaru PostgreSQL, stopy wzrostu prywatnych plików oraz retencji niezależnych kopii. Wyniki lokalne w [raporcie wydajności](WEB_PERFORMANCE.md) są punktem wyjścia, a nie prognozą obciążenia VPS.

Na potrzeby pierwszej próby stagingu aplikację można przydzielić do 2 vCPU i 1 GiB RAM. Punktem odniesienia jest około 140 MiB RSS dla rozgrzanej aplikacji plus zapas na równoległość i pliki. To przydział początkowy do pomiaru, bez gwarancji przepustowości. Użyj oddzielnych limitów i mierz maksymalne RSS workerów przy dwóch równoległych importach PDF. Rozmiar danych PostgreSQL i materiałów należy zmierzyć po odzyskaniu archiwów. Uwzględnij pojemność na poprzedni obraz, bieżący obraz, warstwy budowy na runnerze, wzrost bazy i odrębne kopie.

## Odbiór Etapu 12A

Zakres przygotowawczy wykonano przed zamknięciem Etapu 11.2. Pełny odbiór wymaga 21 prób płatności i finansów, odzyskania oryginalnych paczek oraz odtworzenia całej aplikacji z bazą i prywatnym Storage. [Raport Etapu 12A](STAGE_12A_REPORT.md) · [Gotowość wydania](RELEASE_READINESS.md)
