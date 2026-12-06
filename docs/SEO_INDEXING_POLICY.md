# Polityka indeksowania Kursavio

Podgląd używa `SITE_INDEXABLE=false`, dodaje `X-Robots-Tag: noindex` i udostępnia pustą sitemapę. Robots pozwala wyszukiwarce odczytać dyrektywę noindex. Autoryzacja i RLS chronią dane niezależnie od robots.

| Strona | Przy zatwierdzonym `SITE_INDEXABLE=true` | Mapa |
| --- | --- | --- |
| Strona główna, Akademia, katalog podstawowy | Index z wyjątkiem jawnego noindex z CMS lub awarii katalogu | Tak według tej samej reguły |
| Niepusta kategoria katalogu, opublikowany artykuł, niepusta kategoria bloga i widoczny dokument CMS | Index z uwzględnieniem CMS | Tak |
| Zatwierdzony, opublikowany kurs | Index z uwzględnieniem CMS | Tak, bez kursów testowych |
| Zapowiedź | Noindex i własny canonical | Nie |
| Szkic i wycofany kurs | Po usunięciu z publicznej projekcji 404 albo zatwierdzone przekierowanie | Nie |
| Publiczna lekcja próbna | Zachowana dotychczasowa dyrektywa noindex. Strona programu może być indeksowana | Nie |
| Katalog i blog, zwykła paginacja | Własny canonical bez UTM. Numer przekraczający zakres nie jest indeksowany | Pierwsza strona |
| Filtry, sortowanie, wyszukiwanie | Noindex, bez kanonicznego celu prowadzącego do innych wyników | Nie |
| Pakiety, ścieżki, Premium, kampanie | Noindex do odrębnej decyzji publikacyjnej | Nie |
| Administracja, Studio, panel, prywatne lekcje, checkout, dokumenty, podglądy, linki tokenowe i weryfikator certyfikatów | Noindex i wymagania autoryzacji odpowiednie do trasy | Nie |

Sitemap grupuje kandydatów według typu treści i pobiera opublikowane flagi CMS partiami do 250 ścieżek. Brak danych z RPC pomija dotkniętą partię. Data modyfikacji pochodzi z wydania CMS, daty istotnej aktualizacji lub daty publikacji kursu. Dla statycznych stron bez takiej daty pole jest pomijane. Przed przekroczeniem limitów protokołu należy wystawić osobny indeks i pliki z tych samych grup.
