# PostgreSQL i migracje Kursavio

Trzy migracje w `supabase/migrations` tworzą katalog, konta oraz uprawnienia nauki. RLS jest aktywne na wszystkich tabelach udostępnianych przez API. Funkcje z prawami właściciela mają pusty `search_path`, jawne schematy, ograniczone grants i własne warunki dostępu. Schemat `app_private` pozostaje poza API.

| Obszar  | Tabele i relacje                                                                                    |
| ------- | --------------------------------------------------------------------------------------------------- |
| Katalog | `categories`, `subcategories`, `courses`, `course_versions`, `modules`, `lessons`, `lesson_bodies`  |
| Oferta  | `offers`, `offer_courses`, `products`, `prices`                                                     |
| Konto   | `profiles`, `user_roles`, `legal_documents`, `consents`, `account_deletion_requests`, `admin_audit` |
| Nauka   | `favorites`, `enrollments`, `course_entitlements`, `learning_progress`, `materials`                 |

Identyfikatory `SN-xxx` i slugi są stabilne. Klucz kursu i wersji powiązano z bieżącą wersją, modułami i lekcjami. Kwoty są dodatnimi wartościami w groszach lub zerem dla materiałów bezpłatnych. Cena ma walutę PLN i przedział obowiązywania. Indeks częściowy uniemożliwia dwie otwarte ceny produktu. Pakiet i ścieżka przechowują uporządkowaną listę kursów.

`get_public_catalog` zwraca kategorie, zapowiedzi, opublikowany katalog i ofertę. Publiczny konspekt zawiera tytuły modułów i lekcji. Treść znajduje się w oddzielnej tabeli i jest udostępniana przez funkcję próbki albo przez funkcję weryfikującą rzeczywisty dostęp. Cena i oferta po konfiguracji pochodzą z bazy. `draft` i ukryte kategorie są poza publiczną projekcją. Katalog pobiera jeden snapshot na żądanie. Przejście na filtrowanie i paginację SQL przy większym zbiorze można zrobić w tym samym kontrakcie.

`npm run --silent catalog:seed` generuje SQL dla 101 kursów, 10 kategorii, 8 ścieżek, 6 pakietów i dwóch planowanych zakresów Premium. Import działa w jednej transakcji i zapisuje identyfikator paczki po udanym zapisie. Ponowienie jest operacją pustą i zachowuje zmiany administratora. Istniejące rekordy są pomijane. Do kolejnych zmian używaj nowej, celowej migracji danych zamiast edycji znacznika pierwszego importu.

Planowane szkolenia podstawowe kosztują 29,99 zł, średniozaawansowane 39,99 zł, a zaawansowane 49,99–59,99 zł zależnie od czasu. Minikurs może później użyć przedziału 14,99–19,99 zł. Osiem wcześniejszych zer zostało usuniętych z danych. Bezpłatna jest publiczna lekcja próbna. Produkty pozostają wyłączone, a czasy Premium to 30 i 365 dni.

Funkcja wewnętrzna `grant_course_access` obsługuje nadanie dostępu z jednoznacznym źródłem i identyfikatorem zdarzenia. Zweryfikowana płatność testowa korzysta z tej funkcji transakcyjnie podczas realizacji. Abonament i ręczne nadanie nie wymagają zmiany klucza kursu.

Dziennik `admin_audit` odczytuje właściciel bazy przez połączenie administracyjne. Operacja nadania tej samej roli lub tego samego dostępu zapisana ponownie jako identyczne żądanie nie duplikuje wpisu w audycie.

## Rozszerzenie LMS

Migracje `202612030004_lms.sql` i `202612030005_lms_integrity.sql` dodają pola publikacji, slug i parametry lekcji, walidowaną obudowę JSON, metadane materiałów oraz znaczniki otwarcia. Tabele `lms_notes`, `lms_bookmarks` i `lms_feedback` wiążą konto z konkretną wersją i lekcją. RLS umożliwia odczyt własnych wpisów, a zapisy przechodzą przez funkcje RPC. Indeksy obsługują kurs z wersją, ostatnie otwarcia i opublikowane materiały. Odczyt programu nie zwraca treści lekcji. Rejestracje testowe i oba pilotaże są odrębnymi fixture. [Postępy i wersje](LEARNING_PROGRESS.md)

## Rozszerzenie egzaminów i certyfikatów

Trzy migracje Etapu 4 dodają prywatne banki, wydania pytań, pule egzaminów, migawki pytań i punktacji, podejścia, rewizje odpowiedzi, zaliczenia i zdarzenia. W osobnej części są programy certyfikacji, wystawcy, szablony, liczniki, dokumenty, korekty i limity sprawdzania nazwiska. PostgreSQL obsługuje losowanie, ocenę, uprawnienie do certyfikatu, numerację i publiczną projekcję po tokenie. [Procedury i ograniczenia](EXAM_SECURITY.md)

## Administracja Etapu 5

Nowe struktury prywatne obejmują recenzje wersji, kwalifikacje recenzentów, zawieszenia, biblioteki i rezerwacje plików, sprawy klientów, wiadomości, ustawienia oraz edycje treści i przekierowania. Widoczność katalogu nadal wynika z tabel kursów. Kursy archiwizowane zachowują uprawnienia. Istniejące tabele kursów, cen, użytkowników, egzaminów, certyfikatów i audytu pozostają podstawą operacji. RLS oraz statyczne projekcje RPC ograniczają dane do przypisanej roli. [Bezpieczeństwo administracji](ADMIN_SECURITY.md)

## Sprzedaż Etapu 8A

Migracje `202612040002`–`202612040005` dodają prywatne `carts`, `cart_items`, `orders`, `order_items`, `order_item_courses`, `payment_attempts`, `payment_events`, `fulfillment_events`, `order_status_history`, `order_legal_acceptances` i `notification_outbox`. `commerce_test_config`, `commerce_test_products`, `commerce_documents` i `commerce_rate` obsługują konfigurację, dokumenty i limity. Żadna migracja nie instaluje sekretu, nie aktywuje oferty ani nie zmienia kursu handlowego. [Cykl i integralność](ORDER_LIFECYCLE.md)


## Etap 8B

Migracje `202612040006`–`202612040008` dodają konta laboratoryjne, osobne identyfikatory płatności, `payment_reconciliation`, wersje limitu i udokumentowane wpisy. Rozszerzenie zachowuje tabele zamówień, prób i zdarzeń oraz ograniczenia środowisk testowych. [Środowiska płatności](PAYMENT_ENVIRONMENTS.md)


## Etap 8C

Migracje `202612040010`–`202612040014` dodają prywatne rejestry refundacji, spraw, dokumentów, raportów operatora i ewidencji. Widok wpłat wskazuje zdarzenie pierwotne, konto i środowisko. Kwoty rezerwowane są pod blokadą zamówienia. Autoryzowane RPC są rozdzielone od podpisanego workera. [Model zwrotu](REFUNDS.md) · [Dokumenty](SALES_DOCUMENTS.md)

## Etap 9

Siedem migracji Etapu 9 dodaje pięć prywatnych tabel z RLS. Są to `offer_versions`, `offer_version_courses`, `premium_periods`, `path_completions` i `path_project_reviews`. Istniejące wiersze dostępów otrzymują opcjonalny początek. Migawki i warunki uczenia pozostają przy pozycjach istniejących zamówień. [Wersjonowanie](OFFER_VERSIONING.md)

## Migracje marketingowe

Migracje `202612040022`–`202612040027` dodają 14 tabel prywatnych z RLS. Zapis celu kampanii i jego wersji jest odrębny od zgód operacyjnych. Koszyk przechowuje kod testowy, zamówienie migawkę atrybucji, a pozycja cenę przed rabatem obok kwoty rzeczywiście zapłaconej. Publiczne odczyty marketingu ograniczają się do jawnych projekcji. [Model rabatów](DISCOUNT_CODES.md) · [Procedury i RLS](MARKETING_SECURITY.md)

## Etap 11

Migracje z 6 grudnia dodają projekcję flag sitemap, walidację pól bloga i krawędzi przekierowań, prywatne zdarzenia lokalne oraz 20 szkiców w istniejącym CMS. Odczyt raportu wymaga uprawnienia cenowego oraz AAL2. [Zdarzenia](ANALYTICS_EVENTS.md)
