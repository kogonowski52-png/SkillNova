# Pomiar konwersji

Prywatny widok `app_private.analytics_test_conversions` bierze zakupy z potwierdzonych zamówień testowych i zwroty z zakończonych zapisów finansowych. Stabilne klucze zakupu i zwrotu mają inne przestrzenie nazw. Zakup używa kwoty zamówienia po rabacie, waluty PLN i zapisanych pozycji z ilością. Nadpłata ani powtórzenie powiadomienia nie powielają wierszy. Pełne i częściowe zwroty mają odrębne identyfikatory i rzeczywistą wartość. Linia zwrotu raportuje wartość całkowitą, bez przypisywania do pozycji, a korekty rozliczeniowe nadal pozostają w module finansowym.

Obserwacje po zgodzie i sprzedaż testowa mają odmienne zbiory danych. Dashboard nie dzieli liczby wszystkich zakupów przez odsłony po zgodzie. Rozliczenia kosztów i kampanii pozostają w dotychczasowych raportach.
