# Dokumenty sprzedażowe i PDF

W centrum finansowym operator wystawia potwierdzenie zamówienia, zawarcia umowy, płatności, testowy wzór rachunku lub faktury oraz dokument korygujący. Potwierdzenie zwrotu powstaje po rozliczeniu testowym. Wzory rachunków i faktur wymagają testowego profilu sprzedawcy. Typ B2C lub B2B jest zapisany w migawce. Korekta wskazuje numer oryginału i przyczynę. Korekty wartości należnej rejestruje się odrębnym, powiązanym wpisem ewidencji.

Niezależna sekwencja PostgreSQL nadaje unikalne numery. Dokument zapisuje sprzedawcę, danymi syntetycznymi oznaczone konto, pozycje, kwotę, datę, wersję i, w przypadku potwierdzenia zawarcia umowy, wersje zaakceptowanych warunków oraz ich treści. Dokument jest renderowany przy pierwszym pobraniu z migawki, zapisany prywatnie według UUID i wersji, a kolejne pobrania zwracają przechowywaną wersję. Pełny napis „DOKUMENT TESTOWY – NIE STANOWI DOWODU KSIĘGOWEGO” znajduje się na każdej stronie.

Klucz `KURSAVIO_SALES_DOCUMENT_STORAGE_KEY` przekazuje się wyłącznie serwerowi izolowanego środowiska. Kontrola uprawnień poprzedza zapis i odczyt pliku. Zwykłe potwierdzenia nie są fakturami, rachunkami fiskalnymi ani eksportem do KSeF. [Odbiór rozliczeniowy](ACCOUNTING_REVIEW_CHECKLIST.md)
