-- Existing proposals are versioned without altering catalogue identities, prices
-- or membership. An installation can also run the private draft import after
-- its first catalogue seed, with the same idempotent result.
create function app_private.offer_backfill_drafts() returns void
language sql set search_path='' as $$
  with inserted as (
    insert into app_private.offer_versions(product_id,edition,title,description,audience,goals,requirements,
      access_terms,completion_terms,price_id,note,status,approved_at)
    select p.id,1,o.title,coalesce(nullif(o.description,''),'Program edukacyjny Kursavio w przygotowaniu.'),
      'Osoby rozwijające kompetencje w zakresie programu.',o.skills,'Wymagania poszczególnych kursów w katalogu.',
      'Warunki dostępu wymagają zatwierdzenia przed rozpoczęciem sprzedaży.',
      'Ukończenie wymaganych lekcji i zaliczenie wymagań właściwych dla kursu.',
      price.id,'Wersja początkowa z dotychczasowego katalogu.',
      case when p.id='test-commerce-pakiet' and p.enabled and price.id is not null and app_private.commerce_enabled()
        and exists(select 1 from public.offer_courses m where (m.kind,m.offer_slug)=(o.kind,o.slug))
        and not exists(select 1 from public.offer_courses m join public.courses c on c.id=m.course_id
          where (m.kind,m.offer_slug)=(o.kind,o.slug) and not app_private.commerce_fixture(c.id,c.slug))
        then 'approved' else 'draft' end,
      case when p.id='test-commerce-pakiet' and app_private.commerce_enabled() then now() end
    from public.products p join public.offers o on (o.kind,o.slug)=(p.offer_kind,p.offer_slug)
    left join lateral (select id from public.prices x where x.product_id=p.id and x.ends_at is null order by id desc limit 1) price on true
    where not exists(select 1 from app_private.offer_versions x where x.product_id=p.id) and cardinality(o.skills)>0
    on conflict do nothing returning id,product_id
  )
  insert into app_private.offer_version_courses(edition_id,course_id,position)
    select i.id,m.course_id,1+row_number() over(partition by i.id order by m.position)-1 from inserted i
    join public.products p on p.id=i.product_id
    join public.offer_courses m on (m.kind,m.offer_slug)=(p.offer_kind,p.offer_slug);
  insert into app_private.offer_versions(product_id,edition,title,description,audience,goals,requirements,
    access_terms,completion_terms,price_id,note)
  select p.id,1,'Kursavio Premium '||p.premium_days,
    'Projekt biblioteki Kursavio Premium do uzupełnienia po niezależnej recenzji kursów.',
    'Osoby szukające czasowego dostępu do różnych tematów.',array['Samodzielna nauka z wybranych programów'],
    'Potwierdzone konto Kursavio.','Jednorazowy okres '||p.premium_days||' dni. Dzień oznacza 24 godziny.',
    'Warunki ukończenia i certyfikacji wynikają z programu konkretnego kursu.',
    (select x.id from public.prices x where x.product_id=p.id and x.ends_at is null order by x.id desc limit 1),
    'Początkowy szkic biblioteki oczekującej na odbiór.'
  from public.products p where p.premium_days is not null and p.id !~ '^test-commerce-' and not exists(
    select 1 from app_private.offer_versions v where v.product_id=p.id)
  on conflict do nothing
$$;
revoke all on function app_private.offer_backfill_drafts() from public,anon,authenticated;
select app_private.offer_backfill_drafts();

create function app_private.offer_seed_proposals() returns void
language plpgsql set search_path='' as $$
declare proposal record; version_id uuid;
begin
  for proposal in select * from (values
    ('excel-od-podstaw-do-zaawansowanego','Excel od podstaw do zaawansowanego','excel',10,9900,
      array['SN-016','SN-017','SN-018'],'Osoby samodzielnie pracujące z arkuszami.',array['Formuły i walidacja','Zestawienia analityczne']),
    ('power-query-i-power-bi','Power Query i Power BI','excel',1,9900,
      array['SN-022','SN-030'],'Osoby przygotowujące powtarzalne raporty.',array['Przekształcenia danych','Raport z modelem danych']),
    ('office-dla-pracownika','Microsoft Office dla pracownika','biuro',5,9900,
      array['SN-016','SN-024','SN-026','SN-028','SN-029'],'Osoby organizujące pracę w pakiecie Microsoft 365.',
      array['Arkusze, dokumenty i prezentacje','Współpraca zespołowa']),
    ('ai-dla-firmy','AI dla przedsiębiorcy','ai',12,9900,
      array['SN-001','SN-006','SN-015','SN-011'],'Osoby prowadzące własną działalność.',
      array['Ocena opłacalności','Bezpieczne planowanie automatyzacji']),
    ('ai-w-kampanii','AI w marketingu','ai',3,9900,
      array['SN-003','SN-005','SN-009','SN-010'],'Osoby przygotowujące kampanie i materiały reklamowe.',
      array['Brief i warianty kreacji','Ocena treści i dobór narzędzi']),
    ('studio-identyfikacji','Logo i identyfikacja wizualna','grafika',14,7900,
      array['SN-035','SN-037'],'Projektanci na początku pracy z marką.',
      array['Znak i system wizualny','Spójne materiały marki']),
    ('grafika-i-fotografia-produktowa','Fotografia i grafika produktowa','grafika',2,9900,
      array['SN-038','SN-031','SN-036'],'Twórcy materiałów dla e-commerce.',
      array['Zdjęcia produktowe','Obróbka i kreacje reklamowe']),
    ('produkcja-krotkiego-wideo','CapCut i produkcja wideo','grafika',6,7900,
      array['SN-039','SN-010'],'Osoby tworzące krótkie wideo do internetu.',
      array['Montaż i eksport','Planowanie ujęć i pracy z AI'])
  ) p(slug,title,category,art,amount,members,audience,goals) loop
    if not exists(select 1 from public.categories c where c.id=proposal.category)
      or exists(select 1 from unnest(proposal.members) m(id) where not exists(select 1 from public.courses c where c.id=m.id))
      then continue; end if;
    insert into public.offers(kind,slug,title,category_id,art,hours,level,skills,position,visible)
      values('pakiety',proposal.slug,proposal.title,proposal.category,proposal.art,1,'Różne poziomy',proposal.goals,9999,false)
      on conflict do nothing;
    insert into public.products(id,offer_kind,offer_slug) values('draft-offer:'||proposal.slug,'pakiety',proposal.slug)
      on conflict do nothing;
    insert into app_private.offer_versions(product_id,edition,title,description,audience,goals,requirements,access_terms,
      completion_terms,proposed_amount,note)
      values('draft-offer:'||proposal.slug,1,proposal.title,'Prywatna propozycja oferty do recenzji.',proposal.audience,
        proposal.goals,'Wymagania poszczególnych kursów i uzgodnienie programu.',
        'Ostateczne warunki dostępu wymagają akceptacji właściciela.','Ukończenie ujętych w programie kursów.',
        proposal.amount,'Propozycja robocza do zatwierdzenia przez właściciela.')
      on conflict do nothing returning id into version_id;
    if found then
      insert into app_private.offer_version_courses(edition_id,course_id,position)
        select version_id,id,position from unnest(proposal.members) with ordinality as m(id,position);
    end if;
  end loop;
end
$$;
revoke all on function app_private.offer_seed_proposals() from public,anon,authenticated;
select app_private.offer_seed_proposals();
