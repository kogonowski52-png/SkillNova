# Kontrakt adaptera płatności

`PaymentProvider` w `src/domain/providers.ts` przyjmuje zweryfikowaną próbę z `orderId`, `attemptId`, `amount`, `currency`, `method` i kluczem idempotencji. `createSession` zwraca identyfikator sesji oraz zweryfikowany adres. `getStatus` służy do odczytu stanu. `verifyWebhook` uwierzytelnia surowe bajty i zwraca znormalizowane zdarzenie. Spodziewane pola obejmują operatora, środowisko, identyfikatory zdarzenia, zamówienia, sesji oraz próby, typ, kwotę i walutę. Opcjonalny kontrakt `refund` rezerwuje granicę dla osobnego procesu zwrotów.

Etap 8A ma jeden adapter `simulator`. UUID próby identyfikuje też jego sesję. Adres jest względną trasą znanej origin i jest generowany na serwerze. Adapter produkcyjny będzie musiał zapisać powiązanie zwróconej sesji z próbą, wspierać bezpieczne ponowienie utworzenia mimo awarii odpowiedzi oraz przetestować adresy akceptowane według oficjalnego protokołu. Status finansowy ustala rejestr zdarzeń w bazie. Sprawdzanie w zewnętrznym API musi odbywać się poza transakcją.

Miejsce na dane produkcyjne i kod rozszerzeń nie odblokowuje integracji. Schemat prób obecnie dopuszcza wyłącznie `simulator`, a rejestr zdarzeń wyłącznie środowisko `test`. Rozszerzenie dopuszczalnych wartości wymaga nowej migracji i odrębnego odbioru. [Plan Etapu 8B](PAYMENTS_STAGE_8B_PLAN.md)


## Etap 8B

Kontrakt Etapu 8B rozróżnia `PaymentReference`, `ProviderTransaction` i `PaymentEvent`. `capabilities`, `getStatus` i `reconcilePayment` pozwalają odczytać istniejącą transakcję lub ustalić jej brak. `providerSessionId` może być nieznany. Zweryfikowany `pending` jest zdarzeniem, które nie przyznaje dostępu. [Status HotPay](HOTPAY_INTEGRATION.md)

## Odczyt HotPay w Etapie 8B.1

Wynik inicjalizacji może zawierać sam zweryfikowany adres płatności. PostgreSQL przechowuje go w prywatnym rekordzie próby i pomija w projekcjach klienta i panelu. Identyfikator zewnętrzny jest ciągiem tekstowym, niezależnym od UUID próby. Kontrakt uzgadniania umożliwia zwrócenie listy obserwacji wymagających klasyfikacji. W HotPay żadna z nich samodzielnie nie potwierdza płatności. [Dokumentacja protokołu](HOTPAY_PROTOCOL_CONTRACT.md)


## Etap 8C

Serializator przyszłego zwrotu HotPay przygotowuje `API_KEY`, `USLUGA`, `ID_PLATNOSCI` i kwotę PLN. Lokalny klucz idempotencji nie jest wysyłany. Adapter nadal zgłasza `refunds: false`. Przyszłe wysłanie i odczyt stanu wymagają potwierdzonych reguł operatora. [Kontrakt](HOTPAY_PROTOCOL_CONTRACT.md)
