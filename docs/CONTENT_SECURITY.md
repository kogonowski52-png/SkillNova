# Ochrona materiałów Studia

Auth i PostgreSQL rozstrzygają uprawnienia. Kursanci i obsługa nie widzą Studia. Procedury autora sprawdzają role i stan wydania. Operacje zatwierdzające import wymagają odpowiedniej roli i AAL2. Prywatne pliki i klucze pytań nie trafiają do publicznych odczytów, logów ani assetów aplikacji.

Parser przyjmuje wyłącznie określone ścieżki ZIP. Waliduje długości, typy kompresji, manifest i sumy. Wpisy ze ścieżką wyjścia, zakłóconym katalogiem, dowiązaniami i nadmiarową dekompresją są odrzucane. Makra oraz niedozwolona zawartość w plikach Office przechodzą przez istniejący walidator mediów. Przykładowe dane są syntetyczne. Ilustracje do PDF pochodzą z dopuszczonych obiektów prywatnych i zasobów Kursavio, a Chromium renderuje bez skryptów i dostępu do sieci.

Dostęp workerów jest ograniczony do zarejestrowanych kont i operacji kolejki oraz kluczy plików w aktywnym zadaniu. Pliki zadań przechowywane są pod losowymi kluczami i wymagają atestacji. W produkcji zaplanuj odizolowany kontener, rotację poświadczeń, metryki, inspekcję Storage i dodatkowe skanowanie plików. Zachowuj tylko okres retencji właściwy dla dokumentów roboczych.
