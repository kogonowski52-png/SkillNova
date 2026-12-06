# Wydajność strony głównej

Lighthouse 13.7.0 i Chromium 156, trzy zimne uruchomienia każdego profilu na lokalnym buildzie standalone w trybie demo, ta sama maszyna. Użyto domyślnego profilu mobilnego oraz `--preset=desktop`. Poniższe wartości są medianami laboratoryjnymi, także przy współdzielonym obciążeniu chmury. [Surowe pomiary](reports/stage-11/README.md)

| Wskaźnik | Mobile przed | Mobile po | Desktop przed | Desktop po |
| --- | ---: | ---: | ---: | ---: |
| LCP | 2,63 s | 1,74 s | 0,40 s | 0,38 s |
| CLS | 0 | 0 | 0 | 0 |
| TBT | 101 ms | 174 ms | 0 ms | 40 ms |
| Transfer JS | 208 kB | 210 kB | 208 kB | 210 kB |
| Transfer ogółem | 433 kB | 435 kB | 500 kB | 505 kB |
| Lighthouse wydajność | 96 | 97 | 100 | 100 |
| Lighthouse dostępność | 96 | 96 | 96 | 96 |

Usunięto globalne wczesne ładowanie czterech wariantów fontów. Czcionki nadal są lokalne. Niezbędny obraz hero zachowuje priorytet, a okładki i obrazy poniżej początku widoku korzystają z odroczonego ładowania. Audyt potwierdził 115 zasobów graficznych w publicznych odpowiedziach po zmianie. Desktop i mobile odnotowały niższy LCP oraz wyższy TBT. Test nie mierzył INP ani percentyla danych terenowych.

W osobnej, pustej bazie wykonano próbę ze 100 000 zdarzeń i 10 000 zamówień. Pomiar planu wykonania zwrócił 16,208 ms dla 12 popularnych stron, 5,274 ms dla agregacji sprzedaży i 32,175 ms dla próbnego usunięcia starych zdarzeń. Dane wycofano. Nie mierzono syntetycznego katalogu 1000 kursów i biblioteki 500 artykułów. Dane nie prognozują wydajności produkcyjnego VPS.

Rozgrzany proces Node miał około 140 MiB RSS po żądaniach strony głównej, katalogu i bloga. To obserwacja pojedynczego procesu bez roboczej kolejki, a nie limit pamięci ani wielkość pod obciążeniem. Obraz waży około 280 MB. VFS w pełnym laboratorium zużywał znacznie więcej miejsca przez sposób przechowywania warstw.
