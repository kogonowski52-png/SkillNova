-- Run with psql against a disposable local database after the Etap 5 migrations.
-- All 1,200 synthetic draft courses and queries are contained in this transaction.
begin;
do $$
begin
  if current_setting('kursavio.fixture_target',true) is distinct from 'disposable-local' then
    raise exception 'Set kursavio.fixture_target=disposable-local on a dedicated local database.';
  end if;
end
$$;
insert into public.courses(id,slug,category_id,subject,status,access,current_version,position)
select 'SN-'||n,'qa-katalog-'||n,'ai','Modele językowe','draft','paid','0.1.0',n
from generate_series(810000,811199) n;
insert into public.course_versions(course_id,version,title,level,catalog_fields)
select 'SN-'||n,'0.1.0','Syntetyczny kurs wydajnościowy '||n,'podstawowy',
  '{"lessonCount":0,"cover":{"art":0,"variant":0},"formats":["tekst"]}'
from generate_series(810000,811199) n;
select set_config('request.jwt.claims',jsonb_build_object('sub',(select user_id from public.user_roles where role='superadmin' limit 1),'aal','aal2')::text,true) is not null;
set local role authenticated;
explain (analyze,buffers,costs off) select jsonb_array_length(public.admin_catalog('courses','{"q":"wydajnościowy","page":24,"size":25}')->'rows');
explain (analyze,buffers,costs off) select jsonb_array_length(public.admin_catalog('readiness','{"category":"ai","missing":"lessons","page":5,"size":25}')->'rows');
select public.admin_catalog('courses','{"q":"wydajnościowy","page":24,"size":25}')->>'total' as synthetic_courses;
rollback;
