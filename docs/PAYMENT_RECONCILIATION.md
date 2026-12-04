# Uzgadnianie i ponowienia

Próba powstaje przed żądaniem HTTP. Operacja `dispatch` pod blokadą zamówienia oznacza ją jako wysłaną dokładnie raz i tworzy trwałe zadanie odczytu. Odpowiedź może później przypiąć zewnętrzną sesję i identyfikator płatności. Gdy odpowiedź nie dotrze, stan `uncertain` zachowuje referencję i odczyt jest ponawiany. Worker nigdy nie odtwarza operacji tworzenia płatności po niejednoznacznym wyniku.

Worker przydziela zadanie przez `FOR UPDATE SKIP LOCKED` z 60-sekundową dzierżawą. Odczyt sieciowy odbywa się poza transakcją. Wynik przyjmowany jest wyłącznie dla aktualnego identyfikatora dzierżawy. Kolejka odczekuje przed pierwszym odczytem, następnie zwiększa odstęp do maksymalnie 900 sekund. Po ośmiu próbach zapisuje sprawę do wyjaśnienia. Przegląd kolejki i wieku zadania znajduje się w centrum operatora. Administrator może zlecić wyłącznie ponowny odczyt w sesji MFA. Operacja zapisuje audyt.

Zgodny odczyt i powiadomienie spotykają się w tej samej maszynie stanów. Osobno pozostają wpłata potwierdzona, realizacja i historia dostępu. Rozbieżność, późna płatność i druga wpłata trafiają do rejestru. W trakcie tego wydania kontrola wieku i alert są prezentowane w pulpicie. Zewnętrzny monitoring, uzgadnianie prowizji i wypłat oraz akcje zwrotów wymagają odrębnego odbioru. [Cykl zamówienia](ORDER_LIFECYCLE.md)
