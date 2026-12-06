# Centrum zarządzania Kursavio

Otwórz `/logowanie` na swoim zweryfikowanym koncie, a następnie wybierz **Administracja**. W menu konta otwórz **Zabezpieczenie konta**, zeskanuj kod w aplikacji TOTP i wpisz sześć cyfr. Przy kolejnych logowaniach wystarczy potwierdzić kod. Właściciela nadaje uprawniony operator podczas konfiguracji Supabase. Kolejnych operatorów zaprasza się przez nadanie ról w szczegółach konta.

## Codzienna praca

1. **Kursy → Dodaj kurs** tworzy szkic ze stabilnym ID. Użyj nazwy podkategorii z bieżącej kategorii. W szczegółach otwórz edycję oferty, program, ustawienia SEO i historię. Utwórz nową wersję przed zmianą opublikowanego programu.
2. **Cennik** pozwala otworzyć historię produktu i wpisać kwotę w PLN. Baza zapisuje cenę w groszach z datą początku obowiązywania i zamyka poprzednią. Zapis wymaga uzasadnienia i MFA.
3. **Gotowość katalogu** pozwala wybrać brakujący element, kategorię i kurs. W sekcji kontroli jakości przekaż wersję do recenzji. Zatwierdzenie, publikację i archiwizację wykonują uprawnione osoby. [Workflow publikacji](COURSE_PUBLICATION_WORKFLOW.md)
4. **Materiały → Prześlij plik** przyjmuje plik powiązany z konkretną lekcją. Biblioteka pokazuje dostęp, stan i metadane. Uprawniony administrator może udostępnić materiał po kontroli. [Biblioteka materiałów](MEDIA_LIBRARY.md)
5. **Banki pytań** tworzą banki dla konkretnej wersji kursu. Każde pytanie przechodzi recenzję. Przejdź do **Quizów i egzaminów**, wpisz identyfikator banku, ustaw parametry i aktywuj wydanie. Pierwsze ustawienie puli przypina zatwierdzone wydania pytań. [Format pytań](QUESTION_BANK_FORMAT.md) · [Egzaminy](ASSESSMENTS.md)
6. **Użytkownicy** pokazują stan konta oraz dostępny dla roli zakres kursów, wyników i spraw. W **Dostępach** przyznaj odrębne uprawnienie z datą wygaśnięcia albo bezterminowo. Cofnij właściwy wpis ręczny, zachowując pozostałe źródła.
7. **Zgłoszenia** pozwalają przypisać operatora, zmienić status i odpisać kursantowi. Użytkownik może otworzyć rozmowę w **Moich zgłoszeniach**. [Obsługa zgłoszeń](SUPPORT.md)
8. **Certyfikaty** umożliwiają wyszukanie dokumentu, otwarcie PDF, korektę lub unieważnienie z uzasadnieniem. Ponowne otwarcie PDF automatycznie wznawia próbę generowania. Konfigurację wystawcy znajdziesz w **Ustawieniach**. [Certyfikaty](CERTIFICATES.md)
9. **Strona główna i CMS** pozwala zapisać zmiany, otworzyć podgląd redaktora, zatwierdzić oraz przywrócić wersję. **Blog** zachowuje adresy dotychczasowych artykułów. **SEO** umożliwia kontrolę metadanych i przekierowań. [CMS](CMS.md)
10. **Dokumenty prawne** pozwalają przygotować szkic, zatwierdzić i wycofać wersję oraz sprawdzić liczbę zgód. Właściciel potwierdza prawdziwą treść po sprawdzeniu jej poza systemem. **Stan systemu** odróżnia wyniki bieżących prób od informacji o konfiguracji. [Uprawnienia](ADMIN_PERMISSIONS.md)

Pełny wizualny kreator bloków, zintegrowany import całego kursu i masowe przygotowanie materiałów są zadaniami Etapu 6. Sprzedaż, integracja HotPay lub Autopay, abonamenty, rabaty, automatyczna wysyłka operacyjna i potwierdzanie Google Search Console mają odrębne wymagania środowiskowe lub dalszy zakres.

## Mapa tras

Wszystkie adresy w tabeli zaczynają się od `/administracja`.

| Obszar                 | Trasy                                                                                                                                                 |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Przegląd               | `/`, `/raporty`, `/aktywnosc`, `/szukaj`                                                                                                              |
| Akademia               | `/kursy`, `/kursy/[id]`, `/kursy/[id]/podglad`, `/kursy/eksport`, `/gotowosc`, `/kategorie`, `/materialy`                                             |
| Egzaminy i certyfikaty | `/banki-pytan`, `/banki-pytan/[id]`, `/pytania/[id]`, `/egzaminy`, `/egzaminy/[id]`, `/egzaminy/[id]?tab=wyniki`, `/certyfikaty`, `/certyfikaty/[id]` |
| Klienci                | `/uzytkownicy`, `/uzytkownicy/[id]`, `/dostepy`, `/zgloszenia`, `/zgloszenia/[id]`, `/role`                                                           |
| Handel                 | `/cennik`, `/pakiety`, `/sciezki`, `/sprzedaz`                                                                                                        |
| Strona                 | `/cms`, `/blog`, `/blog/[slug]`, `/seo`                                                                                                               |
| System                 | `/dokumenty`, `/ustawienia`, `/audyt`, `/system`, `/mfa`                                                                                              |

Kursant otwiera własne sprawy w `/panel/zgloszenia`. Opublikowane dodatkowe dokumenty są dostępne pod `/informacje/[slug]`. Pobieranie i przesyłanie plików używa odrębnych kontrolowanych tras pod `/administracja/materialy` i `/administracja/certyfikaty`.

## Handel Etapu 8A

Pulpit `/administracja/sprzedaz`, rejestr `/administracja/zamowienia` oraz `/administracja/platnosci` odczytują syntetyczne dane testowe. Pulpit gotowości pokazuje trzy pierwsze produkty do niezależnego odbioru. Eksport i ponowienie realizacji wymagają MFA i zapisują audyt. [Instrukcja sprzedaży](SALES_ADMINISTRATION.md)


## Etap 8B

W obszarze płatności dostępne są centrum operatora, kolejka uzgadniania, monitor limitu i widok gotowości. Wykresy i tabele dotyczą wyłącznie danych testowych. [Uzgadnianie](PAYMENT_RECONCILIATION.md) · [Monitor limitu](UNREGISTERED_ACTIVITY_MONITORING.md)

## Etap 9

Sekcje Pakiety, Ścieżki i Kursavio Premium pokazują wersje, skład, ceny z cennika i bramkę gotowości. Edytor przeszukuje katalog po nazwie i identyfikatorze z paginacją SQL. Centrum finansowe prowadzi do raportu rodzajów produktu, a Premium pokazuje daty i zakresy uprawnień. [Wersjonowanie](OFFER_VERSIONING.md)

## Centrum marketingowe

Pod `/administracja/marketing` znajdują się m.in. lista odbiorców, kreator z podglądem mobilnym, harmonogramy, kody, promocje, CMS i raporty. Dane adresowe są maskowane w widoku, a eksport podlega odrębnej autoryzacji i audytowi. [Kampanie](EMAIL_CAMPAIGNS.md) · [Krytyczne uprawnienia](MARKETING_SECURITY.md)

## Etap 11

Centrum SEO pokazuje stan indeksowania i znacznika Search Console oraz linki do mapy, robots i redakcji bloga. Widok Analityka używa istniejącego AdminShell i przedstawia zdarzenia lokalne oraz podsumowania potwierdzonych zamówień testowych. [SEO](SEO.md) · [Konwersje](CONVERSION_TRACKING.md)
