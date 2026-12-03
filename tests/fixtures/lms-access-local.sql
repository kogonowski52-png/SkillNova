begin;
do $$ begin
  if current_setting('kursavio.fixture_target',true) is distinct from 'disposable-local' then
    raise exception 'Expected a disposable local database';
  end if;
end $$;

insert into public.courses(id,slug,category_id,subject,status,access,current_version,published_at,position) values
  ('SN-903','qa-lms-prywatny','ai','Modele językowe','published','paid','1.0.0',current_date,910),
  ('SN-904','qa-lms-szkic','ai','Modele językowe','draft','account_free','1.0.0',null,911)
on conflict (id) do nothing;
insert into public.course_versions(course_id,version,title,level,catalog_fields,lms_enabled) values
  ('SN-903','1.0.0','QA kurs prywatny','podstawowy','{}',true),
  ('SN-903','2.0.0','QA nowa wersja prywatna','podstawowy','{}',true),
  ('SN-904','1.0.0','QA szkic','podstawowy','{}',true)
on conflict do nothing;
insert into public.modules values
  ('SN-903','1.0.0',1,'QA moduł stary'),('SN-903','2.0.0',1,'QA moduł nowy'),('SN-904','1.0.0',1,'QA szkic')
on conflict do nothing;
insert into public.lessons(course_id,version,module_position,position,outline_title,lms_slug,lms_published) values
  ('SN-903','1.0.0',1,1,'QA stara lekcja','lekcja-qa',true),
  ('SN-903','1.0.0',1,2,'Niedopublikowana lekcja QA','lekcja-ukryta',false),
  ('SN-903','2.0.0',1,1,'QA inna lekcja na tej samej pozycji','inna-lekcja',true),
  ('SN-904','1.0.0',1,1,'QA szkic','lekcja-qa',true)
on conflict do nothing;
insert into public.lesson_bodies(course_id,version,module_position,position,markdown) values
  ('SN-903','1.0.0',1,1,'Prywatny tekst QA, pierwsza wersja.'),
  ('SN-903','1.0.0',1,2,'Nieopublikowany tekst QA w opublikowanym kursie.'),
  ('SN-903','2.0.0',1,1,'Prywatny tekst QA w zmienionej wersji.'),
  ('SN-904','1.0.0',1,1,'Nieopublikowany szkic QA.')
on conflict do nothing;
commit;
