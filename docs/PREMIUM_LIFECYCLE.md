# Cykl życia Premium

Opłacone syntetyczne zdarzenie przechodzi pierwotny zapis płatności i realizację zamówienia. Jeden okres jest przypisany do jednej pozycji. Czas realizacji i ostatni koniec niecofniętego okresu wyznaczają początek. Baza rezerwuje datę pod blokadą transakcyjną użytkownika, po zablokowaniu zamówienia. Dzień to dokładnie 24 godziny. Interfejs prezentuje daty w polskim czasie.

Koszyk i checkout pokazują przewidywany początek. Kolejne płatności mogą zmienić przewidywany termin przed realizacją. Po realizacji następny okres ma ustalone daty i niezależną migawkę biblioteki. Przy zwrocie poprzednika panel może pokazać przerwę między okresami. Daty opłaconego następcy pozostają ustalone.

Outbox rejestruje aktywację lub przedłużenie, a także zawiadomienia na 7 dni i 1 dzień przed końcem oraz wygaśnięcie. Worker stosuje dotychczasową dzierżawę, ponowienie i sprawdzenie wiadomości według znacznika w Mailpit. Przy późnym wznowieniu pomija powiadomienia o zbliżającym się końcu już wygasłego okresu. Wysyłka jest ograniczona do syntetycznych domen.
