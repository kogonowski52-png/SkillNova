# Prywatność wewnętrznej analityki

Lokalny pomiar wymaga trybu `KURSAVIO_ANALYTICS_MODE=local` i kompletnego, izolowanego laboratorium handlu, a także aktualnej zgody na tym urządzeniu. Żądania mają limit 256 bajtów, limit częstotliwości i zamknięty zestaw zdarzeń. API akceptuje same-origin i sprawdza widoczną trasę. Nie zapisuje zapytań, referrerów, kont, IP, fingerprintów, formularzy i prywatnych adresów. Dane analityczne są w prywatnym schemacie z RLS. RPC zapisu sprawdza podpis maszyny i identyfikator żądania.

Retencja wymaga zatwierdzenia. Proponowane czyszczenie starych zdarzeń wykonuj harmonogramem bazy wyłącznie w laboratorium, np. po 90 dniach według `recorded_at`. Harmonogram nie jest aktywny. Preferencje urządzenia nie są synchronizowane z kontem, aby nie przenosić decyzji pomiędzy urządzeniami.
