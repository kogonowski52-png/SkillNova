# Próby protokołu i odbiór HotPay

| Warstwa | Przypadki |
| --- | --- |
| Jednostkowa | Niezależne wektory podpisu INIT i notyfikacji, surowe pola, ograniczenia multipart, poprawność kwoty, URL, odczyt wszystkich rekordów, blokada konfiguracji zewnętrznej |
| Integracyjna offline | Inicjalizacja bez ID, 24 równoległe SUCCESS, opóźnione PENDING, FAILURE przed SUCCESS, druga wpłata, odczyty bez klasyfikacji, utrata odpowiedzi, awaria zapisu, ponowienie po restarcie i awaria poczty |
| Chromium | Stan zamówienia z powrotu, dostęp do lekcji po potwierdzeniu, centrum operatora i widoki mobilne |
| Rzeczywisty sandbox | Oczekuje na dostęp, aktualne dane usługi oraz potwierdzenie zachowania operatora |

Polecenie `npm run test:hotpay` sprawdza kontrakt bez połączenia sieciowego. `npm run test:hotpay:e2e` łączy się z izolowanym PostgreSQL przez Supabase i uruchamia syntetyczny transport protokołu na pętli zwrotnej. Odbiór HotPay wymaga powtórzenia prób z rzeczywistym kontem testowym. [Wyniki Etapu 8B.1](COMMERCE_STAGE_8B1_REPORT.md) · [Plan odbioru](HOTPAY_SANDBOX_ACCEPTANCE.md)
