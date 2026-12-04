# HotPay · stan integracji Etapu 8B.1

Adapter wdraża wariant zaawansowanego API przelewów z walidacją parametrów. Implementacja obejmuje inicjalizację, weryfikację rzeczywistego formatu powiadomień oraz odczyt transakcji po referencji albo identyfikatorze płatności. W bieżącym wydaniu adapter uruchamia się wyłącznie w trybie offline z kontrolowanym transportem pod adresem pętli zwrotnej. [Kontrakt protokołu](HOTPAY_PROTOCOL_CONTRACT.md)

## Rejestr źródeł

| Zakres | Adres i pochodzenie |
| --- | --- |
| Inicjalizacja zaawansowana, odczyt i zwroty | Przekazany wyciąg z dokumentacji [API przelewów](https://dokumentacja.hotpay.pl/przelewy_api/) |
| Notyfikacje i podpis z SECURE | Przekazany wyciąg z dokumentacji [Notyfikacje](https://dokumentacja.hotpay.pl/notyfikacje/) |
| Produkt przelewów | Materiał wskazany w wyciągu [Przelewy](https://dokumentacja.hotpay.pl/przelewy/) |
| Limit na 2026 r. | Przekazany wyciąg z informacji urzędowej [Biznes.gov.pl](https://biznes.gov.pl/pl/firma/zakladanie-firmy/chce-wiedziec-jak-zalozyc-wlasna-firme/dzialalnosc-nierejestrowa-oraz-inne-sytuacje-w-ktorych-nie-trzeba-rejestrowac-firmy) |

Wyciągi przekazane w zadaniu są opisane jako odczytane 4 grudnia 2026 r. Niezależne ponowne pobranie z tego środowiska zakończyło się HTTP 403 na warstwie proxy. Adresów API finansowego użyły wyłącznie deklaracje w kodzie i testowany transport, który kieruje obie operacje na localhost. Dostępność sandboxa, statusy odczytu, konfiguracja konkretnej usługi i akceptacja sprzedawcy wymagają potwierdzenia u operatora. [Plan odbioru zewnętrznego](HOTPAY_SANDBOX_ACCEPTANCE.md)
