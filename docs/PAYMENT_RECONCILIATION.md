# Uzgadnianie i ponowienia

Próba powstaje przed żądaniem HTTP. Operacja `dispatch` pod blokadą zamówienia oznacza ją jako wysłaną dokładnie raz i tworzy trwałe zadanie odczytu. Odpowiedź może później przypiąć zewnętrzną sesję i identyfikator płatności. Gdy odpowiedź nie dotrze, stan `uncertain` zachowuje referencję i odczyt jest ponawiany. Worker nigdy nie odtwarza operacji tworzenia płatności po niejednoznacznym wyniku.

Worker przydziela zadanie przez `FOR UPDATE SKIP LOCKED` z 60-sekundową dzierżawą. Odczyt sieciowy odbywa się poza transakcją. Wynik przyjmowany jest wyłącznie dla aktualnego identyfikatora dzierżawy. Kolejka odczekuje przed pierwszym odczytem, następnie zwiększa odstęp do maksymalnie 900 sekund. Po ośmiu próbach zapisuje sprawę do wyjaśnienia. Przegląd kolejki i wieku zadania znajduje się w centrum operatora. Administrator może zlecić wyłącznie ponowny odczyt w sesji MFA. Operacja zapisuje audyt.

Zgodny odczyt i powiadomienie spotykają się w tej samej maszynie stanów. Osobno pozostają wpłata potwierdzona, realizacja i historia dostępu. Rozbieżność, późna płatność i druga wpłata trafiają do rejestru. W trakcie tego wydania kontrola wieku i alert są prezentowane w pulpicie. Zewnętrzny monitoring, uzgadnianie prowizji i wypłat oraz akcje zwrotów wymagają odrębnego odbioru. [Cykl zamówienia](ORDER_LIFECYCLE.md)

## Uzgadnianie HotPay

Po oznaczeniu wysyłki jako rozpoczętej aplikacja uzgadnia transakcje po referencji próby. Utrata odpowiedzi, odmowa zewnętrznego odczytu lub pusta lista prowadzą do kontrolowanego odczytu z dzierżawą i limitem ponowień. Jeden rekord o niepotwierdzonym statusie, rozbieżność lub kilka płatności prowadzą do ręcznego wyjaśnienia. Obserwacje zawierają wyłącznie identyfikatory, kwotę, kod statusu i czas zapisu. Prawidłowo podpisana notyfikacja może przyjść przed zapisaniem URL. Tylko notyfikacja z potwierdzonym `SUCCESS` może uruchomić realizację przez dotychczasowy mechanizm LMS. [Kontrakt](HOTPAY_PROTOCOL_CONTRACT.md)
