# Dostępy z zamówień

Pojedynczy kurs z istniejącym dostępem bez ustalonego końca jest blokowany przy ponownym zamówieniu. Aktywny dostęp czasowy jest widoczny z terminem. Zakup może tworzyć niezależne źródło zgodnie ze wskazanym w podsumowaniu czasem nowego produktu. Czas liczymy od realizacji. Pakiet pokazuje nakładanie się na każdym kursie, zachowuje pełną cenę i nie zmienia wcześniejszych źródeł. Koszyk nie dopuszcza podwójnego użycia tego samego kursu przez dwie pozycje.

Źródła odczytywane przez koszyk obejmują zakup kursu, pakiet, dostęp bezpłatny, decyzję administratora i abonament. Dotychczasowy ręczny dostęp zachowuje typ `admin`. Faktyczny zakup testowy zapisuje `purchase` z `source_reference=commerce:test:<uuid zamówienia>`. `order_item_courses` potwierdza zakres i połączenie z pakietem lub samodzielnym produktem. Serwer wywołuje `app_private.grant_course_access`. Funkcja tworzy potrzebny zapis `enrollments` i ułatwia wyświetlenie materiałów w istniejącym LMS.

Migawka przechowuje bieżącą wersję z momentu zakupu dla historii. Reguła `current_release` udostępnia aktualne wydanie zgodnie z mechanizmem LMS. Archiwizacja wyłącza kolejne zakupy, ale wcześniej pojedynczo sprzedane, nadal opublikowane wydanie może zostać udostępnione z migawki. Nieudana realizacja wymaga poprawienia jej przyczyny. Ponowienie przetwarza wyłącznie ten sam zakup.

Worker przyznaje uprawnienia wyłącznie dla oznaczonego zamówienia testowego, zgodnego zdarzenia i pary syntetycznego ID `SN-89xxx` oraz sluga `test-sprzedazy-*`. Ograniczenia nie zastępują odseparowanej bazy lokalnej. Treści handlowe nie są publikowane w celu sprawdzenia płatności. [Bezpieczeństwo](ORDER_SECURITY.md)


## Etap 8C

Przy zakończonym zwrocie cofnięcie dotyczy wierszy `purchase` o source_reference danego zamówienia i wyłącznie objętej pozycji. Późniejsze nadanie dla tej samej pozycji uwzględnia już potwierdzony zwrot. Refundacja kwoty, nadpłaty albo niezrealizowanej spóźnionej wpłaty nie zmienia dostępu z innych zakupów i przydziałów. Funkcje zwrotów nie zmieniają rekordów postępu, notatek, egzaminów i certyfikatów. [Zwroty](REFUNDS.md)

## Etap 9

Pakiet i ścieżka używają migawki zamówienia oraz dotychczasowych źródeł zakupu. Premium tworzy oddzielne źródło dla każdego opłaconego okresu. PostgreSQL weryfikuje początek i koniec dostępu niezależnie od workera. [Uprawnienia Premium](PREMIUM_ENTITLEMENTS.md)
