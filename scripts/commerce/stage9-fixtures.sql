-- This fixture extends the existing local commerce fixture. Start with the same
-- isolated PostgreSQL, Storage objects and confirmed example.test account.
begin;
do $$
begin
  if not app_private.commerce_enabled() or not exists(select 1 from public.courses
      where id='SN-89001' and slug='test-sprzedazy-arkusz' and status='published') then
    raise exception 'Wymagana izolowana baza z syntetycznym LMS';
  end if;
end
$$;
select app_private.offer_backfill_drafts();
-- Repair the answer encoding in installations that seeded this test before Stage 9.
update app_private.question_editions e set correct='"a"'
from app_private.question_items q join app_private.question_banks b on q.bank_id=b.id
where e.question_id=q.id and q.code='roznica' and e.kind='single' and e.correct='["a"]'
  and b.course_id in ('SN-89001','SN-89002') and b.title='Kontrola wyniku';
insert into public.offers(kind,slug,title,category_id,art,hours,level,skills,position,description)
values('sciezki','test-sprzedazy-analiza','Analiza danych · ścieżka testowa','excel',10,1,'Od podstaw',
  array['Sprawdzanie danych','Interpretacja wykresów'],89000,'Dwa kursy i zadania praktyczne do sprawdzenia postępu i certyfikatu ścieżki.')
on conflict do nothing;
insert into public.offer_courses(kind,offer_slug,course_id,position) values
  ('sciezki','test-sprzedazy-analiza','SN-89001',0),('sciezki','test-sprzedazy-analiza','SN-89002',1) on conflict do nothing;
insert into public.products(id,offer_kind,offer_slug,enabled)
  values('test-commerce-sciezka','sciezki','test-sprzedazy-analiza',true) on conflict do nothing;
insert into public.products(id,premium_days,enabled)
  values('test-commerce-premium-30',30,true),('test-commerce-premium-365',365,true) on conflict do nothing;
insert into public.prices(product_id,amount_grosze)
  select p.id,p.amount from (values('test-commerce-sciezka',11900),('test-commerce-premium-30',3999),
    ('test-commerce-premium-365',24900)) p(id,amount)
  where not exists(select 1 from public.prices x where x.product_id=p.id);
insert into app_private.commerce_test_products(product_id,access_days)
  values('test-commerce-sciezka',null),('test-commerce-premium-30',30),('test-commerce-premium-365',365) on conflict do nothing;
with added as (
  insert into app_private.offer_versions(product_id,edition,title,description,audience,goals,requirements,access_terms,
    completion_terms,price_id,certificate_program,status,approved_at,note)
  select p.id,1,coalesce(o.title,'Kursavio Premium '||p.premium_days),
    coalesce(o.description,'Czasowy dostęp do zatwierdzonej wersji syntetycznej biblioteki Kursavio.'),
    'Uczestnicy weryfikacji Kursavio.',array['Sprawdzanie danych w arkuszu','Interpretacja wykresów'],
    'Potwierdzone konto testowe i przeglądarka.',case when p.premium_days is null then 'Testowy dostęp bez ustalonego końca.'
      else 'Jednorazowy czasowy dostęp. Jeden dzień oznacza 24 godziny.' end,
    'Ukończ wymagane lekcje, quizy i wskazany egzamin końcowy.',
    x.id,p.premium_days is null,'approved',now(),'Lokalny zestaw syntetyczny do odbioru Etapu 9.'
  from public.products p left join public.offers o on (o.kind,o.slug)=(p.offer_kind,p.offer_slug)
  join public.prices x on x.product_id=p.id and x.ends_at is null
  where p.id in ('test-commerce-sciezka','test-commerce-premium-30','test-commerce-premium-365')
    and not exists(select 1 from app_private.offer_versions v where v.product_id=p.id)
  returning id,product_id
)
insert into app_private.offer_version_courses(edition_id,course_id,position,assessment_id)
select a.id,c.id,c.position,case when a.product_id='test-commerce-sciezka' and c.position=2 then (
  select exam.id from app_private.assessments exam where exam.course_id=c.id and exam.kind='final' and exam.current limit 1) end
from added a cross join (values('SN-89001',1),('SN-89002',2)) c(id,position)
where a.product_id='test-commerce-sciezka' or c.position=2;
notify pgrst,'reload schema';
commit;
