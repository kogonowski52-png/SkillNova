# Role w administracji

Macierz po stronie aplikacji znajduje się w `src/lib/admin/access.ts`. W PostgreSQL rozstrzyga `app_private.admin_can`. Zmiany kontraktu sprawdzaj w obu miejscach i testuj bezpośrednio przez PostgREST.

| Operacja                                                         | Kursant | Redaktor | Obsługa | Administrator | Właściciel |
| ---------------------------------------------------------------- | ------- | -------- | ------- | ------------- | ---------- |
| Własne konto i nauka                                             | tak     | tak      | tak     | tak           | tak        |
| Pulpit i raporty zbiorcze                                        |         | tak      | tak     | tak           | tak        |
| Robocze kursy, kategorie, materiały i CMS                        |         | tak      |         | tak           | tak        |
| Robocze egzaminy i banki                                         |         | tak      |         | tak           | tak        |
| Odczyt i zapis klucza odpowiedzi po MFA                          |         | tak      |         | tak           | tak        |
| Obsługa spraw i podstawowe dane klientów                         |         |          | tak     | tak           | tak        |
| Wyniki indywidualne, certyfikaty i dostępy                       |         |          |         | tak           | tak        |
| Publikacja po kontroli, cennik i audyt                           |         |          |         | tak           | tak        |
| Zmiana ról, zawieszenie, dokumenty prawne, wystawca i ustawienia |         |          |         |               | tak        |

Krytyczne operacje sprawdzają w JWT podpisanym przez Supabase Auth poziom `aal2`. Kod TOTP jest weryfikowany przez Supabase. Główna macierz działa również po zmianie roli w tej samej sesji, ponieważ serwer odczytuje rolę z bazy. Użytkownik nie może zmienić swojej roli ani zawiesić samego siebie. Roli właściciela nie można zawiesić. Odebranie roli drugiemu właścicielowi wymaga pozostającego aktywnego właściciela jako operatora. Pierwsze nadanie uprawnień jest oddzielną operacją SQL z audytem.

Uprawnienie do recenzji eksperckiej nadaje właściciel konta innej, kwalifikowanej osobie po sprawdzeniu kompetencji i zapisaniu uzasadnienia. Uprawnienie dotyczy administratorów i właścicieli. Recenzent zatwierdzający kurs musi być inną osobą niż ta, która przekazała go do recenzji. Sama zmiana roli nie zatwierdza kursów ani dokumentów.

| Uprawnienie sprzedaży | Kursant | Redaktor | Obsługa | Administrator | Właściciel |
| --- | --- | --- | --- | --- | --- |
| Własne zamówienia | Tak | Tak | Tak | Tak | Tak |
| `sales_support` · lista i ograniczone szczegóły | — | — | Tak | Tak | Tak |
| `sales_ops` · pełne szczegóły, raport i gotowość | — | — | — | Tak | Tak |
| Eksport CSV i ponowienie realizacji | — | — | — | AAL2 i audyt | AAL2 i audyt |

Zarządzanie krytycznymi ustawieniami pozostaje uprawnieniem właściciela. Etap 8A nie udostępnia przełącznika sprzedaży produkcyjnej. [Szczegóły projekcji](SALES_ADMINISTRATION.md)


## Etap 8B

Centrum operatora i monitor odczytuje administrator lub właściciel z `sales_ops`. Wznowienie odczytu wymaga AAL2 oraz audytu. Nowa wersja limitu i ręczny wpis rejestru wymagają uprawnienia `owner`, AAL2 i audytu. [Środowiska](PAYMENT_ENVIRONMENTS.md)


## Etap 8C

Obsługa może rejestrować sprawy, przypisywać, przygotowywać szkice i odpowiadać. Redaktor nie może odczytywać finansów. Administrator i właściciel zarządzają rozliczeniami, przy czym zatwierdzanie zwrotu, dokumentów, korekt, wydatków i eksport wymagają MFA. Wniosek zatwierdza drugi operator. Wersje polityk i profilu zatwierdza właściciel w trybie testowym. [Zabezpieczenia](REFUND_SECURITY.md)

## Etap 9

Odczyt i skład ofert wymagają uprawnienia cennika. Zapis, archiwizacja i zatwierdzenie wymagają MFA, a zatwierdzenie syntetycznego programu wymaga drugiego administratora. Odczyt okresów wymaga roli obsługującej dostępy. Eksport raportu i decyzje przy certyfikacie ścieżki wymagają MFA.

## Operacje marketingowe

Panel stosuje istniejące role i centralne uprawnienia. Krytyczna akceptacja kampanii i promocji wymaga AAL2, dopuszczonej roli i innego administratora przy zatwierdzeniu. Eksport odbiorców jest ograniczony do właściciela z AAL2 i rejestrowany. [Macierz marketingu](MARKETING_SECURITY.md)

## Etap 11

Analityka korzysta z uprawnienia `pricing` na trasie i w RPC oraz wymaga AAL2 przy odczycie agregatów. Nie dodano eksportu analitycznego. Edycja SEO i bloga nadal korzysta z dotychczasowych uprawnień, audytu i MFA dla krytycznych zmian.
