# Zdarzenia Kursavio

Lokalna przeglądarka rejestruje `page_view`, `view_item_list`, `view_item`, `view_cart`, `begin_checkout`, `add_to_cart` i `remove_from_cart`. Otwarcie zamówienia oznacza rozpoczęty widok checkoutu. Zmiany koszyka są emitowane po potwierdzeniu odpowiedzi API. Jedna wizyta na trasie może mieć zarówno wyświetlenie, jak i zdarzenie etapu. Liczby są liczbami zdarzeń, nie unikalnymi sesjami.

Po stronie bazy istnieje lokalna projekcja `purchase` i `refund`. `select_item`, `add_payment_info`, `view_promotion`, `select_promotion`, `sign_up` i `generate_lead` pozostają do odbioru z odpowiednim rzeczywistym źródłem. Odbiornik nie przyjmuje zakupu lub zwrotu od klienta.
