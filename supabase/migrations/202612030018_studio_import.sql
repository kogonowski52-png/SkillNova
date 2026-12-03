create function app_private.studio_install_course(j app_private.studio_jobs,plan jsonb) returns jsonb language plpgsql set search_path='' as $$
declare c public.courses; target text:=j.course_id; edition text:=j.version; meta jsonb:=plan->'metadata'; lesson jsonb; asset jsonb; src jsonb;
  module_record record; l public.lessons; a app_private.studio_assets; bank jsonb; q jsonb; exam jsonb; cert jsonb:=plan#>'{assessments,certificate}';
  bank_id uuid; question_id uuid; product text; position_count integer; course_now integer; operator_role public.account_role; updated integer;
begin
  if jsonb_typeof(plan)<>'object' or octet_length(plan::text)>8388608 or plan->>'digest' is distinct from j.digest
    or (plan#>>'{manifest,courseId}',plan#>>'{manifest,version}',plan#>>'{manifest,slug}',plan#>>'{manifest,packageId}')
       is distinct from (target,edition,j.course_slug,j.package_id::text)
  then raise exception 'studio_stale_package'; end if;
  select r.role into operator_role from public.user_roles r join auth.users u on u.id=r.user_id
    where r.user_id=j.owner_id and u.email_confirmed_at is not null
      and not exists(select 1 from app_private.account_suspensions s where s.user_id=r.user_id);
  if operator_role is null or operator_role not in ('admin','superadmin') then raise exception 'admin_forbidden' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('studio-package:'||target,0));
  select * into c from public.courses where id=target for update;
  if c.id is not null and (c.slug is distinct from j.course_slug or c.current_version is distinct from j.source_version) then raise exception 'studio_stale_package'; end if;
  select v.studio_revision into course_now from public.course_versions v where (v.course_id,v.version)=(target,edition);
  if course_now is distinct from j.expected then raise exception 'studio_stale_package'; end if;
  if c.id is null then
    if j.source_version is not null or exists(select 1 from public.courses where slug=j.course_slug) then raise exception 'studio_stale_package'; end if;
    insert into public.courses(id,slug,category_id,subject,status,access,current_version,position)
      values(target,j.course_slug,meta->>'category',meta->>'subject','draft','paid',edition,
        least(substring(target from 4)::bigint,2147483647)::integer);
    product:='course:'||target;
    insert into public.products(id,course_id) values(product,target);
    if meta ? 'plannedPrice' then insert into public.prices(product_id,amount_grosze) values(product,(meta->>'plannedPrice')::integer); end if;
    perform setval('app_private.admin_course_number',greatest((select last_value from app_private.admin_course_number),substring(target from 4)::bigint),true);
  end if;
  if course_now is null then
    if c.id is null then
      insert into public.course_versions(course_id,version,title,level,catalog_fields,lms_enabled)
        values(target,edition,meta->>'title',meta->>'level',(meta-array['title','level','subject','category','plannedPrice'])||jsonb_build_object(
          'moduleCount',jsonb_array_length(plan->'modules'),'lessonCount',jsonb_array_length(plan->'lessons')),true);
    else
      -- Existing offer fields are carried forward. The package supplies the new learning program.
      insert into public.course_versions(course_id,version,title,level,catalog_fields,lms_enabled)
        select v.course_id,edition,v.title,v.level,v.catalog_fields||jsonb_build_object('moduleCount',jsonb_array_length(plan->'modules'),
          'lessonCount',jsonb_array_length(plan->'lessons')),true from public.course_versions v where (v.course_id,v.version)=(target,c.current_version);
    end if;
  else
    perform app_private.studio_lock_draft(target,edition);
    if exists(select 1 from app_private.assessments x where (x.course_id,x.course_version)=(target,edition)) then raise exception 'studio_stale_package'; end if;
  end if;
  if jsonb_typeof(plan->'modules') is distinct from 'array' or jsonb_array_length(plan->'modules') not between 1 and 100
    or jsonb_typeof(plan->'lessons') is distinct from 'array' or jsonb_array_length(plan->'lessons') not between 1 and 500 then raise exception 'admin_invalid_data'; end if;
  for module_record in select value,ordinality from jsonb_array_elements_text(plan->'modules') with ordinality
  loop
    insert into public.modules(course_id,version,position,outline_title,studio_order)
      values(target,edition,module_record.ordinality,module_record.value,module_record.ordinality)
      on conflict(course_id,version,position) do update set outline_title=excluded.outline_title,studio_order=excluded.studio_order;
  end loop;
  for lesson in select jsonb_array_elements(plan->'lessons') loop
    if not app_private.studio_document_valid(lesson->'body') then raise exception 'studio_invalid_document'; end if;
    select * into l from public.lessons x where (x.course_id,x.version,x.module_position,x.position)=(target,edition,(lesson->>'module')::integer,(lesson->>'position')::integer);
    if found and l.lms_slug is not null and l.lms_slug is distinct from lesson->>'slug' then raise exception 'studio_stale_package'; end if;
    if found and exists(select 1 from public.lesson_bodies b where (b.course_id,b.version,b.module_position,b.position)=(l.course_id,l.version,l.module_position,l.position) and b.lms_content is not null) then
      insert into app_private.studio_lesson_history(course_id,version,module_position,position,revision,content,title,minutes,required,format,actor)
        select l.course_id,l.version,l.module_position,l.position,l.studio_revision,b.lms_content,l.outline_title,l.minutes,l.required,l.format,null
        from public.lesson_bodies b where (b.course_id,b.version,b.module_position,b.position)=(l.course_id,l.version,l.module_position,l.position)
        on conflict do nothing;
    end if;
    insert into public.lessons(course_id,version,module_position,position,outline_title,lms_slug,lms_published,required,minutes,format,studio_order,studio_revision)
      values(target,edition,(lesson->>'module')::integer,(lesson->>'position')::integer,lesson->>'title',lesson->>'slug',true,
        (lesson->>'required')::boolean,(lesson->>'minutes')::smallint,lesson->>'format',(lesson->>'position')::integer,1)
      on conflict(course_id,version,module_position,position) do update set outline_title=excluded.outline_title,lms_slug=excluded.lms_slug,
        lms_published=true,required=excluded.required,minutes=excluded.minutes,format=excluded.format,
        studio_order=excluded.studio_order,studio_revision=public.lessons.studio_revision+1 returning * into l;
    insert into public.lesson_bodies(course_id,version,module_position,position,markdown,lms_content)
      values(target,edition,l.module_position,l.position,'',lesson->'body')
      on conflict(course_id,version,module_position,position) do update set lms_content=excluded.lms_content;
    insert into app_private.studio_lesson_history(course_id,version,module_position,position,revision,content,title,minutes,required,format,actor)
      values(target,edition,l.module_position,l.position,l.studio_revision,lesson->'body',l.outline_title,l.minutes,l.required,l.format,j.owner_id);
  end loop;
  if (select count(*) from public.lessons x where (x.course_id,x.version)=(target,edition))<>jsonb_array_length(plan->'lessons')
    or (select count(*) from public.modules x where (x.course_id,x.version)=(target,edition))<>jsonb_array_length(plan->'modules') then
    raise exception 'studio_stale_package'; end if;
  for asset in select jsonb_array_elements(plan->'assets') loop
    select * into a from app_private.studio_assets s where (s.job,s.code,s.digest)=(j.id,asset->>'code',asset->>'sha256') and s.verified
      and exists(select 1 from storage.objects o where o.bucket_id='kursavio-private-materials' and o.name=s.key);
    if not found then raise exception 'studio_missing_asset'; end if;
    select * into l from public.lessons x where (x.course_id,x.version,x.lms_slug)=(target,edition,asset->>'lesson');
    if not found then raise exception 'studio_missing_asset'; end if;
    insert into public.materials(id,course_id,version,module_position,lesson_position,kind,object_key,published,display_name,description,file_version,content_type,byte_size)
      values(a.id,target,edition,l.module_position,l.position,asset->>'kind',a.key,false,asset->>'title',asset->>'description',asset->>'fileVersion',a.mime,a.bytes);
    insert into app_private.studio_material_rights(material,author,license,source_code,sha256)
      values(a.id,asset->>'author',asset->>'license',asset->>'source',a.digest);
  end loop;
  for lesson in select jsonb_array_elements(plan->'lessons') loop
    if not app_private.studio_document_links(lesson->'body',target,edition,(lesson->>'module')::integer,(lesson->>'position')::integer) then raise exception 'studio_missing_asset'; end if;
  end loop;
  for src in select jsonb_array_elements(plan->'sources') loop
    insert into app_private.studio_sources(course_id,version,code,title,publisher,url,kind,accessed,checked,software,license,lesson_slugs)
      values(target,edition,src->>'code',src->>'title',src->>'publisher',src->>'url',src->>'kind',nullif(src->>'accessed','')::date,nullif(src->>'checked','')::date,
        src->>'software',src->>'license',array(select jsonb_array_elements_text(src->'lessons')))
      on conflict(course_id,version,code) do update set title=excluded.title,publisher=excluded.publisher,url=excluded.url,kind=excluded.kind,
        accessed=excluded.accessed,checked=excluded.checked,software=excluded.software,license=excluded.license,lesson_slugs=excluded.lesson_slugs;
  end loop;
  for bank in select jsonb_array_elements(plan#>'{assessments,banks}') loop
    insert into app_private.question_banks(course_id,course_version,title) values(target,edition,bank->>'title') returning id into bank_id;
    for q in select jsonb_array_elements(bank->'questions') loop
      if not app_private.admin_assessment_json(q) then raise exception 'admin_invalid_data'; end if;
      insert into app_private.question_items(bank_id,code,module_position,topic,objective)
        values(bank_id,q->>'code',(q->>'module')::integer,q->>'topic',q->>'objective') returning id into question_id;
      insert into app_private.question_editions(question_id,edition,kind,difficulty,points,prompt,content,choices,correct,normalizing,explanation,source,quality,published,admin_author)
        values(question_id,(q->>'edition')::smallint,q->>'kind',(q->>'difficulty')::smallint,(q->>'points')::smallint,q->>'prompt',q->'data',q->'choices',
          q->'correct',coalesce(q->'normalization','{}'),q->>'explanation',q->>'source',case when q->>'quality' in ('expert-pending','expert-approved') then 'expert-pending' else 'draft' end,false,j.owner_id);
    end loop;
    for exam in select jsonb_array_elements(bank->'exams') loop
      insert into app_private.assessments(course_id,course_version,bank_id,slug,edition,current,kind,title,summary,module_position,lesson_position,question_count,pass_percent,
        time_minutes,max_attempts,cooldown_minutes,difficulties,module_minimums,requires_lessons,required_quiz,reveal_answers,grants_certificate)
      values(target,edition,bank_id,exam->>'slug',1,false,exam->>'kind',exam->>'title',exam->>'summary',
        (exam->>'module')::integer,(select x.position from public.lessons x where (x.course_id,x.version,x.lms_slug)=(target,edition,exam->>'lesson')),
        (exam->>'count')::smallint,(exam->>'pass')::smallint,(exam->>'minutes')::smallint,(exam->>'attempts')::smallint,(exam->>'cooldown')::integer,
        array(select y::smallint from jsonb_array_elements_text(exam->'difficulties') y),coalesce(exam->'minimums','{}'),
        (exam->>'requiresLessons')::boolean,(exam->>'requiredQuiz')::boolean,(exam->>'reveal')::boolean,(exam->>'certificate')::boolean);
    end loop;
  end loop;
  if cert is not null then
    insert into app_private.certificate_programs(course_id,course_version,template_id,competencies,estimated_minutes)
      values(target,edition,'course-v1',array(select jsonb_array_elements_text(cert->'competencies')),(cert->>'estimated')::integer)
      on conflict(course_id,course_version) do update set competencies=excluded.competencies,estimated_minutes=excluded.estimated_minutes;
  end if;
  updated:=app_private.studio_touch(target,edition);
  update app_private.course_editorial set changed_by=j.owner_id where (course_id,version)=(target,edition);
  insert into public.admin_audit(actor_id,action,detail) values(j.owner_id,'studio_import_committed',jsonb_build_object('object',target,'job',j.id,'version',edition,'package',j.package_id));
  return jsonb_build_object('course',target,'version',edition,'revision',updated);
end $$;

create function public.studio_worker(operation text,payload jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare j app_private.studio_jobs; a app_private.studio_assets; target uuid:=nullif(payload->>'job','')::uuid; result jsonb;
begin
  if not app_private.is_studio_worker() then raise exception 'admin_forbidden' using errcode='42501'; end if;
  if jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>8500000 then raise exception 'admin_invalid_data'; end if;
  if operation in ('claim','heartbeat') then
    update app_private.studio_workers w set last_seen=clock_timestamp()
      where w.user_id=auth.uid() and (w.last_seen is null or w.last_seen<statement_timestamp()-interval '12 seconds');
  end if;
  if operation='claim' then
    perform pg_advisory_xact_lock(hashtextextended('studio-worker-dispatch',0));
    if (select count(*) from app_private.studio_jobs where state='running' and lease_until>statement_timestamp())>=2 then return null; end if;
    update app_private.studio_jobs x set state='failed',error='Przekroczono limit prób po utracie dzierżawy.',lease=null,lease_until=null,changed_at=clock_timestamp()
      where x.attempts>=12 and x.state='running' and x.lease_until<=statement_timestamp();
    select * into j from app_private.studio_jobs x where x.attempts<12 and (x.state='queued' or (x.state='running' and x.lease_until<=statement_timestamp()))
      order by x.created_at,x.id limit 1 for update skip locked;
    if not found then return null; end if;
    update app_private.studio_jobs set state='running',attempts=attempts+1,changed_at=clock_timestamp(),lease=gen_random_uuid(),worker=auth.uid(),
      lease_until=clock_timestamp()+interval '5 minutes' where id=j.id returning * into j;
    return to_jsonb(j)||jsonb_build_object('key',case when j.kind='import' then j.owner_id::text||'/'||j.id::text||'.zip' end);
  elsif operation='cleanup' then
    return jsonb_build_object(
      'archives',coalesce((select jsonb_agg(o.name) from (
        select expired_job.owner_id::text||'/'||expired_job.id::text||'.zip' name from app_private.studio_jobs expired_job where expired_job.kind='import' and expired_job.state in ('done','cancelled')
        and expired_job.changed_at<statement_timestamp()-interval '1 hour' and exists(
          select 1 from storage.objects x where x.bucket_id='kursavio-studio-inbox' and x.name=expired_job.owner_id::text||'/'||expired_job.id::text||'.zip') limit 40) o),'[]'),
      'assets',coalesce((select jsonb_agg(o.key) from (
        select unused_asset.key from app_private.studio_assets unused_asset join app_private.studio_jobs expired_job on expired_job.id=unused_asset.job where expired_job.state in ('cancelled','failed')
        and expired_job.changed_at<statement_timestamp()-interval '24 hours' and not exists(select 1 from public.materials m where m.object_key=unused_asset.key)
        and exists(select 1 from storage.objects x where x.bucket_id='kursavio-private-materials' and x.name=unused_asset.key) limit 40) o),'[]'));
  end if;
  select * into j from app_private.studio_jobs x where x.id=target and x.state='running' and x.worker=auth.uid() and x.lease=(payload->>'lease')::uuid
    and x.lease_until>statement_timestamp() for update;
  if not found then raise exception 'studio_job_lease'; end if;
  case operation
  when 'heartbeat' then
    update app_private.studio_jobs set lease_until=clock_timestamp()+interval '5 minutes',changed_at=clock_timestamp() where id=target;
  when 'book_asset' then
    if j.kind<>'handbook' then raise exception 'admin_invalid_operation'; end if;
    select * into a from app_private.studio_assets where job=target and code='handbook';
    if found then
      if not exists(select 1 from storage.objects o where o.bucket_id='kursavio-private-materials' and o.name=a.key) then
        delete from app_private.studio_assets where id=a.id;
        return null;
      end if;
      return to_jsonb(a);
    end if;
    return null;
  when 'reserve' then
    if j.kind='handbook' and (payload->>'code' is distinct from 'handbook' or payload->>'extension' is distinct from 'pdf') then raise exception 'admin_invalid_data'; end if;
    if (select count(*) from app_private.studio_assets where job=target)>=400 and not exists(
      select 1 from app_private.studio_assets where job=target and code=payload->>'code') then raise exception 'admin_invalid_data'; end if;
    a:=app_private.studio_worker_asset(target,payload->>'code',payload->>'extension',(payload->>'bytes')::integer,payload->>'digest');
    return to_jsonb(a);
  when 'verify' then
    select * into a from app_private.studio_assets where job=target and code=payload->>'code' for update;
    if not found or not app_private.studio_check_asset(a,payload->>'proof') then raise exception 'studio_missing_asset'; end if;
    update app_private.studio_assets set verified=true where id=a.id;
  when 'done' then
    if j.kind='import' then
      result:=app_private.studio_install_course(j,payload->'plan');
    else
      select * into a from app_private.studio_assets where job=target and code='handbook' and verified;
      if not found then raise exception 'studio_missing_asset'; end if;
      result:=jsonb_build_object('output',app_private.studio_install_book(j,a),'pages',(payload->>'pages')::integer);
    end if;
    update app_private.studio_jobs set state='done',snapshot=case when kind='handbook' then '{}'::jsonb else null end,
      output=(result->>'output')::uuid,report=report||result,changed_at=clock_timestamp(),lease=null,lease_until=null where id=target;
  when 'fail' then
    update app_private.studio_jobs set state='failed',error=left(payload->>'error',800),changed_at=clock_timestamp(),lease=null,lease_until=null where id=target;
  else raise exception 'admin_invalid_operation';
  end case;
  return coalesce(result,jsonb_build_object('id',target));
end $$;

create function public.studio_snapshot_image(object_key text) returns boolean language sql stable security definer set search_path='' as $$
  select app_private.is_studio_worker() and exists(
    select 1 from app_private.studio_jobs j
    cross join lateral jsonb_array_elements(j.snapshot->'modules') m
    cross join lateral jsonb_array_elements(m->'lessons') l
    cross join lateral jsonb_array_elements(l->'images') x
    where j.kind='handbook' and j.worker=auth.uid() and j.state='running' and j.lease_until>statement_timestamp() and x->>'key'=$1)
$$;
create policy studio_book_image on storage.objects for select to authenticated
  using(bucket_id='kursavio-private-materials' and public.studio_snapshot_image(name));

revoke all on function app_private.studio_install_course(app_private.studio_jobs,jsonb),public.studio_worker(text,jsonb),public.studio_snapshot_image(text) from public,anon,authenticated;
grant execute on function public.studio_worker(text,jsonb),public.studio_snapshot_image(text) to authenticated;
