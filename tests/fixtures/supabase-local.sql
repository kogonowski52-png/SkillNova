-- Data used by Chromium and Supabase integration tests. Run on a disposable local database.
begin;
do $$
begin
  if current_setting('kursavio.fixture_target', true) is distinct from 'disposable-local' then
    raise exception 'Local integration fixtures require the disposable-local session flag';
  end if;
end
$$;

insert into public.legal_documents(kind, version, title, body, approved_at) values
  ('terms', 'local-qa', 'Regulamin — środowisko testowe', 'Wersja wyłącznie do lokalnych testów automatycznych.', now()),
  ('privacy', 'local-qa', 'Prywatność — środowisko testowe', 'Wersja wyłącznie do lokalnych testów automatycznych.', now())
on conflict (kind, version) do nothing;

insert into public.courses(id, slug, category_id, subject, status, access, current_version, published_at, position) values
  ('SN-990', 'kurs-qa-prywatny', 'ai', 'Modele językowe', 'published', 'paid', '1.0.0', current_date, 1000),
  ('SN-991', 'kurs-qa-roboczy', 'ai', 'Modele językowe', 'draft', 'paid', '1.0.0', null, 1001)
on conflict (id) do nothing;
insert into public.course_versions(course_id, version, title, level, catalog_fields) values
  ('SN-990', '1.0.0', 'QA kurs prywatny', 'podstawowy', '{}'),
  ('SN-991', '1.0.0', 'QA kurs roboczy', 'podstawowy', '{}')
on conflict do nothing;
insert into public.products(id, course_id) values ('course:SN-991', 'SN-991')
on conflict (id) do nothing;
insert into public.prices(product_id, amount_grosze) values ('course:SN-991', 2999)
on conflict (product_id) where ends_at is null do nothing;
insert into public.modules values ('SN-990', '1.0.0', 1, 'Moduł QA') on conflict do nothing;
insert into public.lessons values ('SN-990', '1.0.0', 1, 1, 'Lekcja QA', false) on conflict do nothing;
insert into public.lesson_bodies values ('SN-990', '1.0.0', 1, 1, 'Prywatna treść wyłącznie do testów QA.') on conflict do nothing;
insert into public.materials(id, course_id, version, module_position, lesson_position, kind, object_key, published) values
  ('04037ffe-4642-4c7b-8c23-2d39d486167a', 'SN-990', '1.0.0', 1, 1, 'attachment', 'qa/paid-sample.txt', true)
on conflict (id) do nothing;

commit;
