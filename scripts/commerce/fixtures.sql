-- psql -v isolated_test=1 -v machine_key=... -v fixture_reviewer=... -f scripts/commerce/fixtures.sql
-- Run through an operator connection on the local test database after uploading the two synthetic CSV files.
\if :{?isolated_test}
\else
\echo 'Wymagane jawne oznaczenie izolowanej bazy testowej.'
\quit 3
\endif
begin;
select set_config('kursavio.fixture.enabled', :'isolated_test', true) as fixture_enabled \gset
select set_config('kursavio.fixture.reviewer', :'fixture_reviewer', true) as fixture_reviewer_id \gset
select set_config('kursavio.fixture.machine_key', :'machine_key', true) as fixture_machine_key \gset

do $$
declare
  reviewer uuid:=current_setting('kursavio.fixture.reviewer')::uuid;
  fixture record;
  bank uuid;
  question uuid;
  assessment uuid;
  review jsonb:='{"design":true,"illustrations":true,"practice":true,"solutions":true,"technical":true,"substantive":true,"rights":true}';
  material_key text;
begin
  if current_setting('kursavio.fixture.enabled')<>'1' or current_setting('kursavio.fixture.machine_key') !~ '^[a-f0-9]{64}$' or not exists(
    select 1 from auth.users u where u.id=reviewer and u.email_confirmed_at is not null and u.email ~ '@(example|kursavio)\.test$'
  ) then raise exception 'Odmowa instalacji syntetycznych produktów'; end if;
  insert into app_private.commerce_test_config(machine_key) values(current_setting('kursavio.fixture.machine_key'))
    on conflict(singleton) do update set machine_key=excluded.machine_key;
  for fixture in select * from (values
    ('SN-89001','test-sprzedazy-arkusz','test-commerce-arkusz','Porządek w arkuszu · kurs testowy','excel','Arkusze i formuły','excel-od-podstaw',2999,true,null::integer,'published'::public.course_status,'Dane, które można sprawdzić'),
    ('SN-89002','test-sprzedazy-wykres','test-commerce-wykres','Czytelny wykres · kurs testowy','excel','Arkusze i formuły','wykresy-i-wizualizacja-danych',3999,true,90,'published'::public.course_status,'Czytelna skala wykresu'),
    ('SN-89003','test-sprzedazy-wylaczony','test-commerce-wylaczony','Produkt wyłączony · scenariusz testowy','excel','Arkusze i formuły','excel-od-podstaw',2599,false,90,'published'::public.course_status,'Próba produktu wyłączonego'),
    ('SN-89004','test-sprzedazy-szkic','test-commerce-szkic','Szkic niedostępny · scenariusz testowy','excel','Arkusze i formuły','excel-od-podstaw',2499,true,90,'draft'::public.course_status,'Próba szkicu')
   ) f(id,slug,product,title,category,subject,cover,price,enabled,days,status,lesson) loop
    if exists(select 1 from public.courses where id=fixture.id) then continue; end if;
    insert into public.courses(id,slug,category_id,subject,status,access,current_version,position)
      values(fixture.id,fixture.slug,fixture.category,fixture.subject,'draft','paid','1.0.0',89000+right(fixture.id,2)::integer);
    insert into public.course_versions(course_id,version,title,level,catalog_fields,lms_enabled)
    values(fixture.id,'1.0.0',fixture.title,'podstawowy',jsonb_build_object(
      'summary','Zobacz, jak działa dostęp do programu i materiałów po testowym zamówieniu.',
      'description','Syntetyczny kurs do lokalnej weryfikacji zakupów i nauki. Program zawiera jedną lekcję, przykładowe dane oraz sprawdzian.',
      'goals',jsonb_build_array('Rozpoznasz rodzaj danych i sprawdzisz wynik na małej tabeli'),
      'audience',jsonb_build_array('Osoby testujące zakup kursu'), 'prerequisites',jsonb_build_array('Przeglądarka i konto testowe'),
      'moduleCount',1,'lessonCount',1,'minutes',15,'formats',jsonb_build_array('tekst','pliki','quiz'),
      'cover',jsonb_build_object('art',1,'variant',0,'asset',fixture.cover),'tags',jsonb_build_array('test sprzedaży','dane'),
      'seo',jsonb_build_object('title',fixture.title,'description','Kurs syntetyczny do sprawdzenia lokalnego checkoutu.'),
      'certificate',false,'expertReview',false),'t');
    insert into public.modules(course_id,version,position,outline_title) values(fixture.id,'1.0.0',1,'Sprawdź dane w praktyce');
    insert into public.lessons(course_id,version,module_position,position,outline_title,lms_slug,lms_published,minutes)
      values(fixture.id,'1.0.0',1,1,fixture.lesson,'cwiczenie',true,15);
    insert into public.lesson_bodies(course_id,version,module_position,position,markdown,lms_content)
      values(fixture.id,'1.0.0',1,1,'',jsonb_build_object('version',1,'goals',jsonb_build_array('Sprawdzisz zgodność wykresu z trzema wierszami danych.'),
        'blocks',jsonb_build_array(jsonb_build_object('type','paragraph','text','Otwórz syntetyczny plik. Porównaj liczbę zgłoszeń w trzech tygodniach. Następnie zapisz różnicę między najwyższą i najniższą liczbą.'),
        jsonb_build_object('type','heading','text','Sprawdzenie wyniku','level',2),
        jsonb_build_object('type','paragraph','text','Wartości to 8, 12 i 10. Różnica wynosi 4. Opisz, które tygodnie odpowiadają skrajnym wartościom.'))));
    insert into public.products(id,course_id,enabled) values(fixture.product,fixture.id,fixture.enabled);
    insert into public.prices(product_id,amount_grosze) values(fixture.product,fixture.price);
    insert into app_private.commerce_test_products(product_id,access_days) values(fixture.product,fixture.days);
    material_key:='commerce-fixture/'||fixture.id||'/cwiczenie.csv';
    if not exists(select 1 from storage.objects where bucket_id='kursavio-private-materials' and name=material_key) then raise exception 'Brak pliku testowego'; end if;
    insert into public.materials(id,course_id,version,module_position,lesson_position,kind,object_key,published,display_name,description,file_version,content_type,byte_size)
      select ('6b9f4ad8-f232-42fc-8ad5-3104712cd70'||right(fixture.id,1))::uuid,
        fixture.id,'1.0.0',1,1,'attachment',material_key,true,'Dane ćwiczeniowe CSV','Syntetyczne wiersze z ćwiczenia.','1.0.0','text/csv',(metadata->>'size')::bigint
      from storage.objects where bucket_id='kursavio-private-materials' and name=material_key;
    insert into app_private.question_banks(course_id,course_version,title) values(fixture.id,'1.0.0','Kontrola wyniku') returning id into bank;
    insert into app_private.question_items(bank_id,code,module_position,topic,objective) values(bank,'roznica',1,'Porównanie liczb','Sprawdzenie różnicy') returning id into question;
    insert into app_private.question_editions(question_id,edition,kind,difficulty,points,prompt,choices,correct,explanation,quality,published)
      values(question,1,'single',1,1,'Ile wynosi różnica między 12 i 8?',
        '[{"id":"a","text":"4"},{"id":"b","text":"20"}]','"a"','Odejmij 8 od 12.','reviewed',true);
    insert into app_private.assessments(course_id,course_version,bank_id,slug,edition,current,kind,title,summary,module_position,question_count)
      values(fixture.id,'1.0.0',bank,'kontrola',1,true,'module','Sprawdź wynik','Jedno pytanie o różnicę wartości.',1,1) returning id into assessment;
    insert into app_private.assessment_question_pool values(assessment,question,1);
    insert into app_private.assessments(course_id,course_version,bank_id,slug,edition,current,kind,title,summary,question_count)
      values(fixture.id,'1.0.0',bank,'podsumowanie',1,true,'final','Podsumowanie ćwiczenia','Sprawdź obliczenie na danych testowych.',1) returning id into assessment;
    insert into app_private.assessment_question_pool values(assessment,question,1);
    insert into app_private.course_editorial(course_id,version,workflow,reviewer,reviewed_at,review)
      values(fixture.id,'1.0.0','approved',reviewer,now(),review);
    if fixture.status='published' then
      if not app_private.admin_course_gate(fixture.id,'1.0.0','paid') then raise exception 'Bramka syntetycznego kursu %: %',fixture.id,app_private.admin_course_checks(fixture.id,'1.0.0'); end if;
      update public.courses set status='published',published_at=current_date where id=fixture.id;
    end if;
  end loop;
end
$$;

insert into public.offers(kind,slug,title,category_id,art,hours,level,skills,position,description)
values('pakiety','test-sprzedazy-pakiet','Dane i wykresy · pakiet testowy','excel',1,1,'Podstawowy',array['Analiza danych','Wykres'],89000,'Dwa syntetyczne kursy do sprawdzenia jednorazowego zamówienia.') on conflict do nothing;
insert into public.offer_courses(kind,offer_slug,course_id,position) values
  ('pakiety','test-sprzedazy-pakiet','SN-89001',0),('pakiety','test-sprzedazy-pakiet','SN-89002',1) on conflict do nothing;
insert into public.products(id,offer_kind,offer_slug,enabled) values('test-commerce-pakiet','pakiety','test-sprzedazy-pakiet',true) on conflict do nothing;
insert into public.prices(product_id,amount_grosze)
  select 'test-commerce-pakiet',5499 where not exists(select 1 from public.prices where product_id='test-commerce-pakiet');
insert into app_private.commerce_test_products values('test-commerce-pakiet',365) on conflict do nothing;

insert into app_private.commerce_documents(kind,version,title,body,environment,active) values
  ('terms','8A-test-1','Warunki zakupu testowego','Zamówienie służy wyłącznie sprawdzeniu Kursavio. Kwoty istnieją w symulatorze i nie powodują obciążenia ani zawarcia umowy sprzedaży.','test',true),
  ('delivery','8A-test-1','Dostarczenie treści cyfrowej','Po potwierdzeniu symulowanej płatności dostęp pojawia się w sekcji Moje kursy. Program i materiały stanowią dane przykładowe.','test',true),
  ('commencement','8A-test-1','Rozpoczęcie udostępniania','To oświadczenie pozwala sprawdzić rozpoczęcie testowego świadczenia po otrzymaniu potwierdzenia symulatora.','test',true),
  ('withdrawal','8A-test-1','Odstąpienie i pomoc','W symulacji nie dochodzi do sprzedaży. To pole służy sprawdzeniu prezentacji informacji o odstąpieniu. Pomoc znajdziesz w panelu kursanta.','test',true),
  ('marketing','8A-test-1','Opcjonalna zgoda testowa','Zapis zgody służy wyłącznie weryfikacji formularza. Z symulatora nie są wysyłane wiadomości marketingowe.','test',true)
on conflict do nothing;
-- Keep the existing package exercise repeatable on a fresh Stage 9 installation.
select app_private.offer_backfill_drafts();

commit;
