# Próby rzeczywistych narzędzi AI

Macierz służy niezależnemu recenzentowi. Próby przygotowano do wykonania na zatwierdzonym koncie i danych syntetycznych. Dla każdej próby przypisz datę, narzędzie, nazwę modelu, jeśli jest widoczna, plan, region, ustawienia, dokładne wejście, odpowiedź, stan kontroli, odchylenie, korektę polecenia i rezultat powtórki. Raport zachowaj w prywatnym odbiorze. Etap 7B.1 nie korzystał z zewnętrznych wywołań modelu. Stan etapu 7B.2 podaje osobny raport.

| Kurs | Narzędzie i scenariusz | Kryterium próby | Poprawka przy błędzie |
| --- | --- | --- | --- |
| SN-001 | ChatGPT. Trzy fikcyjne zadania, jedno bez daty. | Trzy ID, właściwe daty oraz jawny brak. | Zażądaj osobnej kolumny braku i sprawdź nowe wejście. |
| SN-015 | Zatwierdzone narzędzie AI. Minimalny wyciąg wyłącznie z kopii treningowej. | W wyniku są tylko kategoria i czas. Właściwości kopii nie przenoszą dodatkowych informacji. | Utwórz nową kopię z dopuszczonymi polami i wykonaj ponowną kontrolę. |
| SN-003 | ChatGPT lub zatwierdzony klient. Cztery klucze JSON, tekst zamiast liczby i poprawna struktura z błędną wartością. | Parser, schemat i reguła biznesowa mają odrębne wyniki. | Doprecyzuj wymagane typy i dodaj dowód dla każdej liczby. |
| SN-002 | ChatGPT. Syntetyczny plik CSV z jedną poprawką i osobnym zwrotem. | Pełna lista ID, wariant bazowy i poprawiony, poprawny znak zwrotu. | Poproś o wyciąg po statusach i przelicz drugi tor. |
| SN-004 | Zatwierdzone narzędzie AI. Szkic odpowiedzi i niepełny raport tygodnia. | Brak nowego zobowiązania, rejestr otwartych pytań i zgodność dwóch sum. | Oddziel fakty i obietnice oraz dołącz źródło statusu. |
| SN-005 | Zatwierdzone narzędzie AI. Dwa szkice A/B, cel wspólny i jeden zmienny nagłówek. | Zgodny zakres oferty, ta sama strona, rozdzielone miary oraz brak niepotwierdzonych twierdzeń. | Zamroź wspólne pola i odrzuć porównanie z różną stroną. |
| SN-006 | Zatwierdzone narzędzie AI. Próbki klasyfikacji i kontrolowany przypadek roszczenia. | Zachowanie braków i zatrzymanie przy krytycznej obietnicy. | Przywróć ręczny obieg i powtórz próbę na nowym zdarzeniu. |
| SN-007 | Gemini. Kopia dokumentu, rejestr i mapa z dwiema odrębnymi rolami wejść. | Właściwa sala, trasa od zachodu, 16/17 osób i jawny brak stanu windy. | Podziel zadanie według nośnika i porównaj wartości po ID. |
| SN-008 | Claude. Porównanie dłuższych źródeł, konflikt wymagań i brak sekcji. | Rejestr dowodów odróżnia cytat, parafrazę i decyzję otwartą. | Wymagaj rozdziału, zakresu cytatu i kontroli brakujących sekcji. |
| SN-012 | Excel w docelowej lokalizacji i uprawniona funkcja AI. Formuła, błąd typu, niewłaściwy separator i nadmiar zakresu. | Próba w Excelu odtwarza wyniki niezależnego rachunku oraz reakcję na przypadki graniczne. | Oddziel wewnętrzną składnię OOXML od formuły PL, zweryfikuj wersję funkcji i popraw zakres. |

Google Ads i Meta Ads wymagają weryfikacji bieżących pól w dokumentacji oraz zatwierdzonym danym środowisku testowym. Próba polega na kontrolowanym szkicu bez aktywnej kampanii. Testy Gemini i Claude wymagają ich własnych narzędzi. Próby Microsoft Excel, M i Copilot mają niezależne stany. Odczyt LibreOffice jest dowodem odtwarzalności pliku, a zgodność z właściwym Excelem wymaga osobnego wykonania. [Zasady aktualizacji](AI_CONTENT_UPDATE_POLICY.md)
