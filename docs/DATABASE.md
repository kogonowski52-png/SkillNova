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

Funkcja wewnętrzna `grant_course_access` obsługuje nadanie dostępu z jednoznacznym źródłem i identyfikatorem zdarzenia. W przyszłości zweryfikowany webhook płatności może skorzystać z tej funkcji transakcyjnie. Abonament i ręczne nadanie nie wymagają zmiany klucza kursu.

Dziennik `admin_audit` odczytuje właściciel bazy przez połączenie administracyjne. Operacja nadania tej samej roli lub tego samego dostępu zapisana ponownie jako identyczne żądanie nie duplikuje wpisu w audycie.
