# Macierz prób lokalnej bramki i przyszłego sandboxa

| Obszar                            | Test lokalny                                                                                                                         |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Dopasowanie konfiguracji i podpis | Tryby OFF, SANDBOX, LIVE, odrębne klucze, oryginalne pola multipart, niezależny wektor HMAC i poprawny adres                         |
| Przepływ w Chromium               | Wybór metody, demonstracyjna bramka, powrót bez potwierdzenia i prawidłowy stan po zdarzeniu, lekcja i pobranie z prywatnego Storage |
| Niejednoznaczna inicjalizacja     | Utrata odpowiedzi po zapisaniu sesji, wielokrotna inicjalizacja, recovery wyłącznie odczytem i powiadomienie przed odpowiedzią       |
| Współbieżność                     | 24 identyczne powiadomienia, różne stany tej samej próby, równoległy odczyt, dzierżawa, awaria zapisu i jedna realizacja             |
| Odzyskanie realizacji             | Awaria przyznania dostępu po potwierdzeniu płatności, równoległe ponowienia z MFA i ponowne uruchomienie workera                     |
| Zgodność transakcji               | Błędne kwoty, waluty, podpis, nieznana referencja, zduplikowane pola, izolacja podpisu symulatora, nadpłata i spóźniona wpłata       |
| Administracja                     | Zapora ról, odczyt raportu, MFA do modyfikacji i testowy monitor przychodu                                                           |

`npm test` uruchamia testy jednostkowe, a `npm run test:gateway` scenariusze Playwright z osobnym lokalnym Supabase i serwerem bramki. `npm run screenshots:stage8b` zapisuje widoki. Weryfikacja obejmuje własny kontrakt bramki Kursavio. Laboratorium działa na adresach pętli zwrotnej. [Zakres i wyniki](COMMERCE_STAGE_8B_REPORT.md)

Odbiór HotPay musi powtórzyć testy na rzeczywistym, autoryzowanym sandboxie. Wymaga osobnego sprawdzenia wersji API, podpisu, statusów, odczytu transakcji, metod udostępnionych dla konta, ponowień i odpowiedzi potwierdzającej odbiór. Potwierdzenia sprzedawcy i warunków umowy oczekują.
