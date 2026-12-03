alter table public.course_versions add column studio_revision integer not null default 0 check(studio_revision>=0);
alter table public.modules add column studio_order integer check(studio_order>0);
alter table public.lessons add column studio_order integer check(studio_order>0),add column studio_revision integer not null default 0 check(studio_revision>=0);

create table app_private.studio_lesson_history (
  course_id text not null,version text not null,module_position integer not null,position integer not null,
  revision integer not null check(revision>=0),content jsonb not null,title text not null,minutes smallint not null,
  required boolean not null,format text not null,actor uuid references auth.users on delete set null,
  saved_at timestamptz not null default now(),primary key(course_id,version,module_position,position,revision),
  foreign key(course_id,version,module_position,position) references public.lessons on delete cascade
);
create table app_private.studio_review_notes (
  id uuid primary key default gen_random_uuid(),course_id text not null,version text not null,
  module_position integer not null,position integer not null,revision integer not null,block integer not null check(block between 0 and 120),
  author uuid references auth.users on delete set null,body text not null check(length(body) between 4 and 4000),
  status text not null default 'open' check(status in ('open','resolved')),created_at timestamptz not null default now(),
  foreign key(course_id,version,module_position,position) references public.lessons on delete cascade
);
create index studio_open_review on app_private.studio_review_notes(course_id,version) where status='open';

create table app_private.studio_sources (
  course_id text not null,version text not null,code text not null check(code ~ '^[a-z0-9][a-z0-9-]{0,80}$'),
  title text not null check(length(title) between 1 and 200),publisher text not null check(length(publisher) between 1 and 200),
  url text not null check(url ~ '^https://[^[:space:]]+$' and length(url)<=1000),
  kind text not null check(kind in ('documentation','original','reference','license')),
  accessed date,checked date,software text,license text,lesson_slugs text[] not null default '{}',
  primary key(course_id,version,code),foreign key(course_id,version) references public.course_versions
);
create table app_private.studio_templates (
  id uuid primary key default gen_random_uuid(), name text not null check(length(name) between 3 and 120),
  kind text not null check(kind in ('lesson','course')),data jsonb not null check(octet_length(data::text)<=300000),
  author uuid references auth.users on delete set null,created_at timestamptz not null default now()
);
create table app_private.studio_tasks (
  id uuid primary key default gen_random_uuid(),course_id text not null,version text not null,
  title text not null check(length(title) between 3 and 180), done boolean not null default false,
  owner_id uuid references auth.users on delete set null,updated_at timestamptz not null default now(),
  foreign key(course_id,version) references public.course_versions
);
create table app_private.studio_assignments (
  course_id text not null,version text not null,owner_id uuid references auth.users on delete set null,
  update_needed boolean not null default false,primary key(course_id,version),
  foreign key(course_id,version) references public.course_versions
);
do $$ declare t text;
begin
  foreach t in array array['studio_lesson_history','studio_review_notes','studio_sources','studio_templates','studio_tasks','studio_assignments'] loop
    execute format('alter table app_private.%I enable row level security',t);
    execute format('revoke all on app_private.%I from public,anon,authenticated',t);
  end loop;
end $$;

create function app_private.studio_document_valid(body jsonb) returns boolean language plpgsql immutable set search_path='' as $$
declare b jsonb; k text; required_key text; allowed text[];
begin
  if jsonb_typeof(body) is distinct from 'object' or octet_length(body::text)>300000 or body->'version' is distinct from '1'::jsonb
    or not app_private.admin_text_list(body->'goals',8,220) or jsonb_array_length(body->'goals')<1
    or jsonb_typeof(body->'blocks') is distinct from 'array' or jsonb_array_length(body->'blocks') not between 1 and 120 then return false; end if;
  for b in select jsonb_array_elements(body->'blocks') loop
    k:=b->>'type';
    allowed:=case k
      when 'heading' then array['text','level'] when 'paragraph' then array['text']
      when 'list' then array['items','ordered'] when 'illustration' then array['source','alt','caption']
      when 'screenshot' then array['source','alt','caption'] when 'gallery' then array['images']
      when 'quote' then array['text','author'] when 'definition' then array['term','text']
      when 'tip' then array['title','text'] when 'important' then array['title','text'] when 'warning' then array['title','text']
      when 'mistakes' then array['items'] when 'steps' then array['items']
      when 'table' then array['caption','columns','rows'] when 'chart' then array['title','unit','values']
      when 'diagram' then array['title','nodes'] when 'concept' then array['term','text']
      when 'flashcard' then array['front','back'] when 'reveal' then array['title','text']
      when 'compare' then array['leftTitle','left','rightTitle','right'] when 'example' then array['title','text']
      when 'code' then array['language','text'] when 'formula' then array['text'] when 'prompt' then array['title','text']
      when 'checklist' then array['items'] when 'task' then array['title','text','material'] when 'solution' then array['title','text']
      when 'download' then array['material'] when 'audio' then array['title','material','transcript'] when 'video' then array['title','material','transcript']
      when 'summary' then array['items'] when 'exercise' then array['exercise'] when 'simulator' then array['name']
    end;
    if allowed is null or jsonb_typeof(b) is distinct from 'object' or b - allowed - 'type'<>'{}'::jsonb then return false; end if;
    foreach required_key in array allowed loop
      if not b ? required_key and not (required_key in ('caption','author','ordered','level')
        or (required_key='title' and k in ('tip','important','warning')) or (required_key='material' and k='task')) then return false; end if;
    end loop;
    if exists(select 1 from jsonb_each(b) e where e.key in ('text','title','caption','alt','transcript','term','left','right','back','front','leftTitle','rightTitle','language','unit','author')
      and (jsonb_typeof(e.value)<>'string' or length(trim(e.value#>>'{}')) not between 1 and 9000)) then return false; end if;
  end loop;
  return true;
exception when data_exception then return false;
end $$;

create function app_private.studio_document_links(body jsonb,target text,edition text,section_no integer,lesson_no integer) returns boolean
language sql stable set search_path='' as $$
  with blocks as (select value b from jsonb_array_elements(body->'blocks')),
  refs as (
    select b->>'material' as key,'file' as kind from blocks where b ? 'material'
    union all select b->>'source','image' from blocks where b->>'type' in ('illustration','screenshot')
    union all select i->>'source','image' from blocks cross join lateral jsonb_array_elements(case when b->>'type'='gallery' then b->'images' else '[]' end) i
  )
  select not exists(select 1 from refs r where
    not coalesce(r.kind='image' and app_private.safe_public_image(r.key) and left(r.key,8)='/images/',false)
    and not exists(select 1 from public.materials m join storage.objects o on o.bucket_id='kursavio-private-materials' and o.name=m.object_key
      where (m.course_id,m.version,m.module_position,m.lesson_position)=(target,edition,section_no,lesson_no)
      and m.id::text=r.key and (r.kind<>'image' or m.content_type in ('image/png','image/jpeg','image/webp'))))
$$;

create function app_private.studio_lock_draft(target text,edition text) returns void language plpgsql set search_path='' as $$
declare c public.courses;
begin
  select * into c from public.courses where id=target for update;
  if not found then raise exception 'admin_missing'; end if;
  perform 1 from public.course_versions v where (v.course_id,v.version)=($1,$2) for update;
  if not found then raise exception 'admin_missing'; end if;
  if (c.status='published' and c.current_version=$2)
    or exists(select 1 from public.learning_progress p where (p.course_id,p.version)=($1,$2))
    or exists(select 1 from app_private.exam_attempts p join app_private.assessments a on a.id=p.assessment_id where (a.course_id,a.course_version)=($1,$2))
    or exists(select 1 from app_private.certificates p where (p.course_id,p.course_version)=($1,$2))
  then raise exception 'admin_create_version'; end if;
end $$;

create function app_private.studio_touch(target text,edition text) returns integer language plpgsql set search_path='' as $$
declare new_revision integer;
begin
  update public.course_versions v set studio_revision=studio_revision+1 where (v.course_id,v.version)=(target,edition) returning studio_revision into new_revision;
  insert into app_private.course_editorial(course_id,version,changed_by) values(target,edition,auth.uid())
  on conflict(course_id,version) do update set revision=app_private.course_editorial.revision+1,changed_at=clock_timestamp(),
    changed_by=auth.uid(),workflow='preparing',review='{}',reviewer=null,reviewed_at=null;
  return new_revision;
end $$;

create function public.studio_read(section text,filters jsonb default '{}') returns jsonb language plpgsql stable security definer set search_path='' as $$
declare target text:=filters->>'course'; edition text:=nullif(filters->>'version',''); slug text:=filters->>'lesson'; answer jsonb; selected_lesson public.lessons;
  page_num integer:=greatest(1,least(10000,coalesce((filters->>'page')::integer,1))); term text:=left(lower(coalesce(filters->>'q','')),100);
begin
  perform app_private.admin_need('academy');
  if target is not null and edition is null then
    select coalesce((select v.version from public.course_versions v where v.course_id=c.id and string_to_array(v.version,'.')::integer[]>string_to_array(c.current_version,'.')::integer[]
      order by string_to_array(v.version,'.')::integer[] desc limit 1),c.current_version) into edition from public.courses c where c.id=target;
  end if;
  case section
  when 'catalog' then
    with matches as materialized (
      select r.* from app_private.admin_course_rows() r where (term='' or strpos(lower(concat_ws(' ',r.id,r.title,r.slug)),term)>0)
        and (nullif(filters->>'category','') is null or r.category=filters->>'category')
    ), shown as (
      select r.*,coalesce(v.version,r.version) as working_version from matches r left join lateral (
        select x.version from public.course_versions x where x.course_id=r.id and string_to_array(x.version,'.')::integer[]>string_to_array(r.version,'.')::integer[]
          order by string_to_array(x.version,'.')::integer[] desc limit 1) v on true
      order by case when r.updated_at is not null then 0 else 1 end,r.updated_at desc nulls last,r.id offset((page_num-1)*25) limit 25
    ), prepared as (
      select s.*,app_private.admin_course_checks(s.id,s.working_version) checks,
        (select count(*) from public.lesson_bodies b where (b.course_id,b.version)=(s.id,s.working_version) and b.lms_content is not null) written,
        (select count(*) from public.materials m where (m.course_id,m.version)=(s.id,s.working_version)) material_count,
        (select count(*) from app_private.question_items i join app_private.question_banks b on b.id=i.bank_id where (b.course_id,b.course_version)=(s.id,s.working_version)) question_count,
        (select a.owner_id from app_private.studio_assignments a where (a.course_id,a.version)=(s.id,s.working_version)) owner,
        (select a.update_needed from app_private.studio_assignments a where (a.course_id,a.version)=(s.id,s.working_version)) update_needed,
        (select e.workflow from app_private.course_editorial e where (e.course_id,e.version)=(s.id,s.working_version)) working_state
      from shown s)
    select app_private.admin_page((select jsonb_agg(to_jsonb(p)) from prepared p),(select count(*) from matches),page_num,25)
      ||jsonb_build_object('categories',coalesce((select jsonb_agg(to_jsonb(c)) from (
        select category,category_name,count(*) total,count(*) filter(where workflow='approved' or publication='published') ready
        from matches group by category,category_name order by category_name) c),'[]')) into answer;
  when 'course' then
    answer:=public.admin_catalog('course',jsonb_build_object('id',target,'version',edition));
    if answer is null then return null; end if;
    answer:=answer||jsonb_build_object('version_id',edition,
      'assignment',(select to_jsonb(x) from app_private.studio_assignments x where (x.course_id,x.version)=(target,edition)),
      'sources',coalesce((select jsonb_agg(to_jsonb(x) order by code) from app_private.studio_sources x where (x.course_id,x.version)=(target,edition)),'[]'),
      'tasks',coalesce((select jsonb_agg(to_jsonb(x) order by done,updated_at desc) from app_private.studio_tasks x where (x.course_id,x.version)=(target,edition)),'[]'),
      'program',coalesce((select jsonb_agg(jsonb_build_object('number',m.position,'order',coalesce(m.studio_order,m.position),'title',m.outline_title,
        'lessons',coalesce((select jsonb_agg(jsonb_build_object('number',l.position,'order',coalesce(l.studio_order,l.position),'slug',l.lms_slug,
          'title',l.outline_title,'minutes',l.minutes,'required',l.required,'format',l.format,'ready',b.lms_content is not null)
          order by coalesce(l.studio_order,l.position),l.position) from public.lessons l left join public.lesson_bodies b using(course_id,version,module_position,position)
          where (l.course_id,l.version,l.module_position)=(m.course_id,m.version,m.position)),'[]'))
        order by coalesce(m.studio_order,m.position),m.position) from public.modules m where (m.course_id,m.version)=(target,edition)),'[]'));
  when 'lesson' then
    select * into selected_lesson from public.lessons x where (x.course_id,x.version,x.lms_slug)=(target,edition,slug);
    if not found then return null; end if;
    select jsonb_build_object('lesson',to_jsonb(selected_lesson),'content',b.lms_content,'markdown',b.markdown,
      'history',coalesce((select jsonb_agg(to_jsonb(h) order by h.revision desc) from (
        select revision,title,saved_at from app_private.studio_lesson_history x where (x.course_id,x.version,x.module_position,x.position)=(target,edition,selected_lesson.module_position,selected_lesson.position)
        order by revision desc limit 40) h),'[]'),
      'notes',coalesce((select jsonb_agg(to_jsonb(n) order by n.created_at desc) from (
        select id,revision,block,body,status,created_at from app_private.studio_review_notes x
        where (x.course_id,x.version,x.module_position,x.position)=(target,edition,selected_lesson.module_position,selected_lesson.position) order by created_at desc limit 40) n),'[]'),
      'materials',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'name',m.display_name,'mime',m.content_type,'bytes',m.byte_size,'description',m.description,'version',m.file_version))
        from public.materials m where (m.course_id,m.version,m.module_position,m.lesson_position)=(target,edition,selected_lesson.module_position,selected_lesson.position)),'[]'),
      'locked',exists(select 1 from public.courses c where c.id=target and c.status='published' and c.current_version=edition))
      into answer from (select 1) z left join public.lesson_bodies b on (b.course_id,b.version,b.module_position,b.position)=(target,edition,selected_lesson.module_position,selected_lesson.position);
  when 'revision' then
    select to_jsonb(h)-'actor' into answer from app_private.studio_lesson_history h join public.lessons x using(course_id,version,module_position,position)
    where (h.course_id,h.version,x.lms_slug,h.revision)=(target,edition,slug,(filters->>'revision')::integer);
  when 'templates' then
    select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]') into answer from (select * from app_private.studio_templates order by created_at desc limit 80) x;
  when 'quality' then
    with source as (
      select l.outline_title as title,l.lms_slug as slug,l.module_position,l.position,l.required,l.lms_published,
        b.lms_content,md5((b.lms_content->'blocks')::text) as fingerprint
      from public.lessons l left join public.lesson_bodies b using(course_id,version,module_position,position)
      where (l.course_id,l.version)=(target,edition)
    ), duplicates as (select fingerprint,count(*) quantity from source group by fingerprint)
    select jsonb_build_object('checks',app_private.admin_course_checks(target,edition),
      'lessons',coalesce(jsonb_agg(jsonb_build_object('title',s.title,'slug',s.slug,'required',s.required,'enabled',s.lms_published,
        'body',s.lms_content is not null,'shape',app_private.studio_document_valid(s.lms_content),
        'links',case when s.lms_content is not null then app_private.studio_document_links(s.lms_content,target,edition,s.module_position,s.position) end,
        'practice',exists(select 1 from jsonb_array_elements(s.lms_content->'blocks') b where b->>'type' in ('exercise','task','simulator')),
        'solution',exists(select 1 from jsonb_array_elements(s.lms_content->'blocks') b where b->>'type' in ('exercise','solution')),
        'duplicate',coalesce(d.quantity,0)>1) order by s.module_position,s.position),'[]'),
      'open', (select count(*) from app_private.studio_review_notes n where (n.course_id,n.version)=(target,edition) and n.status='open'))
    into answer from source s left join duplicates d using(fingerprint);
  else raise exception 'admin_invalid_section';
  end case;
  return answer;
end $$;

create function public.studio_write(operation text,payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare target text:=payload->>'course'; edition text:=payload->>'version'; slug text:=payload->>'lesson'; body jsonb:=payload->'content'; l public.lessons;
  module_no integer:=(payload->>'module')::integer; lesson_no integer; rev integer; content_rev integer; expected integer:=(payload->>'revision')::integer;
  row_id uuid; items integer[]; ordered integer; title text; h app_private.studio_lesson_history;
begin
  perform app_private.admin_need(case when operation in ('note','resolve','assign') then 'publish' else 'author' end);
  if jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>315000 then raise exception 'admin_invalid_data'; end if;
  if operation='create' then
    target:=public.admin_catalog_update('create',jsonb_build_object('title',payload->>'title','slug',payload->>'slug','category',payload->>'category',
      'subject',payload->>'subject','level',payload->>'level'))->>'id';
    edition:='0.1.0';
    if coalesce(payload->>'template','') ~ '^[0-9a-f-]{36}$' then
      select t.data into body from app_private.studio_templates t where t.id=(payload->>'template')::uuid and t.kind='course';
    end if;
    if jsonb_typeof(body) is distinct from 'array' then
      body:=to_jsonb(case payload->>'template'
        when 'mini' then array['Jedna konkretna umiejętność','Próba samodzielna']
        when 'excel' then array['Podstawowe pojęcia','Praca z przykładami','Projekt']
        when 'podstawowy' then array['Start','Podstawowe pojęcia','Praca z przykładami','Projekt']
        when 'sredni' then array['Diagnoza umiejętności','Techniki','Scenariusze','Projekt']
        when 'zaawansowany' then array['Wstęp i założenia','Przypadki brzegowe','Optymalizacja','Weryfikacja projektu']
        when 'warsztat' then array['Przygotowanie','Próba z instrukcją','Samodzielna praca']
        when 'projekt' then array['Założenia','Prototyp','Testowanie','Oddanie projektu']
        when 'zawodowy' then array['Kontekst pracy','Procesy','Studium przypadku','Zadanie zawodowe']
        when 'narzedzie' then array['Środowisko','Podstawowy przepływ','Zadania i skróty','Projekt']
        else array[]::text[] end);
    end if;
    if length(trim(coalesce(payload->>'modules','')))>0 then
      body:=to_jsonb(regexp_split_to_array(trim(payload->>'modules'),'[\r\n]+'));
    end if;
    if not app_private.admin_text_list(body,40,180) then raise exception 'admin_invalid_data'; end if;
    insert into public.modules(course_id,version,position,outline_title)
      select target,edition,ord,trim(name) from jsonb_array_elements_text(body) with ordinality t(name,ord);
    update public.course_versions v set catalog_fields=v.catalog_fields||jsonb_build_object(
      'summary',left(coalesce(payload->>'summary',''),500),'description',left(coalesce(payload->>'description',''),15000),
      'audience',to_jsonb(regexp_split_to_array(trim(coalesce(payload->>'audience','')),'[\r\n]+')),
      'goals',to_jsonb(regexp_split_to_array(trim(coalesce(payload->>'goals','')),'[\r\n]+')),
      'prerequisites',to_jsonb(regexp_split_to_array(trim(coalesce(payload->>'prerequisites','')),'[\r\n]+')),
      'formats',to_jsonb(regexp_split_to_array(trim(coalesce(payload->>'formats','tekst')),'[\r\n]+')),
      'minutes',greatest(1,least(30000,coalesce(nullif(payload->>'minutes','')::integer,30))),
      'seo',jsonb_build_object('title',left(coalesce(payload->>'seo_title',''),180),'description',left(coalesce(payload->>'seo_description',''),400)),
      'cover',jsonb_strip_nulls(jsonb_build_object('art',0,'variant',0,'asset',case when payload->>'cover' ~ '^[a-z0-9]+(-[a-z0-9]+)*$' then left(payload->>'cover',100) end)))
      where (v.course_id,v.version)=(target,edition);
    rev:=app_private.studio_touch(target,edition);
    perform app_private.admin_audit_event('studio_course_created',target,jsonb_build_object('version',edition));
    return jsonb_build_object('id',target,'version',edition,'revision',rev);
  end if;
  if operation='template' then
    if payload->>'kind'='lesson' and not app_private.studio_document_valid(body) then raise exception 'studio_invalid_document'; end if;
    insert into app_private.studio_templates(name,kind,data,author) values(trim(payload->>'title'),payload->>'kind',body,auth.uid()) returning id into row_id;
    perform app_private.admin_audit_event('studio_template_saved',row_id::text);
    return jsonb_build_object('id',row_id);
  end if;
  perform app_private.studio_lock_draft(target,edition);
  if operation in ('save','restore','note','duplicate') then
    select * into l from public.lessons x where (x.course_id,x.version,x.lms_slug)=(target,edition,slug) for update;
    if not found then raise exception 'admin_missing'; end if;
    if l.studio_revision is distinct from expected then raise exception 'admin_conflict' using errcode='PT409'; end if;
  end if;
  case operation
  when 'save','restore' then
    if operation='restore' then
      select * into h from app_private.studio_lesson_history x where (x.course_id,x.version,x.module_position,x.position,x.revision)=
        (target,edition,l.module_position,l.position,(payload->>'restore')::integer);
      if not found then raise exception 'admin_missing'; end if;
      body:=h.content; title:=h.title;
    else title:=trim(payload->>'title'); end if;
    if length(coalesce(title,'')) not between 2 and 180 or not app_private.studio_document_valid(body)
      or not app_private.studio_document_links(body,target,edition,l.module_position,l.position)
    then raise exception 'studio_invalid_document'; end if;
    insert into app_private.studio_lesson_history(course_id,version,module_position,position,revision,content,title,minutes,required,format,actor)
      select target,edition,l.module_position,l.position,l.studio_revision,b.lms_content,l.outline_title,l.minutes,l.required,l.format,null
      from public.lesson_bodies b where (b.course_id,b.version,b.module_position,b.position)=(target,edition,l.module_position,l.position) and b.lms_content is not null
      on conflict do nothing;
    update public.lessons set outline_title=title,minutes=coalesce(h.minutes,(payload->>'minutes')::smallint,l.minutes),
      required=coalesce(h.required,(payload->>'required')::boolean,l.required),format=coalesce(h.format,payload->>'format',l.format),
      studio_revision=studio_revision+1,lms_published=true
      where (course_id,version,module_position,position)=(target,edition,l.module_position,l.position)
      returning studio_revision,minutes,required,format into content_rev,l.minutes,l.required,l.format;
    insert into public.lesson_bodies(course_id,version,module_position,position,markdown,lms_content)
      values(target,edition,l.module_position,l.position,'',body)
      on conflict(course_id,version,module_position,position) do update set lms_content=excluded.lms_content;
    insert into app_private.studio_lesson_history(course_id,version,module_position,position,revision,content,title,minutes,required,format,actor)
      values(target,edition,l.module_position,l.position,content_rev,body,title,l.minutes,l.required,l.format,auth.uid());
    -- Preserve the initial snapshot and the latest 39 edits.
    delete from app_private.studio_lesson_history x where (x.course_id,x.version,x.module_position,x.position)=(target,edition,l.module_position,l.position)
      and x.revision<>0 and x.revision<content_rev-38;
  when 'module' then
    if expected is distinct from (select v.studio_revision from public.course_versions v where (v.course_id,v.version)=(target,edition)) then raise exception 'admin_conflict' using errcode='PT409'; end if;
    title:=trim(payload->>'title');
    if length(coalesce(title,'')) not between 2 and 180 then raise exception 'admin_invalid_data'; end if;
    if module_no is null then
      select coalesce(max(m.position),0)+1 into module_no from public.modules m where (m.course_id,m.version)=(target,edition);
      if module_no>100 then raise exception 'admin_invalid_data'; end if;
      insert into public.modules(course_id,version,position,outline_title) values(target,edition,module_no,title);
    else
      update public.modules set outline_title=title where (course_id,version,position)=(target,edition,module_no);
      if not found then raise exception 'admin_missing'; end if;
    end if;
  when 'lesson','duplicate' then
    if operation='duplicate' then module_no:=l.module_position; end if;
    if operation='lesson' and expected is distinct from (select v.studio_revision from public.course_versions v where (v.course_id,v.version)=(target,edition)) then raise exception 'admin_conflict' using errcode='PT409'; end if;
    if length(trim(coalesce(payload->>'title',''))) not between 2 and 180 or coalesce(payload->>'slug','') !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then raise exception 'admin_invalid_data'; end if;
    select coalesce(max(x.position),0)+1 into lesson_no from public.lessons x where (x.course_id,x.version,x.module_position)=(target,edition,module_no);
    if lesson_no>120 then raise exception 'admin_invalid_data'; end if;
    insert into public.lessons(course_id,version,module_position,position,outline_title,lms_slug,minutes,required,format)
      values(target,edition,module_no,lesson_no,trim(payload->>'title'),payload->>'slug',coalesce(l.minutes,5),coalesce(l.required,true),coalesce(l.format,'reading'));
    slug:=payload->>'slug';
    if operation='duplicate' then
      insert into public.lesson_bodies(course_id,version,module_position,position,markdown,lms_content)
        select target,edition,module_no,lesson_no,b.markdown,b.lms_content from public.lesson_bodies b
        where (b.course_id,b.version,b.module_position,b.position)=(target,edition,l.module_position,l.position)
          and (b.lms_content is null or app_private.studio_document_links(b.lms_content,target,edition,module_no,lesson_no));
    end if;
  when 'order' then
    if expected is distinct from (select v.studio_revision from public.course_versions v where (v.course_id,v.version)=(target,edition)) then raise exception 'admin_conflict' using errcode='PT409'; end if;
    items:=array(select x::integer from jsonb_array_elements_text(payload->'order') x);
    if cardinality(items)<1 or cardinality(items)>120 or cardinality(items)<>(select count(distinct x) from unnest(items) x)
    then raise exception 'admin_invalid_data'; end if;
    if module_no is null then
      if cardinality(items)<>(select count(*) from public.modules m where (m.course_id,m.version)=(target,edition) and m.position=any(items))
        or cardinality(items)<>(select count(*) from public.modules m where (m.course_id,m.version)=(target,edition)) then raise exception 'admin_invalid_data'; end if;
      update public.modules m set studio_order=x.ord::integer from unnest(items) with ordinality x(id,ord)
        where (m.course_id,m.version,m.position)=(target,edition,x.id);
    else
      if cardinality(items)<>(select count(*) from public.lessons m where (m.course_id,m.version,m.module_position)=(target,edition,module_no) and m.position=any(items))
        or cardinality(items)<>(select count(*) from public.lessons m where (m.course_id,m.version,m.module_position)=(target,edition,module_no)) then raise exception 'admin_invalid_data'; end if;
      update public.lessons m set studio_order=x.ord::integer from unnest(items) with ordinality x(id,ord)
        where (m.course_id,m.version,m.module_position,m.position)=(target,edition,module_no,x.id);
    end if;
  when 'note' then
    insert into app_private.studio_review_notes(course_id,version,module_position,position,revision,block,body,author)
      values(target,edition,l.module_position,l.position,l.studio_revision,(payload->>'block')::integer,trim(payload->>'body'),auth.uid()) returning id into row_id;
  when 'resolve' then
    update app_private.studio_review_notes set status='resolved' where (course_id,version,id)=(target,edition,(payload->>'id')::uuid) returning id into row_id;
    if not found then raise exception 'admin_missing'; end if;
  when 'task' then
    if payload ? 'id' then
      update app_private.studio_tasks set done=(payload->>'done')::boolean,updated_at=clock_timestamp()
        where (course_id,version,id)=(target,edition,(payload->>'id')::uuid) returning id into row_id;
      if not found then raise exception 'admin_missing'; end if;
    else
      insert into app_private.studio_tasks(course_id,version,title,owner_id) values(target,edition,trim(payload->>'title'),auth.uid()) returning id into row_id;
    end if;
  when 'assign' then
    if nullif(payload->>'owner','') is not null and not exists(select 1 from public.user_roles where user_id=(payload->>'owner')::uuid and role in ('editor','admin','superadmin'))
      then raise exception 'admin_invalid_data'; end if;
    insert into app_private.studio_assignments(course_id,version,owner_id,update_needed)
      values(target,edition,nullif(payload->>'owner','')::uuid,coalesce((payload->>'update')::boolean,false))
      on conflict(course_id,version) do update set owner_id=excluded.owner_id,update_needed=excluded.update_needed;
  when 'source' then
    insert into app_private.studio_sources(course_id,version,code,title,publisher,url,kind,accessed,checked,software,license,lesson_slugs)
      values(target,edition,payload->>'code',payload->>'title',payload->>'publisher',payload->>'url',payload->>'kind',
        nullif(payload->>'accessed','')::date,nullif(payload->>'checked','')::date,payload->>'software',payload->>'license',
        array(select jsonb_array_elements_text(coalesce(payload->'lessons','[]'))))
      on conflict(course_id,version,code) do update set title=excluded.title,publisher=excluded.publisher,url=excluded.url,
      kind=excluded.kind,accessed=excluded.accessed,checked=excluded.checked,software=excluded.software,license=excluded.license,lesson_slugs=excluded.lesson_slugs;
  else raise exception 'admin_invalid_operation';
  end case;
  if operation not in ('task','assign','resolve') then rev:=app_private.studio_touch(target,edition); end if;
  if operation<>'save' then
    perform app_private.admin_audit_event('studio_'||operation,target,jsonb_strip_nulls(jsonb_build_object('version',edition,'lesson',slug,'id',row_id)));
  end if;
  return jsonb_strip_nulls(jsonb_build_object('lesson',slug,'revision',content_rev,'course_revision',rev,'id',row_id,'module',module_no));
end $$;

revoke all on function app_private.studio_document_valid(jsonb),app_private.studio_document_links(jsonb,text,text,integer,integer),
  app_private.studio_lock_draft(text,text),app_private.studio_touch(text,text),
  public.studio_read(text,jsonb),public.studio_write(text,jsonb) from public,anon,authenticated;
grant execute on function public.studio_read(text,jsonb),public.studio_write(text,jsonb) to authenticated;
