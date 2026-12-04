# Cykl zamówienia i płatności

```mermaid
stateDiagram-v2
  [*] --> Oczekuje
  Oczekuje --> Nieudana: brak otwartych prób po błędzie
  Nieudana --> Oczekuje: następna próba
  Oczekuje --> Anulowana: właściciel zamówienia
  Nieudana --> Anulowana: właściciel zamówienia
  Oczekuje --> Wygasła: koniec ważności
  Nieudana --> Wygasła: koniec ważności
  Oczekuje --> Potwierdzona: zgodne zdarzenie
  Nieudana --> Potwierdzona: zgodne zdarzenie
  Anulowana --> Potwierdzona: późna wpłata do wyjaśnienia
  Wygasła --> Potwierdzona: późna wpłata do wyjaśnienia
```

Zamówienie ma 30 minut ważności i maksymalnie osiem prób. Nieudana, anulowana lub wygasła próba nie zamyka samodzielnie całego zamówienia przed jego terminem. Próba ma własny stan oraz identyfikator sesji. Zgodne potwierdzenie może dotrzeć po zdarzeniu odmowy. Powtórzenie tego samego identyfikatora zdarzenia jest idempotentne. Użycie identyfikatora z inną treścią jest konfliktem. Nieudana próba nigdy nie odwraca prawidłowej wpłaty.

| Przypadek | Finansowy stan zamówienia | Realizacja |
| --- | --- | --- |
| Zgodna pierwsza wpłata na ważne zamówienie | Potwierdzona | Zakolejkowana → zrealizowana |
| Przerwa po zapisaniu wpłaty | Potwierdzona | Zakolejkowana i wznawiana przez worker |
| Błąd przy nadawaniu | Potwierdzona | Do wyjaśnienia. Administrator z MFA może zlecić ponowienie |
| Wpłata po anulowaniu lub wygaśnięciu | Potwierdzona i oznaczona jako późna | Do wyjaśnienia |
| Druga rzeczywista wpłata w innej próbie symulatora | Potwierdzona, druga próba zachowana | Pierwotna realizacja i nadpłata do rozliczenia |
| Rozbieżność kwoty lub waluty | Stan wpłaty zachowany | Brak nowego dostępu, wpis w rejestrze zdarzeń |

Baza używa blokady wiersza zamówienia, a potem próby. W osobnej transakcji worker nadaje uprawnienia dla całej migawki lub zapisuje kontrolowany błąd. Przyznanie i wpis potwierdzenia w outboxie należą do jednej transakcji. Nie ma operacji zaksięgowania wpłaty przez administratora. Zwroty, reklamacje płatnicze i uzgodnienia z operatorem wymagają przyszłego przepływu zdarzeń. [Kontrakt dostawcy](PAYMENT_PROVIDER_CONTRACT.md)


## Etap 8B

Laboratorium dopuszcza `pending` jako zdarzenie płatnicze dla istniejącej próby. Powtórzenie nie zmienia opłaconego zamówienia. Wysłanie inicjalizacji i zapis odpowiedzi mają odrębne stany, a trwała kolejka odzyskuje niejednoznaczny wynik wyłącznie odczytem. [Uzgadnianie](PAYMENT_RECONCILIATION.md)


## Etap 8C

Zamówienie zachowuje stan potwierdzonej wpłaty w razie późniejszego zwrotu. Dyspozycja ma własne zdarzenia od rezerwacji i zatwierdzenia po potwierdzenie rozliczenia. Klient śledzi te zdarzenia w historii zwrotów. Awaria lub niejednoznaczność nie zmienia historii zakupu. [Zwroty](REFUNDS.md)
