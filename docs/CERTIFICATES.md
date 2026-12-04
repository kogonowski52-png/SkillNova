# Certyfikaty Kursavio

Po zdanym egzaminie końcowym PostgreSQL sprawdza aktualny dostęp, publikację kursu, bieżącą wersję, wymagane lekcje i quizy, aktywny program certyfikacji i zatwierdzonego wystawcę. Uczestnik potwierdza imię i nazwisko. W tej samej operacji serwer tworzy rekord wystawienia. Nie są potrzebne dodatkowe dane identyfikacyjne. Następne wywołania zwracają istniejący dokument dla tego kursu i wersji.

Wydanie zachowuje treść pól, źródłową próbę, nazwę i dane wystawcy, wersję szablonu oraz status. Numer ma roczny licznik i format `KV-RRRR-NNNNNN`. Osobne losowe UUID zasila kod QR. Publiczny rejestr na `/weryfikacja` przyjmuje cały link lub token. Pokazuje kurs, numer, datę, nazwę wystawcy i status. Nazwisko można sprawdzić, jeśli jest znane, pięć razy na dokument w dziesięciominutowym oknie. Rejestr nie zwraca danych konta ani PDF.

PDF powstaje w Node.js na żądanie podglądu albo pobrania. Po odczycie właścicielskiego rekordu generator zapisuje obiekt pod niezmiennym kluczem `<uuid konta>/<uuid dokumentu>.pdf` w prywatnym bucketcie `kursavio-private-certificates`. Maksymalnie cztery generacje mogą działać naraz na proces, a powtórzenie używa istniejącego zapisu. RLS dopuszcza odczyt tylko dla właściciela ważnego dokumentu. Zduplikowany zapis nie nadpisuje pliku. Podgląd pokazuje błąd i możliwość ponowienia, jeśli przejściowo nie udało się utworzyć pliku.

## Konfiguracja produkcyjna

1. Wdróż migracje i zachowaj prywatną konfigurację bucketu. Ustaw serwerowy `KURSAVIO_CERTIFICATE_STORAGE_KEY` wyłącznie w runtime. W produkcji preferuj odrębną instancję lub mechanizm zarządzania sekretami. Klucz serwisowy Supabase ma szerokie uprawnienia.
2. Wprowadź prawdziwą nazwę i dane wystawcy do `app_private.certificate_issuers`. Zatwierdź rekord przez `approved_at`, ustaw domenę TLS w `verification_origin`, a wpis produkcyjny oznacz przez `test_only=false`. Aktywny może być jeden wystawca. Przykładowy wpis jest częścią oddzielnego lokalnego fixture.
3. Zatwierdź wersję kursu, warunki egzaminu, wyjątkowe dostosowania czasu oraz program `certificate_programs`. Wskaż `course-v1` i treść kompetencji. Szacowany zakres nauki jest oddzielony od czasu pracy uczestnika. Szablon ścieżki jest gotowy do drukowania próbki, wydawanie ścieżek wymaga odrębnych reguł.
4. Przeprowadź lokalną próbę wydania i weryfikacji. Na reverse proxy i w Supabase ustaw limity publicznego ruchu, w tym wywołań RPC. Unikaj logowania treści odpowiedzi, nazwisk i pełnych adresów z tokenem. Ustal zasady retencji, kopii zapasowych i usuwania danych.

## Korekty i audyt

Uczestnik wysyła zgłoszenie ze szczegółów dokumentu. Administrator w `/administracja/certyfikaty` może zaakceptować albo odrzucić korektę, podając uzasadnienie. Zatwierdzenie unieważnia stary egzemplarz, zachowuje jego treść i wydaje nowy dokument z osobnym numerem i QR. Administrator może unieważnić ważny dokument niezależnie od korekty. Istotne operacje trafiają do istniejącego `admin_audit`. Wygaśnięcie dostępu szkoleniowego po wystawieniu nie zmienia statusu dokumentu. Udostępnianie linku i dodanie dokumentu do LinkedIn inicjuje sam uczestnik.

## Etap 9

Syntetyczne ścieżki korzystają z istniejącego numerowania, szablonu PDF, mechanizmu korekt i weryfikacji QR. Wydanie dokumentu sprawdza wymagania migawki i wystawcę testowego. [Certyfikaty ścieżek](PATH_CERTIFICATES.md)
