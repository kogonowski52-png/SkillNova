# Etap 8C · lokalny odbiór finansów i obsługi posprzedażowej

4 grudnia 2026 r.

Zwroty działają na potwierdzonych wpłatach z istniejących zamówień. Projekt obejmuje pełny zwrot, częściowy zwrot, nadpłatę, spóźnioną i odrębną wpłatę oraz zwrot pozycji lub pakietu. Zamówienia, uprawnienia, płatności i zdarzenia zachowują wspólną historię. Środowisko testowe rozlicza dyspozycje przez istniejący worker i PostgreSQL. [Zwroty](REFUNDS.md) · [Bezpieczeństwo](REFUND_SECURITY.md)

## Ukończone procesy

| Obszar | Lokalny zakres |
| --- | --- |
| Zwroty | Rezerwacja salda konkretnej wpłaty, idempotencja, zatwierdzenie przez drugiego operatora z MFA, trwałe etapy workera, sprawdzenie wyniku bez ponownego zlecenia i cofnięcie wskazanego dostępu po potwierdzeniu |
| Reklamacje i odstąpienia | Panel klienta i obsługi, wnioski o zwrot i dokument, rejestracja innych kanałów, terminy z wersji polityki, przypisania, szkice, odpowiedzi i prywatne załączniki PDF |
| Dokumenty | Siedem typów dokumentów testowych, trwała migawka i numeracja, profil sprzedawcy, korekta z odniesieniem do oryginału, pobieranie PDF z prywatnego Storage oraz potwierdzenia Mailpit |
| Ewidencja | Wpis z potwierdzonego zamówienia lub udokumentowane inne źródło, korekta powiązana z oryginałem, koszty, status weryfikacji, narastające wartości i bezpieczny CSV |
| Raportowanie | Rzeczywiste agregaty testowe zamówień, wpłat, zwrotów, nadpłat, wypłat i kosztów oraz cztery zakresy wykresu. Monitor rozlicza kwartały w Europe/Warsaw i zachowuje wersje limitu |
| Uzgadnianie operatora | Podgląd i zapis syntetycznego CSV, rozbieżności kwoty i brakujące wpisy, saldo otwarcia, prowizje, wypłaty i kontrola duplikatów |

## Weryfikacja

| Próba | Wynik |
| --- | --- |
| ESLint, TypeScript, produkcyjny build Next.js | Zaliczone |
| Vitest | 133 zaliczone, w tym 5 nowych oraz 19 testów HotPay |
| Playwright · trasy publiczne | 12 zaliczonych |
| Playwright · Supabase, LMS, Storage, certyfikaty i Studio | 28 zaliczonych |
| Playwright · symulator sprzedaży | 9 zaliczonych |
| Playwright · lokalna bramka | 9 zaliczonych |
| Playwright · protokół HotPay offline | 6 zaliczonych |
| Playwright · zwroty, rozliczenia i galeria Chromium | 7 zaliczonych |
| PostgreSQL | 35 migracji łącznie, w tym 5 nowych. Sprawdzono czystą instalację i aktualizację z zachowaniem zamówienia, zdarzenia, próby bramki oraz katalogu |
| Struktura | 17 nowych tabel i 18 nowych wzorców tras, w tym dynamiczne sekcje finansowe |
| Docker | Pełna wieloetapowa budowa i uruchomienie produkcyjnego obrazu jako użytkownik `node` |
| Widoki i PDF | 26 rzeczywistych zrzutów Chromium. Sprawdzono szerokości od 320 do 1920 px. Wyrenderowano 7 typów przykładowych PDF i sprawdzono oznaczenie na wszystkich 5 stronach osobnej próby wielostronicowej |
| Prywatne dane kursów | Sprawdzono zgodność 40 szkiców i publicznych zapowiedzi oraz sumy ośmiu archiwów |

Próby finansowe objęły pełny zwrot 29,99 zł, dwie korekty wpłaty 39,99 zł, kontrolę głównej i dodatkowej wpłaty, zwrot spóźnionej transakcji, zwrot jednej pozycji i pakietu oraz zachowanie dostępu z innego źródła. Dwa równoczesne żądania konkurowały o tę samą kwotę. Jedno otrzymało rezerwację, a drugie zostało odrzucone. Powtórzenie klucza zwróciło pierwotną dyspozycję. Dwa cykle workera zapisały jedno potwierdzenie finansowe. Po awarii zapisu i po niejednoznacznym wyniku system odzyskał dyspozycję bez drugiej wysyłki. Awaria poczty pozostawiła zapis gotowy do ponowienia.

Próby dokumentów obejmowały równoczesne wystawienie, korektę, ochronę przed odczytem cudzego pliku i prywatny załącznik. Sprawdzono także odmowę pobrania materiału kursu po cofnięciu uprawnienia oraz zachowanie postępu nauki. Certyfikaty sprawdzono w odrębnej regresji LMS i administracji. [Galeria i przykładowe PDF](screenshots/stage-8c/README.md)

## Podgląd i odbiory zewnętrzne

Prywatny podgląd HTTP na porcie 3000 pokazuje wersję demo z wyłączoną sprzedażą. Centrum finansowe działa w izolowanym środowisku na porcie 3141. W udostępnionym Chromium otwórz `http://127.0.0.1:3141/administracja/finanse` i użyj autoryzowanego konta testowego. Role, MFA i wymaganie pętli zwrotnej są nadal egzekwowane. [Podgląd demo](https://5bc4ca853cf8819189dbe5c419d3f5c4--3000--preview.chatgpt.site/)

Liczba rzeczywistych płatności wynosi **0**. Liczba rzeczywistych zwrotów wynosi **0**. HotPay LIVE jest zablokowany. Zewnętrzny sandbox, schemat raportów operatora i znaczenie odpowiedzi zwrotów wymagają autoryzowanego odbioru.

Właściciel musi zatwierdzić dane i klasyfikację sprzedawcy, okresy przechowywania, decyzje w sprawach dostępu, terminy konsumenckie oraz sposób rozpoznania przychodu i korekt. Wymogi VAT, kasy fiskalnej i KSeF wymagają odbioru rozliczeniowego. Źródła urzędowe zwróciły HTTP 403. Przygotowano wersjonowane projekty bez publikacji na stronie i zachowano projekt pauzy sprzedaży w stanie wyłączonym. Raport informacyjny i syntetyczne wzory faktury oraz rachunku wymagają zatwierdzenia przed użyciem księgowym. [Odbiór prawny](CONSUMER_LAW_REVIEW_CHECKLIST.md) · [Odbiór rozliczeniowy](ACCOUNTING_REVIEW_CHECKLIST.md) · [Plan Etapu 9](PACKAGES_STAGE_9_PLAN.md)
