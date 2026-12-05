-- These entries are private versions. The catalogue announcements remain their public source.
insert into app_private.marketing_creatives(kind,slug,scope,title,blocks,revision)
select 'landing',slug,'landing',title,jsonb_build_array(
  jsonb_build_object('type','heading','text',title),
  jsonb_build_object('type','text','text',description),
  jsonb_build_object('type','image','src','/images/courses/'||image||'.webp','alt','Oryginalna okładka Kursavio'),
  jsonb_build_object('type','button','text','Poznaj program','href',destination)),1
from (values
 ('excel-od-podstaw','Uporządkuj swoje arkusze w Excelu','Przygotuj czytelną tabelę, sprawdź wpisane dane i wykonaj pierwsze obliczenia.','excel-od-podstaw','/kursy/excel-od-podstaw'),
 ('chatgpt-od-podstaw','Napisz pierwsze dobre polecenie do ChatGPT','Określ kontekst zadania, oczekiwany format i sposób sprawdzenia odpowiedzi.','chatgpt-od-podstaw','/kursy/chatgpt-od-podstaw'),
 ('canva-od-podstaw','Zaprojektuj czytelną grafikę w Canvie','Ustal hierarchię treści, ułóż zdjęcia i tekst, a następnie sprawdź czytelność projektu.','canva-od-podstaw','/kursy/canva-od-podstaw'),
 ('sciezka-excel','Od arkusza do analizy danych','Przejdź od porządkowania danych do formuł, tabel przestawnych i analizy.','tabele-przestawne','/sciezki/specjalista-microsoft-excel'),
 ('akademia-ai','Zbuduj swój warsztat pracy z AI','Rozwijaj umiejętności tworzenia poleceń i oceny odpowiedzi, zanim przejdziesz do automatyzacji.','automatyzacja-pracy-z-ai','/sciezki/specjalista-ai'),
 ('kursavio-premium','Zaplanuj własny okres nauki','Poznaj warianty jednorazowego dostępu i zasady przygotowywanej biblioteki.','wykresy-i-wizualizacja-danych','/premium')
)x(slug,title,description,image,destination)
on conflict do nothing;
