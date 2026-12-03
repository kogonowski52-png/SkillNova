create sequence app_private.admin_course_number minvalue 101 start with 102;
select setval('app_private.admin_course_number',greatest(101,coalesce(max(substring(id from 4)::bigint),101)),true) from public.courses;

create function app_private.admin_course_rows() returns table(
  id text, slug text, title text, category text, category_name text, level text, publication text,
  workflow text, price integer, version text, module_count bigint, real_lessons bigint,
  planned_lessons integer, cover text, review jsonb, updated_at timestamptz, revision integer)
language sql stable set search_path='' as $$
  select c.id,c.slug,v.title,c.category_id,k.name,v.level,
    case when c.archived_at is not null then 'archived' else c.status::text end,
    coalesce(e.workflow,case when c.status='coming_soon' then 'planned' else 'preparing' end),
    x.amount_grosze,v.version,
    (select count(*) from public.modules m where (m.course_id,m.version)=(c.id,v.version)),
    (select count(*) from public.lesson_bodies b where (b.course_id,b.version)=(c.id,v.version) and (b.lms_content is not null or length(b.markdown)>0)),
    coalesce((v.catalog_fields->>'lessonCount')::integer,0),v.catalog_fields#>>'{cover,asset}',coalesce(e.review,'{}'),e.changed_at,coalesce(e.revision,0)
  from public.courses c join public.course_versions v on (v.course_id,v.version)=(c.id,c.current_version)
  join public.categories k on k.id=c.category_id
  left join app_private.course_editorial e on (e.course_id,e.version)=(c.id,v.version)
  left join public.products p on p.course_id=c.id
  left join public.prices x on x.product_id=p.id and x.ends_at is null
$$;

create function public.admin_catalog(section text, filters jsonb default '{}') returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare term text:=left(trim(coalesce(filters->>'q','')),120); take integer:=least(1000,greatest(1,coalesce((filters->>'size')::integer,25)));
  page_no integer:=least(10000,greatest(1,coalesce((filters->>'page')::integer,1))); result jsonb;
  target text:=filters->>'id'; selected_version text;
begin
  perform app_private.admin_need(case when section='pricing' then 'pricing' else 'academy' end);
  case section
  when 'courses' then
    if take>100 then perform app_private.admin_need('pricing'); end if;
    with matched as materialized (
      select * from app_private.admin_course_rows() r
      where (term='' or strpos(lower(concat_ws(' ',r.id,r.title,r.slug)),lower(term))>0)
        and (nullif(filters->>'category','') is null or r.category=filters->>'category')
        and (nullif(filters->>'level','') is null or r.level=filters->>'level')
        and (nullif(filters->>'status','') is null or r.publication=filters->>'status')
        and (nullif(filters->>'workflow','') is null or r.workflow=filters->>'workflow')
    ), shown as (
      select * from matched r order by
        case when filters->>'sort'='name' then r.title end,
        case when filters->>'sort'='updated' then r.updated_at end desc nulls last,
        case when filters->>'sort'='price' then r.price end nulls last,
        length(r.id),r.id offset ((page_no-1)*take) limit take)
    select app_private.admin_page((select jsonb_agg(to_jsonb(shown)) from shown),(select count(*) from matched),page_no,take) into result;
  when 'readiness' then
    with candidates as materialized (
      select * from app_private.admin_course_rows() r
      where (term='' or strpos(lower(concat_ws(' ',r.id,r.title,r.slug)),lower(term))>0)
        and (nullif(filters->>'category','') is null or r.category=filters->>'category')
    ), checked as materialized (
      select c.*,case when nullif(filters->>'missing','') is not null then app_private.admin_course_checks(c.id,c.version) end as checks
      from candidates c
    ), matching as materialized (
      select * from checked where nullif(filters->>'missing','') is null or checks->(filters->>'missing')='false'
    ), limited as (
      select * from matching order by category_name,title,id offset ((page_no-1)*take) limit least(take,100)
    ), shown as (
      select to_jsonb(l)||jsonb_build_object('checks',coalesce(l.checks,app_private.admin_course_checks(l.id,l.version))) item from limited l
    ), groups as (
      select category,category_name,count(*) total,count(*) filter(where workflow='approved' or publication='published') ready
      from matching group by category,category_name order by category_name
    )
    select app_private.admin_page((select jsonb_agg(item) from shown),(select count(*) from matching),page_no,least(take,100))
      || jsonb_build_object('groups',coalesce((select jsonb_agg(to_jsonb(groups)) from groups),'[]')) into result;
  when 'course' then
    select coalesce(nullif(filters->>'version',''),c.current_version) into selected_version from public.courses c where c.id=target;
    select jsonb_build_object(
      'course',to_jsonb(c),'version',to_jsonb(v),'editorial',coalesce(to_jsonb(e),'{"revision":0}'), 'checks',app_private.admin_course_checks(target,selected_version),
      'versions',(select jsonb_agg(x.version order by string_to_array(x.version,'.')::integer[] desc) from public.course_versions x where x.course_id=c.id),
      'modules',coalesce((select jsonb_agg(jsonb_build_object('position',m.position,'title',m.outline_title,'lessons',
        coalesce((select jsonb_agg(jsonb_build_object('position',l.position,'title',l.outline_title,'slug',l.lms_slug,'published',l.lms_published,
          'required',l.required,'format',l.format,'minutes',l.minutes,'has_body',b.lms_content is not null or coalesce(length(b.markdown),0)>0) order by l.position)
          from public.lessons l left join public.lesson_bodies b using(course_id,version,module_position,position)
          where (l.course_id,l.version,l.module_position)=(m.course_id,m.version,m.position)),'[]')) order by m.position)
        from public.modules m where (m.course_id,m.version)=(c.id,selected_version)),'[]'),
      'prices',coalesce((select jsonb_agg(to_jsonb(x) order by x.starts_at desc) from (
        select n.id,n.amount_grosze,n.starts_at,n.ends_at,p.id product from public.products p join public.prices n on n.product_id=p.id
        where p.course_id=c.id order by n.starts_at desc limit 30) x),'[]'),
      'assessment',coalesce((select jsonb_agg(jsonb_build_object('title',a.title,'id',a.id,'kind',a.kind,'current',a.current) order by a.title)
        from app_private.assessments a where (a.course_id,a.course_version)=(c.id,selected_version)),'[]'),
      'certificate',(select to_jsonb(p) from app_private.certificate_programs p where (p.course_id,p.course_version)=(c.id,selected_version)),
      'learners',case when app_private.admin_can('customers') then
        (select count(*) from public.enrollments j where j.course_id=c.id) end,
      'history',coalesce((select jsonb_agg(to_jsonb(h) order by h.created_at desc) from (
        select a.action,a.created_at from public.admin_audit a where a.detail->>'object'=c.id order by a.created_at desc limit 30) h),'[]')
    ) into result from public.courses c join public.course_versions v on (v.course_id,v.version)=(c.id,selected_version)
      left join app_private.course_editorial e on (e.course_id,e.version)=(c.id,selected_version) where c.id=target;
  when 'preview' then
    select jsonb_build_object('title',l.outline_title,'content',b.lms_content,'markdown',b.markdown) into result
    from public.lessons l left join public.lesson_bodies b using(course_id,version,module_position,position)
    where (l.course_id,l.version,l.module_position,l.position)=(target,filters->>'version',(filters->>'module')::integer,(filters->>'lesson')::integer);
  when 'categories' then
    select coalesce(jsonb_agg(to_jsonb(k)||jsonb_build_object(
      'subjects',(select coalesce(jsonb_agg(s.name order by s.position),'[]') from public.subcategories s where s.category_id=k.id),
      'courses',(select count(*) from public.courses c where c.category_id=k.id)) order by k.position,k.id),'[]')
    into result from public.categories k;
  when 'pricing' then
    with matched as materialized (
      select p.id,p.course_id,p.offer_kind,p.offer_slug,p.premium_days,
        coalesce(v.title,o.title,concat('Premium · ',p.premium_days,' dni')) as title,
        x.id as price_id,x.amount_grosze,x.starts_at,
        (select min(y.amount_grosze) from public.prices y where y.product_id=p.id and y.starts_at<=statement_timestamp()
          and (y.ends_at is null or y.ends_at>statement_timestamp()-interval '30 days')) as minimum_30d
      from public.products p left join public.courses c on c.id=p.course_id
      left join public.course_versions v on (v.course_id,v.version)=(c.id,c.current_version)
      left join public.offers o on (o.kind,o.slug)=(p.offer_kind,p.offer_slug)
      left join public.prices x on x.product_id=p.id and x.ends_at is null
      where (term='' or strpos(lower(concat_ws(' ',p.id,v.title,o.title)),lower(term))>0)
    ), shown as (select * from matched order by title,id offset ((page_no-1)*take) limit least(take,100))
    select app_private.admin_page((select jsonb_agg(to_jsonb(shown)) from shown),(select count(*) from matched),page_no,least(take,100)) into result;
  when 'price_history' then
    perform app_private.admin_need('pricing');
    select coalesce(jsonb_agg(to_jsonb(y) order by y.starts_at desc),'[]') into result
    from (select id,amount_grosze,starts_at,ends_at from public.prices where product_id=target order by starts_at desc limit 100) y;
  when 'offers' then
    select coalesce(jsonb_agg(to_jsonb(o)||jsonb_build_object('product',p.id,'price',x.amount_grosze,
      'courses',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'title',r.title,'status',r.publication,'workflow',r.workflow) order by oc.position)
        from public.offer_courses oc join app_private.admin_course_rows() r on r.id=oc.course_id where (oc.kind,oc.offer_slug)=(o.kind,o.slug)),'[]')) order by o.position),'[]')
    into result from public.offers o join public.products p on (p.offer_kind,p.offer_slug)=(o.kind,o.slug)
      left join public.prices x on x.product_id=p.id and x.ends_at is null where o.kind::text=filters->>'kind';
  else raise exception 'admin_invalid_section' using errcode='22023';
  end case;
  return result;
end
$$;

create function app_private.admin_bump_course(target text, edition text, expected integer) returns integer
language plpgsql set search_path='' as $$
declare previous integer; next_revision integer;
begin
  perform 1 from public.course_versions v where (v.course_id,v.version)=(target,edition) for update;
  if not found then raise exception 'admin_missing'; end if;
  select e.revision into previous from app_private.course_editorial e where (e.course_id,e.version)=(target,edition);
  if coalesce(previous,0) is distinct from expected then raise exception 'admin_conflict' using errcode='PT409'; end if;
  insert into app_private.course_editorial(course_id,version,changed_by)
    values(target,edition,auth.uid())
  on conflict(course_id,version) do update set revision=app_private.course_editorial.revision+1,changed_by=auth.uid(),changed_at=clock_timestamp()
  returning revision into next_revision;
  return next_revision;
end
$$;

create function app_private.admin_text_list(value jsonb, limit_count integer, limit_length integer) returns boolean
language sql immutable set search_path='' as $$
  select case when jsonb_typeof(value)='array' then jsonb_array_length(value)<=limit_count
    and not exists(select 1 from jsonb_array_elements(value) e where jsonb_typeof(e)<>'string' or length(trim(e#>>'{}')) not between 1 and limit_length)
    else false end
$$;

create function public.admin_catalog_update(operation text, payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare target text:=payload->>'id'; edition text:=payload->>'version'; expected integer:=(payload->>'revision')::integer;
  row_course public.courses; row_edition public.course_versions; row_price public.prices; row_offer public.offers; row_category public.categories;
  current_workflow app_private.course_editorial; new_status text:=payload->>'state'; note text:=trim(coalesce(payload->>'reason',''));
  course_title text:=trim(coalesce(payload->>'title','')); subject_name text; next_id bigint; new_price integer;
  changes jsonb; detail_key text; fields jsonb; published_slots boolean; selected text[]; moment timestamptz;
begin
  if payload is null or jsonb_typeof(payload)<>'object' or octet_length(payload::text)>120000 then raise exception 'admin_invalid_data'; end if;
  perform app_private.admin_need(case
    when operation in ('publish','archive','bulk_archive','review_approve') then 'publish'
    when operation in ('price','offer') then 'pricing' else 'author' end,
    operation in ('publish','archive','bulk_archive','review_approve','price','offer'));
  if operation in ('publish','archive','bulk_archive') and not coalesce((payload->>'confirmed')::boolean,false) then raise exception 'admin_review_required'; end if;
  if operation in ('publish','archive','bulk_archive','review_approve','price','offer') and length(note) not between 8 and 600
    then raise exception 'admin_reason_required'; end if;
  case operation
  when 'create' then
    if length(course_title) not between 5 and 180 or coalesce(payload->>'slug','') !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(payload->>'slug')>100 then raise exception 'admin_invalid_data'; end if;
    subject_name:=payload->>'subject';
    select nextval('app_private.admin_course_number') into next_id;
    target:='SN-'||lpad(next_id::text,greatest(3,length(next_id::text)),'0'); edition:='0.1.0';
    insert into public.courses(id,slug,category_id,subject,status,access,current_version,position)
      values(target,payload->>'slug',payload->>'category',subject_name,'draft','paid',edition,least(next_id,2147483647)::integer);
    insert into public.course_versions(course_id,version,title,level,catalog_fields)
      values(target,edition,course_title,coalesce(payload->>'level','podstawowy'),
        '{"summary":"","description":"","goals":[],"audience":[],"prerequisites":[],"moduleCount":0,"lessonCount":0,"minutes":30,"formats":["tekst"],"cover":{"art":0,"variant":0},"tags":[],"seo":{"title":"","description":""},"certificate":false,"expertReview":false}');
    insert into public.products(id,course_id) values('course:'||target,target);
    perform app_private.admin_bump_course(target,edition,0);
  when 'bulk_archive' then
    selected:=array(select distinct x from jsonb_array_elements_text(payload->'ids') x order by x);
    if cardinality(selected) not between 1 and 30 then raise exception 'admin_invalid_data'; end if;
    for target in select unnest(selected) loop
      select * into row_course from public.courses c where c.id=target for update;
      if not found or row_course.access='public_sample' then raise exception 'admin_protected_sample'; end if;
      perform app_private.admin_bump_course(target,row_course.current_version,(payload->'revisions'->>target)::integer);
      update public.courses set archived_at=clock_timestamp() where id=target and archived_at is null;
      if found then perform app_private.admin_audit_event('course_archived',target,jsonb_build_object('reason',note)); end if;
    end loop;
    return jsonb_build_object('count',cardinality(selected));
  when 'price' then
    new_price:=(payload->>'amount')::integer;
    if new_price is null or new_price not between 0 and 100000000 then raise exception 'admin_invalid_data'; end if;
    perform 1 from public.products p where p.id=target for update;
    if not found then raise exception 'admin_missing'; end if;
    select * into row_price from public.prices x where x.product_id=target and x.ends_at is null;
    if coalesce(row_price.id,0) is distinct from (payload->>'price_id')::bigint then raise exception 'admin_conflict' using errcode='PT409'; end if;
    if row_price.amount_grosze is distinct from new_price then
      moment:=greatest(clock_timestamp(),row_price.starts_at+interval '1 microsecond');
      update public.prices set ends_at=moment where id=row_price.id;
      insert into public.prices(product_id,amount_grosze,starts_at) values(target,new_price,moment);
      changes:=jsonb_build_object('before',row_price.amount_grosze,'after',new_price,'reason',note);
    else return jsonb_build_object('id',target); end if;
  when 'category' then
    if target is null or target !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(target)>80 or length(course_title) not between 2 and 120
      or length(trim(coalesce(payload->>'short',''))) not between 2 and 80 or length(coalesce(payload->>'description',''))>1600
      or not app_private.safe_public_image(nullif(payload->>'image','')) or coalesce(payload->>'icon','') not in ('sparkles','sheet','pen','megaphone','bag','briefcase','code','chart','growth','compass')
      or not app_private.admin_text_list(payload->'subjects',50,100) then raise exception 'admin_invalid_data'; end if;
    perform pg_advisory_xact_lock(hashtextextended('admin-category:'||target,0));
    select * into row_category from public.categories k where k.id=target for update;
    if coalesce(row_category.admin_revision,0) is distinct from expected then raise exception 'admin_conflict' using errcode='PT409'; end if;
    if coalesce(row_category.visible,false) is distinct from coalesce((payload->>'visible')::boolean,false)
      then perform app_private.admin_need('publish',true); if length(note) not between 8 and 600 then raise exception 'admin_reason_required'; end if;
    end if;
    insert into public.categories(id,name,short,description,color,tint,icon,position,visible,image,seo)
      values(target,course_title,payload->>'short',coalesce(payload->>'description',''),payload->>'color',payload->>'tint',
        payload->>'icon',(payload->>'position')::integer,(payload->>'visible')::boolean,nullif(payload->>'image',''),
        jsonb_build_object('title',left(payload->>'seo_title',180),'description',left(payload->>'seo_description',400)))
    on conflict(id) do update set name=excluded.name,short=excluded.short,description=excluded.description,color=excluded.color,tint=excluded.tint,icon=excluded.icon,
      position=excluded.position,visible=excluded.visible,image=excluded.image,seo=excluded.seo,admin_revision=public.categories.admin_revision+1;
    delete from public.subcategories s where s.category_id=target and not (payload->'subjects' ? s.name)
      and not exists(select 1 from public.courses c where (c.category_id,c.subject)=(s.category_id,s.name));
    insert into public.subcategories(category_id,name,position)
      select target,x,min(ord)::integer from jsonb_array_elements_text(payload->'subjects') with ordinality as a(x,ord) group by x
    on conflict(category_id,name) do update set position=excluded.position;
  when 'offer' then
    select * into row_offer from public.offers o where o.kind::text=payload->>'kind' and o.slug=target for update;
    if not found then raise exception 'admin_missing'; end if;
    if row_offer.admin_revision is distinct from expected then raise exception 'admin_conflict' using errcode='PT409'; end if;
    if length(course_title) not between 5 and 180 or length(coalesce(payload->>'description',''))>6000
      or not app_private.safe_public_image(nullif(payload->>'image','')) or not app_private.admin_text_list(payload->'courses',60,25)
      or not app_private.admin_text_list(payload->'skills',30,180) then raise exception 'admin_invalid_data'; end if;
    if exists(select 1 from jsonb_array_elements_text(payload->'courses') x left join public.courses c on c.id=x where c.id is null) then raise exception 'admin_invalid_data'; end if;
    update public.offers set title=course_title, description=coalesce(payload->>'description',''),image=nullif(payload->>'image',''),
      skills=array(select jsonb_array_elements_text(payload->'skills')),admin_revision=admin_revision+1,
      seo=jsonb_build_object('title',left(payload->>'seo_title',180),'description',left(payload->>'seo_description',400))
      where (kind,slug)=(row_offer.kind,target);
    delete from public.offer_courses where (kind,offer_slug)=(row_offer.kind,target);
    insert into public.offer_courses(kind,offer_slug,course_id,position)
      select row_offer.kind,target,x,min(ord)::integer from jsonb_array_elements_text(payload->'courses') with ordinality as a(x,ord) group by x;
  when 'copy_version' then
    select * into row_course from public.courses c where c.id=target for update;
    if not found or coalesce(payload->>'new_version','') !~ '^[0-9]{1,6}\.[0-9]{1,6}\.[0-9]{1,6}$' then raise exception 'admin_invalid_data'; end if;
    perform app_private.admin_bump_course(target,edition,expected);
    insert into public.course_versions(course_id,version,title,level,catalog_fields)
      select v.course_id,payload->>'new_version',v.title,v.level,v.catalog_fields from public.course_versions v where (v.course_id,v.version)=(target,edition);
    insert into public.modules select m.course_id,payload->>'new_version',m.position,m.outline_title from public.modules m where (m.course_id,m.version)=(target,edition);
    insert into public.lessons(course_id,version,module_position,position,outline_title,lms_slug,required,minutes,format)
      select l.course_id,payload->>'new_version',l.module_position,l.position,l.outline_title,l.lms_slug,l.required,l.minutes,l.format
      from public.lessons l where (l.course_id,l.version)=(target,edition);
    insert into public.lesson_bodies(course_id,version,module_position,position,markdown,lms_content)
      select b.course_id,payload->>'new_version',b.module_position,b.position,b.markdown,b.lms_content from public.lesson_bodies b where (b.course_id,b.version)=(target,edition);
    edition:=payload->>'new_version'; perform app_private.admin_bump_course(target,edition,0);
  when 'edit','module','lesson','review','review_approve','publish','archive' then
    select * into row_course from public.courses c where c.id=target for update;
    if not found then raise exception 'admin_missing'; end if;
    select * into row_edition from public.course_versions v where (v.course_id,v.version)=(target,edition);
    if not found then raise exception 'admin_missing'; end if;
    select * into current_workflow from app_private.course_editorial e where (e.course_id,e.version)=(target,edition);
    perform app_private.admin_bump_course(target,edition,expected);
    if operation in ('edit','module','lesson') then
      if row_course.status='published' and row_course.current_version=edition then raise exception 'admin_create_version'; end if;
      update app_private.course_editorial set workflow='preparing',review='{}',reviewer=null,reviewed_at=null where (course_id,version)=(target,edition);
    end if;
    case operation
    when 'edit' then
      if not exists(select 1 from public.subcategories x where (x.category_id,x.name)=(payload->>'category',payload->>'subject'))
        or coalesce(payload->>'access','') not in ('paid','account_free') then raise exception 'admin_invalid_data'; end if;
      if length(course_title) not between 5 and 180 or coalesce(payload->>'summary','')='' or length(payload->>'summary')>500
        or coalesce(payload->>'description','')='' or length(payload->>'description')>15000
        or not app_private.admin_text_list(payload->'goals',40,300) or not app_private.admin_text_list(payload->'audience',40,300)
        or not app_private.admin_text_list(payload->'prerequisites',40,300) or not app_private.admin_text_list(payload->'tags',30,100)
        or not app_private.admin_text_list(payload->'formats',7,20)
        or exists(select 1 from jsonb_array_elements_text(payload->'formats') f where f not in ('tekst','wideo','pdf','cwiczenia','quiz','pliki','audio'))
        or (nullif(payload->>'cover','') is not null and (length(payload->>'cover')>120 or payload->>'cover' !~ '^[a-z0-9]+(-[a-z0-9]+)*$'))
        or coalesce((payload->>'minutes')::integer,0) not between 1 and 30000 then raise exception 'admin_invalid_data'; end if;
      if row_course.current_version=edition then
        update public.courses set category_id=payload->>'category',subject=payload->>'subject',
          access=case when row_course.access='public_sample' then row_course.access else (payload->>'access')::public.course_access end
          where id=target;
      end if;
      fields:=jsonb_build_object('summary',payload->>'summary','description',payload->>'description','goals',payload->'goals','audience',payload->'audience',
        'prerequisites',payload->'prerequisites','formats',payload->'formats','tags',payload->'tags','minutes',(payload->>'minutes')::integer,
        'certificate',coalesce((payload->>'certificate')::boolean,false),'expertReview',
        coalesce((row_edition.catalog_fields->>'expertReview')::boolean,false) or coalesce((payload->>'expert')::boolean,false),
        'seo',jsonb_build_object('title',left(payload->>'seo_title',180),'description',left(payload->>'seo_description',400)),
        'draftCategory',payload->>'category','draftSubject',payload->>'subject','draftAccess',payload->>'access',
        'cover',jsonb_strip_nulls((coalesce(row_edition.catalog_fields->'cover','{"art":0,"variant":0}')-'asset')||jsonb_build_object('asset',nullif(payload->>'cover',''))));
      update public.course_versions set title=course_title,level=payload->>'level',catalog_fields=catalog_fields||fields where (course_id,version)=(target,edition);
    when 'module' then
      if length(course_title) not between 2 and 180 or coalesce((payload->>'position')::integer,0) not between 1 and 100 then raise exception 'admin_invalid_data'; end if;
      insert into public.modules(course_id,version,position,outline_title) values(target,edition,(payload->>'position')::integer,course_title)
        on conflict(course_id,version,position) do update set outline_title=excluded.outline_title;
    when 'lesson' then
      if length(course_title) not between 2 and 180 or coalesce((payload->>'position')::integer,0) not between 1 and 120
        or coalesce(payload->>'slug','') !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then raise exception 'admin_invalid_data'; end if;
      published_slots:=coalesce((payload->>'enabled')::boolean,false);
      insert into public.lessons(course_id,version,module_position,position,outline_title,lms_slug,lms_published,required,minutes,format)
        values(target,edition,(payload->>'module')::integer,(payload->>'position')::integer,course_title,payload->>'slug',
          published_slots,(payload->>'required')::boolean,(payload->>'minutes')::integer,payload->>'format')
        on conflict(course_id,version,module_position,position) do update
        set outline_title=excluded.outline_title,lms_slug=excluded.lms_slug,lms_published=excluded.lms_published,required=excluded.required,minutes=excluded.minutes,format=excluded.format;
    when 'review' then
      if new_status not in ('preparing','review','changes') or new_status is null then raise exception 'admin_invalid_data'; end if;
      if new_status='changes' then perform app_private.admin_need('publish'); end if;
      update app_private.course_editorial set workflow=new_status,review='{}',reviewer=null,reviewed_at=null where (course_id,version)=(target,edition);
    when 'review_approve' then
      if current_workflow.workflow is distinct from 'review' or current_workflow.changed_by=auth.uid()
        or not (coalesce(payload->'checks','{}') @> '{"design":true,"illustrations":true,"practice":true,"solutions":true,"technical":true,"substantive":true,"rights":true}')
        or (coalesce(row_edition.catalog_fields->>'expertReview','false')='true' and (not (payload->'checks' @> '{"expert":true}')
          or not exists(select 1 from app_private.admin_expert_reviewers r where r.user_id=auth.uid())))
        then raise exception 'admin_review_required'; end if;
      update app_private.course_editorial set workflow='approved',review=payload->'checks',reviewer=auth.uid(),reviewed_at=clock_timestamp() where (course_id,version)=(target,edition);
    when 'publish' then
      if not app_private.admin_course_gate(target,edition,coalesce((row_edition.catalog_fields->>'draftAccess')::public.course_access,row_course.access)) then raise exception 'admin_publication_incomplete'; end if;
      update public.course_versions set lms_enabled=true,catalog_fields=catalog_fields||jsonb_build_object(
        'moduleCount',(select count(*) from public.modules m where (m.course_id,m.version)=(target,edition)),
        'lessonCount',(select count(*) from public.lessons l where (l.course_id,l.version)=(target,edition) and l.lms_published))
        where (course_id,version)=(target,edition);
      update public.courses set status='published',published_at=coalesce(published_at,(clock_timestamp() at time zone 'Europe/Warsaw')::date),
        archived_at=null,current_version=edition,category_id=coalesce(row_edition.catalog_fields->>'draftCategory',row_course.category_id),
        subject=coalesce(row_edition.catalog_fields->>'draftSubject',row_course.subject),access=coalesce((row_edition.catalog_fields->>'draftAccess')::public.course_access,row_course.access) where id=target;
    when 'archive' then
      if row_course.access='public_sample' or row_course.current_version<>edition then raise exception 'admin_protected_sample'; end if;
      update public.courses set archived_at=coalesce(archived_at,clock_timestamp()) where id=target;
    end case;
  else raise exception 'admin_invalid_operation' using errcode='22023';
  end case;
  detail_key:=case operation when 'price' then 'price_changed' when 'publish' then 'course_published' when 'archive' then 'course_archived'
    when 'category' then 'category_saved' when 'offer' then 'offer_saved' else 'course_'||operation end;
  perform app_private.admin_audit_event(detail_key,target,coalesce(changes,jsonb_strip_nulls(jsonb_build_object('version',edition,'reason',nullif(note,'')))));
  return jsonb_build_object('id',target,'version',edition);
end
$$;

revoke all on function app_private.admin_course_rows(),app_private.admin_bump_course(text,text,integer),app_private.admin_text_list(jsonb,integer,integer),
  public.admin_catalog(text,jsonb),public.admin_catalog_update(text,jsonb) from public,anon,authenticated;
grant execute on function public.admin_catalog(text,jsonb),public.admin_catalog_update(text,jsonb) to authenticated;
