-- Run only with the local LMS and assessment fixtures. All changes are rolled back.
begin;
set local statement_timeout='15s';
do $$
begin
  if current_setting('kursavio.fixture_target',true) is distinct from 'disposable-local' then
    raise exception 'Set kursavio.fixture_target=disposable-local on a dedicated local database.';
  end if;
end
$$;
select set_config('kursavio.qa_owner',(select user_id::text from public.user_roles where role='superadmin' order by user_id limit 1),true) is not null;
select set_config('kursavio.qa_student',(select e.user_id::text from public.course_entitlements e where course_id='SN-901' and revoked_at is null and source='free_enrollment' limit 1),true) is not null;
select set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('kursavio.qa_owner'),'aal','aal2')::text,true) is not null;
do $$
begin
  update public.courses set status='draft',category_id='excel',subject='Arkusze i formuły' where id='SN-901';
  update public.course_versions set catalog_fields=catalog_fields||
    '{"summary":"Opis kontrolny","description":"Opis kursu do testu publikacji.","goals":["Cel kontrolny"],"prerequisites":["Podstawy"],"audience":["Uczestnik"],"formats":["tekst","pdf"],"cover":{"art":0,"variant":0,"asset":"excel-od-podstaw"},"seo":{"title":"Kurs QA","description":"Kontrola publikacji"},"minutes":45,"tags":[],"certificate":true,"expertReview":false}'
    where (course_id,version)=('SN-901','1.0.0');
  if not exists(select 1 from public.products where course_id='SN-901') then insert into public.products(id,course_id) values('course:SN-901','SN-901'); end if;
  insert into public.prices(product_id,amount_grosze) select p.id,2999 from public.products p where p.course_id='SN-901' and not exists(select 1 from public.prices x where x.product_id=p.id and x.ends_at is null);
  update public.prices set amount_grosze=2999 where product_id=(select p.id from public.products p where p.course_id='SN-901') and ends_at is null;
  insert into app_private.course_editorial(course_id,version,workflow,review,reviewer,reviewed_at)
    values('SN-901','1.0.0','approved','{"design":true,"illustrations":true,"practice":true,"solutions":true,"technical":true,"substantive":true,"rights":true}',
    current_setting('kursavio.qa_owner')::uuid,statement_timestamp())
    on conflict(course_id,version) do update set workflow=excluded.workflow,review=excluded.review,reviewer=excluded.reviewer,reviewed_at=excluded.reviewed_at;
end $$;
set local role authenticated;
do $$
declare rev integer; doc_hash text; result jsonb;
begin
  select (public.admin_catalog('course','{"id":"SN-901"}')#>>'{editorial,revision}')::integer into rev;
  perform public.admin_catalog_update('publish',jsonb_build_object('id','SN-901','version','1.0.0','revision',rev,'reason','Kontrola lokalnej publikacji','confirmed',true));
  if not exists(select 1 from jsonb_array_elements(public.get_public_catalog()->'courses') e where e->>'id'='SN-901') then raise exception 'missing_publication'; end if;
  perform public.admin_catalog_update('archive',jsonb_build_object('id','SN-901','version','1.0.0','revision',rev+1,'reason','Kontrola lokalnego archiwum','confirmed',true));
  if exists(select 1 from jsonb_array_elements(public.get_public_catalog()->'courses') e where e->>'id'='SN-901') then raise exception 'still_in_catalog'; end if;
  perform public.admin_content_update('legal_save','{"kind":"terms","version":"qa-legal-publication","title":"Regulamin kontrolny QA","body":"Lokalna fikcyjna treść dokumentu kontrolnego."}');
  doc_hash:=md5('Regulamin kontrolny QA:Lokalna fikcyjna treść dokumentu kontrolnego.');
  perform public.admin_content_update('legal_publish',jsonb_build_object('kind','terms','version','qa-legal-publication','expected',doc_hash,'confirmed',true,'reason','Lokalna weryfikacja dokumentu'));
end $$;
do $$
declare doc_hash text:=md5('Regulamin kontrolny QA:Lokalna fikcyjna treść dokumentu kontrolnego.');
begin
  if not exists(select 1 from public.get_legal_documents() where version='qa-legal-publication') then raise exception 'legal_not_published'; end if;
  begin
    perform public.admin_content_update('legal_save',jsonb_build_object('kind','terms','version','qa-legal-publication','expected',doc_hash,'title','Zmiana niemożliwa','body','Treść zmiany zatwierdzonego dokumentu.'));
    raise exception 'legal_surprisingly_mutable';
  exception when raise_exception then
    if sqlerrm<>'admin_immutable' then raise; end if;
  end;
  perform public.admin_content_update('legal_withdraw','{"kind":"terms","version":"qa-legal-publication","confirmed":true,"reason":"Wycofanie dokumentu kontrolnego"}');
  if exists(select 1 from public.get_legal_documents() where version='qa-legal-publication') then raise exception 'legal_not_withdrawn'; end if;
end $$;
select set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('kursavio.qa_student'),'aal','aal1')::text,true) is not null;
do $$
begin
  if public.lms_outline('pilot-budzet-excel')->>'allowed' is distinct from 'true'
    then raise exception 'existing_learner_lost_access'; end if;
end $$;
rollback;
