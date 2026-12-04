# Kontrakt zaawansowanego API HotPay

Zakres pochodzi z wyciągu oficjalnych materiałów przekazanego w Etapie 8B.1. Każde z trzech opisanych zapytań używa POST z `multipart/form-data`. [Rejestr źródeł](HOTPAY_INTEGRATION.md)

| Operacja | Endpoint | Pola |
| --- | --- | --- |
| Inicjalizacja z walidacją | `https://platnosc.hotpay.pl/` | `SEKRET`, `KWOTA`, `NAZWA_USLUGI`, `ADRES_WWW`, `ID_ZAMOWIENIA`, `TYP=INIT`, `HASH` |
| Odczyt | `https://api.hotpay.pl/KONTO/PRZELEW/` | `API_KEY`, `USLUGA` (sekret usługi), dokładnie jedno z `ID_PLATNOSCI` i `ID_ZAMOWIENIA` |
| Zwrot, kontrakt dla Etapu 8C | `https://api.hotpay.pl/KONTO/PRZELEW/ZWROT` | `API_KEY`, `USLUGA`, `ID_PLATNOSCI`, `KWOTA` w PLN (np. `10` za 10 zł) |

Podpis inicjalizacji obejmuje poniższy ciąg zapisany w UTF-8. Wynik SHA-256 jest zapisany szesnastkowo.

```text
HASLO_Z_USTAWIEN;KWOTA;NAZWA_USLUGI;ADRES_WWW;ID_ZAMOWIENIA;SEKRET
```

Odpowiedź inicjalizacji zawiera logiczne `STATUS`, `URL` przy sukcesie i `WIADOMOSC` przy błędzie. Potwierdzona inicjalizacja może zawierać wyłącznie URL płatności. Kursavio nie wysyła opcjonalnych pól `EMAIL` i `DANE_OSOBOWE`. Limit `ID_ZAMOWIENIA` to 64 znaki. Kursavio przesyła UUID pojedynczej próby.

Powiadomienie przychodzi jako POST multipart na `/api/platnosci/hotpay/notyfikacje`. Wymagane są `SEKRET`, `KWOTA`, `ID_PLATNOSCI`, `ID_ZAMOWIENIA`, `STATUS`, `SECURE` i `HASH`. Wzór podpisu SHA-256 obejmuje wartości w postaci otrzymanej.

```text
HASLO_Z_USTAWIEN;KWOTA;ID_PLATNOSCI;ID_ZAMOWIENIA;STATUS;SECURE;SEKRET
```

Zweryfikowana notyfikacja mapuje `PENDING` na oczekiwanie, `SUCCESS` na zapłatę, a `FAILURE` na niepowodzenie. Kursavio wiąże PLN z konkretną usługą i odrzuca zduplikowane pola, pliki, separatory w polach podpisu i nieobsługiwaną precyzję. Płatność i dostęp są osobnymi stanami.

Na udany odczyt wskazuje zewnętrzne `STATUS=true`. `TRANSAKCJE` może być pusta lub zawierać kilka rekordów. Z wymienionych w wyciągu pól adapter wykorzystuje referencję, identyfikator płatności, dokładną kwotę `KWOTA` i surowy status. `KWOTA_SALDO`, daty oraz dane osobowe pozostają poza rejestrem obserwacji. Znaczenie `STATUS` w elemencie `TRANSAKCJE`, jego dopuszczalne zapisy i reguły przejść oczekują potwierdzenia. Żaden odczyt nie przyznaje dostępu w Etapie 8B.1.

Adresy przekierowania, metody płatności, lista IP, zasady ponawiania notyfikacji i parametry sieciowe sandboxa wymagają potwierdzenia dla konkretnej usługi. Do testów Kursavio stosuje syntetyczny host i prywatną bazę. [Konfiguracja](HOTPAY_CONFIGURATION.md) · [Plan odbioru](HOTPAY_SANDBOX_ACCEPTANCE.md)
