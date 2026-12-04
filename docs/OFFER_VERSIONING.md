# Wersjonowanie ofert

Istniejąca tabela `products` przechowuje tożsamość kursu, pakietu, ścieżki i wariantu Premium. `prices` przechowuje kwoty PLN w groszach. Każda wersja oferty zawiera opis, cele, wymagania, zasady dostępu i ukończenia, uporządkowany skład oraz historię zmian. Propozycja ceny pozostaje wartością roboczą. Zatwierdzona wersja wskazuje dokładny rekord ceny.

Edycja tworzy nowy szkic. W izolacji może go zatwierdzić drugi administrator z MFA, gdy syntetyczny produkt jest aktywny i każdy składnik przechodzi bramkę gotowości. Archiwizacja wstrzymuje nowe zakupy tej wersji. Produkcyjne oferty są szkicami lub zapowiedziami.

Checkout ponownie oblicza cytat na serwerze. Zapisuje warunki, numer wersji, typ i cenę, a uporządkowany skład trafia do `order_item_courses`. Fulfillment odczytuje wyłącznie migawkę. Wydanie kursu przy zakupie jest danymi historycznymi. Przeglądanie w LMS korzysta z aktualnego opublikowanego wydania zgodnie z polityką `current_release`.

Zmiana aktualnego wydania kursu może wymagać obsługi przez prowadzącego, jeżeli uczestnik nie zdążył zaliczyć wersji przypiętej do programu certyfikacji. Zapis ukończenia i wydany certyfikat zachowują datę oraz wydanie.
