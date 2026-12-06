# Architektura

## Etap 1

Next.js App Router renderuje trasy publiczne. Strona główna i szczegóły są generowane przy budowie. Katalog interpretuje parametry URL na serwerze i zwraca stronę zawierającą do 12 wyników. JavaScript klienta obsługuje podpowiedzi, ulubione, mobilne kontrolki, zakładki i demonstracyjny panel. Semantyczne odnośniki oraz formularz GET pozwalają korzystać z podstaw nawigacji także przed hydratacją.

Źródłem tematów jest `src/data/course-plans.json`. Projekt rozdziela dane katalogu, schemat Zod i prezentację. Pole `price` oznacza liczbę groszy w PLN. Typy publikacji to `draft`, `coming_soon` i `published`. Tylko dwa ostatnie stany mogą wejść do publicznego katalogu. Z materiałów edukacyjnych publicznie dostępna jest bezpłatna lekcja próbna. Planowane zapowiedzi mają `noindex` oraz blokadę kupna.

## Pliki importu

Walidator akceptuje JSON zawierający tablicę pełnych rekordów ze schematu `src/domain/course.ts`. W pliku Markdown umieść tę samą tablicę w ogrodzonym bloku oznaczonym `json`. Użyj `npm run catalog:validate -- ścieżka/do/pliku.json` lub odpowiednio pliku Markdown. Polecenie weryfikuje schemat, unikalność i spójność programu. Zapis danych będzie częścią panelu importu. Do importu produkcyjnego dodamy podgląd zmian, transakcyjny upsert po ID, raport błędów i oddzielny krok publikacji.

## PostgreSQL i Supabase

Kolejne etapy mogą implementować kontrakty z `src/domain/providers.ts` przez adaptery działające na serwerze. W PostgreSQL rozdziel tabele kategorii i tematów, kursów i wersji, modułów i lekcji, produktów i cen, użytkowników i uprawnień, postępów, zamówień i certyfikatów. Stosuj unikatowe indeksy na slug i ID, indeksy złożone na status i kategorię oraz indeks dopasowany do polskiego wyszukiwania. Przy większym katalogu zastąp lokalne przeszukiwanie paginowanym zapytaniem do bazy. Publiczny odczyt powinien korzystać z widoku zawierającego wyłącznie pola przeznaczone do publikacji.

Supabase Auth, prywatny Storage oraz PostgreSQL są opcjami dla kolejnego etapu. Autoryzację materiału sprawdzaj przed wydaniem krótkotrwałego adresu do pobrania. Adapter płatności przyjmuje wyliczoną po stronie serwera kwotę, identyfikator zamówienia i klucz idempotencji. Webhook potwierdza płatność dopiero po weryfikacji podpisu i zgodności zamówienia. Można wtedy dodać polskich operatorów bez zmian w katalogu.

## Administracja i marketing

Panel administracyjny ma docelowo zarządzać treścią, materiałami, egzaminami, certyfikatami, użytkownikami, sprzedażą, publikacją i raportami. Wymaga odrębnej ochrony tras i sprawdzania ról przy każdej operacji. Analytics, Search Console, Google Ads, Meta Pixel i newsletter mogą korzystać z osobnych adapterów. Uruchomienie narzędzi marketingowych wymaga wdrożenia mechanizmu zgód oraz zatwierdzenia zasad prywatności.

## Przyszłe płatności Autopay i HotPay

Autopay oraz HotPay są kandydatami na osobne adaptery kontraktu `PaymentProvider` w `src/domain/providers.ts`. Zamówienie pozostaje źródłem kwoty w groszach i waluty PLN. Po stronie serwera będą rozstrzygane sesja operatora, weryfikacja podpisu webhooka, zgodność kwoty i idempotencja zmiany stanu. Powrót klienta z bramki wyświetli stan zamówienia z serwera. Dostęp do materiałów zależy od zweryfikowanej płatności.

Początkowy model Kursavio to działalność nierejestrowana. Przed wyborem operatora trzeba potwierdzić jego aktualne warunki dla takiej formy sprzedaży, wymagane dokumenty, identyfikację sprzedawcy, warunki umowy i metody rozliczenia. Etap 1B nie ustala, czy dany operator zaakceptuje ten model. Dane weryfikacyjne i sekrety trafiają wyłącznie do ustawień serwera i uzgodnionego procesu operatora. Pierwsze uruchomienie integracji powinno odbyć się w trybie testowym.

## Etap 2

Katalog pobiera dane przez publiczną projekcję PostgreSQL. Treść lekcji, role i dane konta używają osobnych kontraktów dostępu. Serwer odczytuje sesję przez Supabase SSR, a warstwa bazy wymusza RLS niezależnie od interfejsu. Konfiguracja katalogu i sesji jest odczytywana w runtime również w obrazie Docker. [Baza danych](DATABASE.md) · [Autoryzacja](AUTHENTICATION.md)

## Etap 3

Grupa tras publicznych renderuje nagłówek i stopkę po odczycie katalogu. Środowisko nauki ma własną ramę pod `/nauka` i pobiera jedynie metadane kursu oraz bieżącą lekcję. Używa zapytań bez współdzielonego cache, a treść pochodzi z walidowanego JSON lub starszego Markdown. PDF.js jest ładowany w osobnym pakiecie dopiero na żądanie. Postęp i notatki korzystają z server actions i wersjonowanej projekcji Supabase. [LMS](LMS.md) · [Format lekcji](LESSON_CONTENT_FORMAT.md)

## Etap 4

Osobne trasy egzaminu renderują przypiętą projekcję migawek z PostgreSQL. Interfejs obsługuje odpowiedzi i wznowienie. Baza decyduje o czasie, punktach, zaliczeniu i wystawieniu dokumentu. PDF powstaje w procesie Node.js i trafia do prywatnego magazynu. Publiczny rejestr zwraca minimalny zestaw pól. [Egzaminy](ASSESSMENTS.md) · [Certyfikaty](CERTIFICATES.md)

## Centrum zarządzania

Trasy administracji używają odrębnego AdminShell oraz wspólnych tabel, filtrów i formularzy. Server Actions używają sesji operatora. Warstwa SQL rozstrzyga dostęp i zatwierdza zmiany w istniejących tabelach domenowych. CMS publikuje wyłącznie ustrukturyzowane projekcje treści. Biblioteka edukacyjna używa prywatnego Storage oraz potwierdzania integralności pomiędzy zapisem obiektu i metadanych. [Narzędzia właściciela](ADMINISTRATION.md)

## Sprzedaż Etapu 8A

Checkout, zamówienie, próba, zdarzenie i realizacja mają odrębne granice. PostgreSQL odpowiada za skład i grosze z aktywnego katalogu, idempotencję i kontrolę współbieżności. Adapter uwierzytelnia i normalizuje zdarzenia. Worker przejmuje trwały stan realizacji oraz kolejkę poczty poza obsługą webhooka. Używa istniejącego mechanizmu uprawnień LMS. [Diagram procesu](COMMERCE.md)


## Etap 8B

Etap 8B oddziela referencję, sesję, płatność, zdarzenie i konto dostawcy. Granica lokalnego adaptera tworzy próbę z zamówienia testowego, a odczyt odbywa się w oddzielnym procesie sieciowym poza transakcją. Wspólny worker używa tych samych uprawnień LMS i outboxa. [Uzgadnianie](PAYMENT_RECONCILIATION.md)

## Etap 9

Oferta ma wersję prywatną. Wspólny checkout zapisuje cenę, typ, zasady i uporządkowany skład zamówienia. Realizacja korzysta z istniejących uprawnień LMS, a okres Premium jest związany z pozycją zamówienia. [Wersjonowanie](OFFER_VERSIONING.md)

## Marketing i sprzedaż

Marketing wykorzystuje konto, katalog, checkout i ewidencję kosztów. Prywatne procedury PostgreSQL przechowują dowody zgód, rezerwacje rabatów, harmonogramy i migawki źródeł zamówienia. Worker dzieli cykl wykonania z procesem sprzedażowym i utrzymuje odrębne zadania i limity dla poczty marketingowej. [Integracja marketingowa](MARKETING.md) · [Bezpieczeństwo marketingu](MARKETING_SECURITY.md)

## Etap 11

Publiczne metadane wykorzystują wspólną politykę SEO i wersje CMS. Projekcje SEO i zgód działają w warstwie serwera. Opcjonalny zbiór analityki w prywatnym schemacie jest odrębny od raportowania finansowego. [SEO](SEO.md) · [Prywatność analityki](ANALYTICS_PRIVACY.md)
