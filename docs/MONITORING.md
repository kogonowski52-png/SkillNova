# Monitoring i diagnostyka

`GET /api/health` sprawdza, czy proces odpowiada. `GET /api/readiness` zwraca gotowość katalogu (także w jawnym trybie demo), 503 przy braku katalogu. Zwracane dane ograniczają się do statusu. Stan workerów, błędy Supabase i problemy mailowe sprawdzaj w wewnętrznych logach i dotychczasowej sekcji stanów administracji.

Przed produkcją dodaj alerty dla 5xx, błędów katalogu, zalegających zadań, wypełnienia dysku i awarii materiałów. Wyłącz zapisywanie tokenów, adresów klientów i pełnych payloadów. Dokumentuj kryteria retencji, odpowiedzialność i procedurę eskalacji.
