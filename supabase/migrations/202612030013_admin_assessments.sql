alter table app_private.question_editions add column admin_revision integer not null default 1,add column admin_author uuid references auth.users on delete set null;
alter table app_private.assessments add column admin_revision integer not null default 1;
create index stage5_attempt_assessment on app_private.exam_attempts(assessment_id,started_at desc);
create index stage5_audit_object on public.admin_audit((detail->>'object'),created_at desc);

create function app_private.admin_assessment_json(data jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare k text:=data->>'kind'; choices jsonb:=data->'choices'; key_data jsonb:=data->'correct'; ids text[];
  answers text[]; choice_count integer; ctx jsonb:=data#>'{data,context}'; field text;
begin
  if data is null or jsonb_typeof(data)<>'object' or k not in ('single','multiple','boolean','fill','match','order')
    or not app_private.allowed_question_data(data->'data') or jsonb_typeof(choices) is distinct from 'array'
    or not app_private.allowed_question_choices(choices) or jsonb_array_length(choices)>12 then return false; end if;
  select array_agg(x->>'id'),count(distinct lower(trim(x->>'text'))) into ids,choice_count from jsonb_array_elements(choices) x;
  if choice_count<>jsonb_array_length(choices) or choice_count<>(select count(distinct x) from unnest(ids) x)
    or exists(select 1 from jsonb_array_elements(choices) x where x->>'id' !~ '^[a-z0-9-]{1,30}$' or length(trim(x->>'text')) not between 1 and 240)
    then return false; end if;
  if k='fill' then
    if choice_count<>0 or not app_private.admin_text_list(key_data,12,240) or jsonb_array_length(key_data)=0 then return false; end if;
    if (select count(distinct normalize(case when coalesce((data#>>'{normalization,caseSensitive}')::boolean,false)
       then clean else lower(clean) end)) from (select trim(case when coalesce((data#>>'{normalization,collapseSpaces}')::boolean,true)
       then regexp_replace(x,'[[:space:]]+',' ','g') else x end) clean from jsonb_array_elements_text(key_data) x) candidate)<>jsonb_array_length(key_data) then return false; end if;
  elsif k in ('single','boolean') then
    if choice_count<2 or jsonb_typeof(key_data) is distinct from 'string' or not ((key_data#>>'{}')=any(ids)) then return false; end if;
    if k='boolean' and (choice_count<>2 or not (ids @> array['true','false'])) then return false; end if;
  else
    if choice_count<2 or not app_private.admin_text_list(key_data,12,30) or jsonb_array_length(key_data)=0 then return false; end if;
    answers:=array(select jsonb_array_elements_text(key_data));
    if not answers<@ids or cardinality(answers)<>(select count(distinct x) from unnest(answers) x)
      or (k in ('match','order') and cardinality(answers)<>choice_count) then return false; end if;
  end if;
  if k='match' then
    if not app_private.admin_text_list(data#>'{data,left}',12,240) or jsonb_array_length(data#>'{data,left}')<>choice_count
      or (select count(distinct x) from jsonb_array_elements_text(data#>'{data,left}') x)<>choice_count then return false; end if;
  elsif (data->'data') ? 'left' then return false;
  end if;
  case ctx->>'kind'
    when 'image' then if not app_private.safe_public_image(ctx->>'source') or coalesce(ctx->>'source','')='' or coalesce(ctx->>'alt','')='' or coalesce(ctx->>'caption','')='' then return false; end if;
    when 'table' then
      if not app_private.admin_text_list(ctx->'columns',8,240) or jsonb_array_length(ctx->'columns')<2 or coalesce(ctx->>'caption','')=''
        or jsonb_typeof(ctx->'rows') is distinct from 'array' or jsonb_array_length(ctx->'rows') not between 1 and 20
        or exists(select 1 from jsonb_array_elements(ctx->'rows') x where not app_private.admin_text_list(x,8,240) or jsonb_array_length(x)<>jsonb_array_length(ctx->'columns')) then return false; end if;
    when 'scenario' then if coalesce(ctx->>'title','')='' or coalesce(ctx->>'text','')='' then return false; end if;
    when 'code' then if coalesce(ctx->>'language','')='' or coalesce(ctx->>'text','')='' then return false; end if;
    when 'formula' then if coalesce(ctx->>'text','')='' then return false; end if;
    else null;
  end case;
  if data ? 'normalization' and (jsonb_typeof(data->'normalization') is distinct from 'object' or exists(
    select 1 from jsonb_each(data->'normalization') e where e.key not in ('caseSensitive','collapseSpaces') or jsonb_typeof(e.value)<>'boolean')) then return false; end if;
  if data ? 'source' and (coalesce(data->>'source','') !~ '^https://[^[:space:]]+$' or length(data->>'source')>1000) then return false; end if;
  foreach field in array array['topic','objective','prompt','explanation'] loop
    if length(trim(coalesce(data->>field,''))) not between 1 and (case when field in ('topic','objective') then 240 else 4000 end) then return false; end if;
  end loop;
  return true;
exception when data_exception then return false;
end
$$;

create function public.admin_assessments(section text,filters jsonb default '{}') returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb; target uuid:=(nullif(filters->>'id',''))::uuid; term text:=left(trim(coalesce(filters->>'q','')),120); take integer:=least(60,greatest(1,coalesce((filters->>'size')::integer,25)));
  page_no integer:=least(10000,greatest(1,coalesce((filters->>'page')::integer,1)));
begin
  perform app_private.admin_need('questions',section='answer_key');
  case section
  when 'banks' then
    with filtered as materialized (
      select b.*,v.title as course_title from app_private.question_banks b join public.course_versions v on (v.course_id,v.version)=(b.course_id,b.course_version)
      where term='' or strpos(lower(concat_ws(' ',b.title,v.title,b.course_id)),lower(term))>0
    ), shown as (select f.*,(select count(*) from app_private.question_items i where i.bank_id=f.id) as count from filtered f order by course_title,title,id offset((page_no-1)*take) limit take)
    select app_private.admin_page((select jsonb_agg(to_jsonb(shown)) from shown),(select count(*) from filtered),page_no,take) into result;
  when 'bank' then
    with filtered as materialized (
      select i.id,i.code,i.topic,i.objective,i.module_position,q.edition,q.kind,q.difficulty,q.points,q.prompt,q.published,q.quality,q.admin_revision
      from app_private.question_items i join lateral (select * from app_private.question_editions x where x.question_id=i.id order by x.edition desc limit 1) q on true
      where i.bank_id=target and (term='' or strpos(lower(concat_ws(' ',i.code,i.topic,q.prompt)),lower(term))>0)
      and (nullif(filters->>'kind','') is null or q.kind=filters->>'kind') and (nullif(filters->>'quality','') is null or q.quality=filters->>'quality')
    ), shown as (select * from filtered order by code,id offset((page_no-1)*take) limit take)
    select app_private.admin_page((select jsonb_agg(to_jsonb(shown)) from shown),(select count(*) from filtered),page_no,take)
      ||jsonb_build_object('bank',(select to_jsonb(b) from app_private.question_banks b where b.id=target)) into result;
  when 'question','answer_key' then
    select jsonb_build_object('id',i.id,'bank',i.bank_id,'revision',q.admin_revision,'question',jsonb_strip_nulls(jsonb_build_object(
      'code',i.code,'edition',q.edition,'module',i.module_position,'topic',i.topic,'objective',i.objective,'difficulty',q.difficulty,'points',q.points,
      'kind',q.kind,'prompt',q.prompt,'data',q.content,'choices',q.choices,
      'correct',case when section='answer_key' then q.correct end,
      'explanation',case when section='answer_key' then q.explanation end,
      'normalization',case when section='answer_key' then q.normalizing end,
      'source',q.source,'quality',q.quality,'published',q.published))) into result
    from app_private.question_items i join lateral (select * from app_private.question_editions x
      where x.question_id=i.id and (nullif(filters->>'edition','') is null or x.edition=(filters->>'edition')::integer)
      order by x.edition desc limit 1) q on true where i.id=target;
  when 'exams' then
    with filtered as materialized (
      select a.id,a.course_id,a.course_version,a.edition,a.slug,a.title,a.current,a.kind,a.question_count,a.pass_percent,a.time_minutes,v.title course_title
      from app_private.assessments a join public.course_versions v on (v.course_id,v.version)=(a.course_id,a.course_version)
      where (term='' or strpos(lower(concat_ws(' ',a.title,a.course_id,v.title)),lower(term))>0)
        and (nullif(filters->>'course','') is null or a.course_id=filters->>'course')
    ), shown as (select * from filtered order by course_title,title,edition desc,id offset((page_no-1)*take) limit take)
    select app_private.admin_page((select jsonb_agg(to_jsonb(shown)) from shown),(select count(*) from filtered),page_no,take) into result;
  when 'exam' then
    select to_jsonb(a)||jsonb_build_object('pool',(select count(*) from app_private.assessment_question_pool p where p.assessment_id=a.id)) into result
    from app_private.assessments a where a.id=target;
  when 'results' then
    with finished as materialized (
      select a.id,a.points,a.max_points,a.state from app_private.exam_attempts a where a.assessment_id=target and a.finished_at is not null
    ), details as materialized (
      select q.module_position,q.module_title,q.question_id,q.question_edition,q.position,q.points,q.attempt_id,
        app_private.assessment_correct(q,ans.value) correct
      from finished f join app_private.exam_questions q on q.attempt_id=f.id
      left join app_private.exam_answers ans on (ans.attempt_id,ans.position)=(q.attempt_id,q.position)
    ), module_results as (
      select module_position,module_title,count(*) items,round(100.0*sum(case when correct then points else 0 end)/sum(points)) percent
      from details group by module_position,module_title order by module_position
    ), hardest as (
      select question_id,question_edition,count(*) appearances,count(*) filter(where correct) solved
      from details group by question_id,question_edition having count(*)>=3 order by count(*) filter(where correct)::numeric/count(*),count(*) desc limit 10
    ), distribution as (
      select least(4,(points*100/max_points)/20)*20 as bucket,count(*) from finished where points is not null group by 1
    )
    select jsonb_build_object('total',(select count(*) from app_private.exam_attempts a where a.assessment_id=target),
      'finished',(select count(*) from finished),'passed',(select count(*) from finished where state='passed'),
      'mean',(select round(avg(100.0*points/max_points),1) from finished),
      'modules',coalesce((select jsonb_agg(to_jsonb(m)) from module_results m),'[]'),
      'difficult',coalesce((select jsonb_agg(to_jsonb(d)||jsonb_build_object('code',i.code)) from hardest d join app_private.question_items i on i.id=d.question_id),'[]'),
      'distribution',coalesce((select jsonb_agg(to_jsonb(d) order by d.bucket) from distribution d),'[]')) into result;
  else raise exception 'admin_invalid_section';
  end case;
  return result;
end
$$;

create function public.admin_assessments_update(operation text,payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare target uuid:=(nullif(payload->>'id',''))::uuid; bank app_private.question_banks; q app_private.question_items;
  prev app_private.question_editions; a app_private.assessments; data jsonb:=payload->'question';
  b_id uuid; next_edition integer; state text:=payload->>'state'; note text:=trim(coalesce(payload->>'reason',''));
  config jsonb:=payload->'config'; quota record; actual integer; sum_quota integer:=0; audit_target text; expected integer:=(payload->>'revision')::integer;
begin
  if payload is null or jsonb_typeof(payload)<>'object' or octet_length(payload::text)>95000 then raise exception 'admin_invalid_data'; end if;
  perform app_private.admin_need(case when operation in ('activate','approve','certificate_program') then 'publish' else 'questions' end,
    operation in ('question','activate','approve','certificate_program'));
  if operation in ('activate','approve','certificate_program') and length(note) not between 8 and 600 then raise exception 'admin_reason_required'; end if;
  case operation
  when 'bank' then
    insert into app_private.question_banks(course_id,course_version,title) values(payload->>'course',payload->>'version',trim(payload->>'title')) returning id into target;
  when 'question' then
    b_id:=(payload->>'bank')::uuid;
    select * into bank from app_private.question_banks where id=b_id for update;
    if not found or not app_private.admin_assessment_json(data) then raise exception 'admin_invalid_data'; end if;
    if not exists(select 1 from public.modules m where (m.course_id,m.version,m.position)=(bank.course_id,bank.course_version,(data->>'module')::integer)) then raise exception 'admin_missing'; end if;
    if target is null then
      insert into app_private.question_items(bank_id,code,module_position,topic,objective)
        values(b_id,data->>'code',(data->>'module')::integer,data->>'topic',data->>'objective') returning id into target;
      next_edition:=1;
    else
      select * into q from app_private.question_items where id=target and bank_id=b_id for update;
      if not found then raise exception 'admin_missing'; end if;
      select * into prev from app_private.question_editions where question_id=target order by edition desc limit 1;
      if prev.admin_revision is distinct from expected or prev.edition is distinct from (payload->>'edition')::integer then raise exception 'admin_conflict' using errcode='PT409'; end if;
      if (q.code,q.module_position) is distinct from (data->>'code',(data->>'module')::integer) then raise exception 'admin_immutable'; end if;
      if prev.published and not coalesce((payload->>'new_edition')::boolean,false) then raise exception 'admin_immutable'; end if;
      if prev.published then next_edition:=prev.edition+1; else next_edition:=prev.edition; end if;
      update app_private.question_items set topic=data->>'topic',objective=data->>'objective' where id=target;
    end if;
    if exists(select 1 from app_private.question_items i join app_private.question_editions e on e.question_id=i.id
      where i.bank_id=b_id and i.id<>target and lower(regexp_replace(trim(e.prompt),'[[:space:]]+',' ','g'))=lower(regexp_replace(trim(data->>'prompt'),'[[:space:]]+',' ','g'))
      and e.content->'context'=data#>'{data,context}') then raise exception 'admin_duplicate_question'; end if;
    insert into app_private.question_editions(question_id,edition,kind,difficulty,points,prompt,content,choices,correct,normalizing,explanation,source,quality,admin_author)
      values(target,next_edition,data->>'kind',(data->>'difficulty')::smallint,(data->>'points')::smallint,data->>'prompt',data->'data',data->'choices',
        data->'correct',coalesce(data->'normalization','{}'),data->>'explanation',data->>'source',
        case when data->>'quality' in ('expert-pending','expert-approved') then 'expert-pending' else 'draft' end,auth.uid())
    on conflict(question_id,edition) do update set kind=excluded.kind,difficulty=excluded.difficulty,points=excluded.points,prompt=excluded.prompt,
      content=excluded.content,choices=excluded.choices,correct=excluded.correct,normalizing=excluded.normalizing,explanation=excluded.explanation,
      source=excluded.source,quality=excluded.quality,admin_author=auth.uid(),admin_revision=app_private.question_editions.admin_revision+1;
  when 'approve' then
    if state not in ('reviewed','expert-approved') or state is null then raise exception 'admin_invalid_data'; end if;
    select * into q from app_private.question_items i where i.id=target for update;
    select * into prev from app_private.question_editions where question_id=target and edition=(payload->>'edition')::integer for update;
    if not found or prev.published or prev.admin_revision is distinct from expected or (prev.quality='expert-pending' and state<>'expert-approved')
      or prev.admin_author=auth.uid() or (state='expert-approved' and prev.source is null) then raise exception 'admin_review_required'; end if;
    update app_private.question_editions set quality=state,published=true,admin_revision=admin_revision+1 where (question_id,edition)=(target,prev.edition);
  when 'exam' then
    b_id:=(config->>'bank_id')::uuid;
    select * into bank from app_private.question_banks where id=b_id for update;
    if not found or jsonb_typeof(config)<>'object' then raise exception 'admin_invalid_data'; end if;
    if target is not null then
      select * into a from app_private.assessments x where x.id=target for update;
      if not found or a.bank_id<>b_id or a.slug is distinct from config->>'slug' or a.admin_revision is distinct from expected
        then raise exception 'admin_conflict' using errcode='PT409'; end if;
      if a.current and not coalesce((payload->>'new_edition')::boolean,false) then raise exception 'admin_immutable'; end if;
    end if;
    if a.id is null or a.current then
      select coalesce(max(x.edition),0)+1 into next_edition from app_private.assessments x
        where (x.course_id,x.course_version,x.slug)=(bank.course_id,bank.course_version,config->>'slug');
      target:=gen_random_uuid();
    else next_edition:=a.edition; end if;
    insert into app_private.assessments(id,course_id,course_version,bank_id,slug,edition,kind,title,summary,module_position,lesson_position,question_count,pass_percent,
      time_minutes,max_attempts,cooldown_minutes,difficulties,module_minimums,requires_lessons,required_quiz,reveal_answers,grants_certificate,certificate_score)
    values(target,bank.course_id,bank.course_version,b_id,config->>'slug',next_edition,config->>'kind',config->>'title',config->>'summary',
      nullif(config->>'module_position','')::integer,nullif(config->>'lesson_position','')::integer,(config->>'question_count')::smallint,(config->>'pass_percent')::smallint,
      nullif(config->>'time_minutes','')::smallint,nullif(config->>'max_attempts','')::smallint,coalesce((config->>'cooldown_minutes')::integer,0),
      array(select x::smallint from jsonb_array_elements_text(config->'difficulties') x),coalesce(config->'module_minimums','{}'),
      coalesce((config->>'requires_lessons')::boolean,false),coalesce((config->>'required_quiz')::boolean,false),coalesce((config->>'reveal_answers')::boolean,false),
      coalesce((config->>'grants_certificate')::boolean,false),coalesce((config->>'certificate_score')::boolean,false))
    on conflict(id) do update set kind=excluded.kind,title=excluded.title,summary=excluded.summary,module_position=excluded.module_position,lesson_position=excluded.lesson_position,
      question_count=excluded.question_count,pass_percent=excluded.pass_percent,time_minutes=excluded.time_minutes,max_attempts=excluded.max_attempts,
      cooldown_minutes=excluded.cooldown_minutes,difficulties=excluded.difficulties,module_minimums=excluded.module_minimums,requires_lessons=excluded.requires_lessons,
      required_quiz=excluded.required_quiz,reveal_answers=excluded.reveal_answers,grants_certificate=excluded.grants_certificate,certificate_score=excluded.certificate_score,
      admin_revision=app_private.assessments.admin_revision+1;
  when 'activate' then
    if not coalesce((payload->>'confirmed')::boolean,false) then raise exception 'admin_review_required'; end if;
    select * into a from app_private.assessments x where x.id=target;
    if not found then raise exception 'admin_missing'; end if;
    perform 1 from app_private.question_banks b where b.id=a.bank_id for update;
    select * into a from app_private.assessments x where x.id=target for update;
    if a.admin_revision is distinct from expected then raise exception 'admin_conflict' using errcode='PT409'; end if;
    if a.current then return jsonb_build_object('id',target); end if;
    if a.grants_certificate and not exists(select 1 from app_private.certificate_programs c where (c.course_id,c.course_version)=(a.course_id,a.course_version))
      then raise exception 'admin_certificate_program_required'; end if;
    -- Eligible question editions are pinned once. Attempts keep their independent snapshots.
    delete from app_private.assessment_question_pool x where x.assessment_id=a.id;
    insert into app_private.assessment_question_pool(assessment_id,question_id,question_edition)
      select a.id,i.id,latest.edition from app_private.question_items i join lateral (
        select e.edition from app_private.question_editions e where e.question_id=i.id and e.published and e.difficulty=any(a.difficulties)
        order by e.edition desc limit 1
      ) latest on true where i.bank_id=a.bank_id and (a.module_position is null or i.module_position=a.module_position);
    get diagnostics actual=row_count;
    if actual<a.question_count then raise exception 'admin_pool_too_small'; end if;
    for quota in select key,value from jsonb_each_text(a.module_minimums) loop
      if quota.key !~ '^[1-9][0-9]{0,3}$' or quota.value !~ '^[1-9][0-9]?$' then raise exception 'admin_invalid_quota'; end if;
      sum_quota:=sum_quota+quota.value::integer;
      if not exists(select 1 from public.modules m where (m.course_id,m.version,m.position)=(a.course_id,a.course_version,quota.key::integer))
        or (select count(*) from app_private.assessment_question_pool p join app_private.question_items i on i.id=p.question_id
          where p.assessment_id=a.id and i.module_position=quota.key::integer)<quota.value::integer then raise exception 'admin_invalid_quota'; end if;
    end loop;
    if sum_quota>a.question_count then raise exception 'admin_invalid_quota'; end if;
    update app_private.assessments x set current=false,admin_revision=admin_revision+1
      where (x.course_id,x.course_version,x.slug)=(a.course_id,a.course_version,a.slug) and x.current;
    update app_private.assessments set current=true,admin_revision=admin_revision+1 where id=target;
  when 'certificate_program' then
    if not app_private.admin_text_list(payload->'competencies',5,240) or jsonb_array_length(payload->'competencies')<1 then raise exception 'admin_invalid_data'; end if;
    perform app_private.admin_bump_course(payload->>'course',payload->>'version',expected);
    if exists(select 1 from app_private.certificates c where (c.course_id,c.course_version)=(payload->>'course',payload->>'version')) then raise exception 'admin_immutable'; end if;
    insert into app_private.certificate_programs(course_id,course_version,template_id,competencies,estimated_minutes)
      values(payload->>'course',payload->>'version','course-v1',array(select jsonb_array_elements_text(payload->'competencies')),nullif(payload->>'estimated','')::integer)
      on conflict(course_id,course_version) do update set competencies=excluded.competencies,estimated_minutes=excluded.estimated_minutes;
  else raise exception 'admin_invalid_operation';
  end case;
  audit_target:=coalesce(target::text,payload->>'course');
  perform app_private.admin_audit_event(case operation when 'activate' then 'assessment_activated' when 'bank' then 'question_bank_created'
    when 'question' then 'question_saved' when 'approve' then 'question_approved' else operation||'_saved' end,
    audit_target,jsonb_strip_nulls(jsonb_build_object('reason',nullif(note,''),'edition',next_edition)));
  return jsonb_build_object('id',target,'edition',next_edition);
end
$$;

revoke all on function app_private.admin_assessment_json(jsonb),public.admin_assessments(text,jsonb),public.admin_assessments_update(text,jsonb) from public,anon,authenticated;
grant execute on function public.admin_assessments(text,jsonb),public.admin_assessments_update(text,jsonb) to authenticated;
