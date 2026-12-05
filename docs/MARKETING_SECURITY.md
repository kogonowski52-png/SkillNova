# Granice środowiska marketingowego

RPC używają pustego `search_path`, RLS, jawnych ról, MFA i audytu. Anonimowy zapis przechodzi limit aplikacji oraz podpisane wywołanie wewnętrzne. Drugi limit w bazie dotyczy kontaktu. Zgoda ma losowy identyfikator z podpisem HMAC i przechowywanym skrótem tokenu potwierdzenia.

Formularze postują z tego samego źródła. Strony z poufnymi linkami wyłączają indeksowanie, odsyłacz i cache. Wypisanie używa POST. Podgląd HTML korzysta z izolowanej ramki, a dozwolone adresy są ścieżkami w Kursavio. Podgląd odbiorców maskuje e-mail. Eksport bieżącej strony wymaga właściciela z MFA i bezpiecznego formatowania CSV.

Mailpit i PostgreSQL korzystają z lokalnych połączeń. Testowe adresy kończą się w domenie example.test lub kursavio.test. Żaden schemat nie uruchamia zewnętrznych reklam, produkcyjnej sprzedaży ani wysyłki.
