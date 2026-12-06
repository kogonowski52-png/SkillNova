# SEO Kursavio

Canonical i obrazy społecznościowe są rozwiązywane względem `https://kursavio.pl`. Publiczne metadane są przesyłane z HTML. Katalog czyta publikowaną projekcję PostgreSQL, a blog i przekierowania korzystają z istniejącego CMS. Sprawdź [politykę indeksowania](SEO_INDEXING_POLICY.md), [audyt](SEO_AUDIT.md) i [szkice metadanych](SEO_KEYWORD_MAP.md).

W Centrum SEO redaktor ma dostęp do audytu katalogu, edytora metadanych, historii wersji, mapy, pliku robots i przekierowań. Zmiany publikacyjne zachowują uprawnienia oraz obowiązek MFA. Do sprawdzenia odpowiedzi i odsyłaczy na izolowanym serwerze użyj `PLAYWRIGHT_CHROMIUM=/usr/bin/chromium npm run seo:audit -- http://127.0.0.1:3101`.
