# Sprzedaż testowa Kursavio

Etap 8A obejmuje jednorazowe zamówienia kursów i próbę syntetycznego pakietu. Ceny pochodzą z `products` i `prices`. Uprawnienia i zapisy do nauki wykorzystują istniejące `course_entitlements` oraz `enrollments`. Symulator nie obciąża rachunku. Bez jawnego trybu lokalnego aplikacja wyświetla wyłączony checkout.

| Obszar | Trasy |
| --- | --- |
| Koszyk | `/koszyk`, `POST /api/koszyk` |
| Zamówienie | `/zamowienie` |
| Płatność testowa | `/platnosc-testowa/[id]`, `POST /api/platnosci/testowe` |
| Panel kursanta | `/panel/zamowienia`, `/panel/zamowienia/[id]`, `/panel/zamowienia/[id]/potwierdzenie` |
| Administracja | `/administracja/sprzedaz`, `/administracja/zamowienia`, `/administracja/zamowienia/[id]`, `/administracja/platnosci`, `POST /administracja/zamowienia/eksport` |

Migracje `202612040002`–`202612040005` tworzą schemat, checkout, płatności i administrację. Piętnaście nowych tabel pozostaje w `app_private` z RLS. Aplikacja używa ograniczonych funkcji RPC. Katalog, recenzje, definicje produktów, materiały i wcześniejsze uprawnienia pozostają we własnych strukturach. [Baza danych](DATABASE.md)

```mermaid
sequenceDiagram
  participant K as Kursant
  participant A as Kursavio
  participant P as PostgreSQL
  participant S as Symulator
  participant W as Worker
  K->>A: Potwierdź koszyk i dokumenty
  A->>P: Porównaj migawkę i utwórz zamówienie
  P-->>K: Numer zamówienia
  K->>S: Rozpocznij próbę płatności
  S->>A: Podpisane powiadomienie
  A->>P: Zapisz zdarzenie i stan finansowy
  W->>P: Przyznaj dostęp i zaplanuj potwierdzenie
  W->>W: Dostarcz wiadomości do lokalnego Mailpit
  K->>A: Otwórz zamówienie i lekcję
```

[Checkout](CART_AND_CHECKOUT.md) · [Stany zamówienia](ORDER_LIFECYCLE.md) · [Bezpieczeństwo](ORDER_SECURITY.md) · [Uruchomienie lokalne](PAYMENT_SIMULATOR.md)


## Etap 8B

Etap 8B dodaje `/platnosc-laboratoryjna/[id]`, `POST /api/platnosci/laboratorium/notyfikacje` i widoki operatora, limitu oraz gotowości w administracji. Przygotowana trasa `/api/platnosci/hotpay/notyfikacje` jest zamknięta. [Raport Etapu 8B](COMMERCE_STAGE_8B_REPORT.md)


## Etap 8C

Panel testowy przyjmuje zgłoszenia i wnioski, wystawia prywatne dokumenty oraz prowadzi rozliczenia i ewidencję zdarzeń. Zwroty rozlicza miejscowy symulator bez połączenia z operatorem. Produkcja, zatwierdzenie prawne, rzeczywiste wypłaty i zwroty nadal wymagają osobnego odbioru. [Raport Etapu 8C](COMMERCE_STAGE_8C_REPORT.md)

## Etap 9

Wspólny checkout przyjmuje cztery rodzaje produktów testowych. Premium 30 i 365 to dwa warianty jednorazowej płatności. Każdy zakup przechodzi ten sam zapis płatności i realizację. [Pakiety](COURSE_BUNDLES.md) · [Premium](PREMIUM.md)

## Rabaty i źródła sprzedaży

Testowy checkout rozlicza jeden kod w groszach i utrwala pozycje netto przed utworzeniem próby płatności. Raport marketingowy czyta zweryfikowane zamówienia i zwroty, a kampania korzysta z istniejącej ewidencji kosztów. [Kody rabatowe](DISCOUNT_CODES.md) · [Budżet](MARKETING_BUDGET.md)
