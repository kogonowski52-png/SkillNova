create table app_private.question_banks (
  id uuid primary key default gen_random_uuid(),
  course_id text not null,
  course_version text not null,
  title text not null check(length(title) between 1 and 200),
  foreign key(course_id,course_version) references public.course_versions(course_id,version),
  unique(id,course_id,course_version)
);
create table app_private.question_items (
  id uuid primary key default gen_random_uuid(),
  bank_id uuid not null references app_private.question_banks,
  code text not null check(code ~ '^[a-z0-9][a-z0-9-]{0,80}$'),
  module_position integer not null check(module_position>0),
  topic text not null,
  objective text not null,
  unique(bank_id,code), unique(id,bank_id)
);
create table app_private.question_editions (
  question_id uuid not null references app_private.question_items,
  edition smallint not null check(edition>0),
  kind text not null check(kind in ('single','multiple','boolean','fill','match','order')),
  difficulty smallint not null check(difficulty between 1 and 3),
  points smallint not null check(points between 1 and 100),
  prompt text not null check(length(prompt) between 1 and 4000),
  content jsonb not null default '{}' check(jsonb_typeof(content)='object' and octet_length(content::text)<40000),
  choices jsonb not null default '[]' check(jsonb_typeof(choices)='array' and jsonb_array_length(choices)<=12),
  correct jsonb not null,
  normalizing jsonb not null default '{}' check(jsonb_typeof(normalizing)='object'),
  explanation text not null check(length(explanation) between 1 and 4000),
  source text,
  quality text not null default 'draft' check(quality in ('draft','reviewed','expert-pending','expert-approved')),
  published boolean not null default false check(not published or quality in ('reviewed','expert-approved')),
  primary key(question_id,edition)
);
create index assessment_questions_published on app_private.question_editions(question_id,edition desc) where published;

create table app_private.assessments (
  id uuid primary key default gen_random_uuid(),
  course_id text not null,
  course_version text not null,
  bank_id uuid not null,
  slug text not null check(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug)<=90),
  edition integer not null check(edition>0),
  current boolean not null default false,
  kind text not null check(kind in ('lesson','module','knowledge','final')),
  title text not null check(length(title) between 1 and 200),
  summary text not null check(length(summary) between 1 and 1200),
  module_position integer,
  lesson_position integer,
  question_count smallint not null check(question_count between 1 and 80),
  pass_percent smallint not null default 80 check(pass_percent between 1 and 100),
  time_minutes smallint check(time_minutes between 1 and 240),
  max_attempts smallint check(max_attempts between 1 and 100),
  cooldown_minutes integer not null default 0 check(cooldown_minutes between 0 and 10080),
  difficulties smallint[] not null default '{1,2,3}' check(cardinality(difficulties)>0 and difficulties <@ array[1,2,3]::smallint[]),
  module_minimums jsonb not null default '{}' check(jsonb_typeof(module_minimums)='object' and octet_length(module_minimums::text)<1200),
  requires_lessons boolean not null default false,
  required_quiz boolean not null default false,
  reveal_answers boolean not null default false,
  grants_certificate boolean not null default false,
  certificate_score boolean not null default false,
  foreign key(bank_id,course_id,course_version) references app_private.question_banks(id,course_id,course_version),
  foreign key(course_id,course_version,module_position) references public.modules(course_id,version,position),
  foreign key(course_id,course_version,module_position,lesson_position) references public.lessons(course_id,version,module_position,position),
  unique(course_id,course_version,slug,edition),
  check((kind='lesson' and module_position is not null and lesson_position is not null)
    or (kind='module' and module_position is not null and lesson_position is null)
    or (kind in ('knowledge','final') and module_position is null and lesson_position is null)),
  check(not required_quiz or kind in ('lesson','module','knowledge')),
  check(kind <> 'final' or not reveal_answers),
  check(not grants_certificate or (kind='final' and requires_lessons))
);
create unique index assessments_current on app_private.assessments(course_id,course_version,slug) where current;
create index assessments_bank on app_private.assessments(bank_id);
create table app_private.assessment_question_pool (
  assessment_id uuid not null references app_private.assessments,
  question_id uuid not null,
  question_edition smallint not null,
  primary key(assessment_id,question_id),
  foreign key(question_id,question_edition) references app_private.question_editions(question_id,edition)
);
create table app_private.exam_adjustments (
  user_id uuid not null references auth.users on delete cascade,
  assessment_id uuid not null references app_private.assessments,
  extra_minutes smallint not null check(extra_minutes between 0 and 240),
  primary key(user_id,assessment_id)
);

create table app_private.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  assessment_id uuid not null references app_private.assessments,
  attempt_no integer not null check(attempt_no>0),
  rules jsonb not null check(jsonb_typeof(rules)='object'),
  started_at timestamptz not null default now(),
  expires_at timestamptz,
  finished_at timestamptz,
  state text not null default 'open' check(state in ('open','passed','failed','expired')),
  points integer check(points>=0),
  max_points integer not null check(max_points>0),
  correct_count integer check(correct_count>=0),
  answered_count integer check(answered_count>=0),
  unique(user_id,assessment_id,attempt_no),
  check((state='open')=(finished_at is null)),
  check(points is null or points<=max_points)
);
create unique index exam_single_open on app_private.exam_attempts(user_id,assessment_id) where state='open';
create index exam_history on app_private.exam_attempts(user_id,started_at desc);
create table app_private.exam_questions (
  attempt_id uuid not null references app_private.exam_attempts on delete cascade,
  position smallint not null check(position between 1 and 80),
  question_id uuid not null,
  question_edition smallint not null,
  prompt text not null,
  kind text not null,
  content jsonb not null,
  choices jsonb not null,
  correct jsonb not null,
  normalization jsonb not null,
  explanation text not null,
  module_position integer not null,
  module_title text not null,
  lesson_slug text,
  points smallint not null check(points>0),
  primary key(attempt_id,position),
  foreign key(question_id,question_edition) references app_private.question_editions(question_id,edition)
);
create table app_private.exam_answers (
  attempt_id uuid not null,
  position smallint not null,
  value jsonb,
  flagged boolean not null default false,
  revision integer not null default 1,
  saved_at timestamptz not null default now(),
  primary key(attempt_id,position),
  foreign key(attempt_id,position) references app_private.exam_questions on delete cascade
);
create table app_private.exam_passes (
  user_id uuid not null references auth.users on delete cascade,
  assessment_id uuid not null references app_private.assessments,
  attempt_id uuid not null unique references app_private.exam_attempts on delete cascade,
  passed_at timestamptz not null,
  primary key(user_id,assessment_id)
);
create table app_private.exam_events (
  id bigint generated always as identity primary key,
  attempt_id uuid not null references app_private.exam_attempts on delete cascade,
  event text not null check(event in ('started','submitted','timed_out')),
  at timestamptz not null default now()
);
create index exam_events_attempt on app_private.exam_events(attempt_id);

do $$ declare t text; begin
  foreach t in array array['question_banks','question_items','question_editions','assessments','assessment_question_pool','exam_adjustments','exam_attempts','exam_questions','exam_answers','exam_passes','exam_events']
  loop
    execute format('alter table app_private.%I enable row level security',t);
    execute format('revoke all on app_private.%I from public,anon,authenticated',t);
  end loop;
end $$;

create function app_private.assessment_user() returns uuid
language sql stable security definer set search_path='' as $$
  select u.id from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null
$$;

create function app_private.assessment_attachment_visible(a app_private.assessments) returns boolean
language sql stable security definer set search_path='' as $$
  select case when a.kind='lesson' then app_private.lms_open_lesson(a.course_id,a.course_version,a.module_position,a.lesson_position)
    when a.kind='module' then exists(select 1 from public.lessons l where
      (l.course_id,l.version,l.module_position)=(a.course_id,a.course_version,a.module_position) and l.lms_published)
    else true end
$$;

create function app_private.course_lessons_complete(who uuid,target text,edition text) returns boolean
language sql stable security definer set search_path='' as $$
  select count(*)>0 and count(p.completed_at)=count(*)
  from public.lessons l
  join public.lesson_bodies b on (b.course_id,b.version,b.module_position,b.position)=(l.course_id,l.version,l.module_position,l.position)
  left join public.learning_progress p on
    (p.user_id,p.course_id,p.version,p.module_position,p.lesson_position)=(who,l.course_id,l.version,l.module_position,l.position)
  where (l.course_id,l.version)=(target,edition) and l.lms_published and l.required
    and (b.lms_content is not null or length(b.markdown)>0)
$$;
create function app_private.required_quizzes_passed(who uuid,target text,edition text) returns boolean
language sql stable security definer set search_path='' as $$
  select not exists(select 1 from app_private.assessments q
    where (q.course_id,q.course_version)=($2,$3) and q.current and q.required_quiz and not exists(
      select 1 from app_private.exam_passes p where (p.user_id,p.assessment_id)=(who,q.id)
    ))
$$;

create function app_private.assessment_normalize(value text, cfg jsonb) returns text
language sql immutable set search_path='' as $$
  select case when cfg->>'caseSensitive'='true' then cleaned else lower(cleaned) end
  from (select case when cfg->>'collapseSpaces'='false' then btrim(normalize(value))
    else btrim(regexp_replace(normalize(value),'[[:space:]]+',' ','g')) end cleaned) n
$$;
create function app_private.assessment_correct(q app_private.exam_questions, value jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
begin
  if value is null then return false; end if;
  case q.kind
    when 'multiple' then return q.correct @> value and value @> q.correct;
    when 'fill' then return exists (
      select 1 from jsonb_array_elements_text(q.correct) j(accepted)
      where app_private.assessment_normalize(j.accepted,q.normalization)=app_private.assessment_normalize(value#>>'{}',q.normalization));
    else return value=q.correct;
  end case;
end
$$;

create function app_private.assessment_answer_valid(q app_private.exam_questions, value jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare len integer;
begin
  if value is null then return true; end if;
  if q.kind='fill' then return jsonb_typeof(value)='string' and length(btrim(value#>>'{}')) between 1 and 240; end if;
  if q.kind in ('single','boolean') then
    return jsonb_typeof(value)='string' and q.choices @> jsonb_build_array(jsonb_build_object('id',value));
  end if;
  if jsonb_typeof(value)<>'array' then return false; end if;
  len := jsonb_array_length(value);
  if len<1 or len>12 or len>jsonb_array_length(q.choices)
    or (q.kind in ('order','match') and len<>jsonb_array_length(q.choices)) then return false; end if;
  if q.kind='match' then
    return (select count(distinct t) filter(where t<>'""'::jsonb)=count(*) filter(where t<>'""'::jsonb)
      and bool_and(t='""'::jsonb or (jsonb_typeof(t)='string' and q.choices @> jsonb_build_array(jsonb_build_object('id',t))))
      from jsonb_array_elements(value) t);
  end if;
  return (select count(distinct t)=len and bool_and(jsonb_typeof(t)='string' and
    q.choices @> jsonb_build_array(jsonb_build_object('id',t))) from jsonb_array_elements(value) t);
end
$$;

create function app_private.assess_result(target uuid, at_time timestamptz) returns text
language plpgsql security definer set search_path='' as $$
declare a app_private.exam_attempts; earned integer; right_count integer; answered integer; outcome text;
begin
  select * into a from app_private.exam_attempts e where e.id=target for update;
  if not found or a.state<>'open' then return a.state; end if;
  select coalesce(sum(q.points) filter(where app_private.assessment_correct(q,s.value)),0),
    count(*) filter(where app_private.assessment_correct(q,s.value)), count(s.value) filter(where q.kind<>'match' or not(s.value @> '[""]'))
    into earned,right_count,answered
  from app_private.exam_questions q left join app_private.exam_answers s using(attempt_id,position)
  where q.attempt_id=target;
  outcome := case when a.expires_at is not null and at_time>=a.expires_at then 'expired'
    when earned*100>=a.max_points*(a.rules->>'passPercent')::integer then 'passed' else 'failed' end;
  update app_private.exam_attempts set
    state=outcome,points=earned,correct_count=right_count,answered_count=answered,
    finished_at=least(at_time,coalesce(a.expires_at,at_time)) where id=target;
  if outcome='passed' then
    insert into app_private.exam_passes(user_id,assessment_id,attempt_id,passed_at)
      values(a.user_id,a.assessment_id,target,at_time) on conflict do nothing;
  end if;
  insert into app_private.exam_events(attempt_id,event) values(target,case when outcome='expired' then 'timed_out' else 'submitted' end);
  return outcome;
end
$$;

create function app_private.assessment_card(a app_private.assessments,w uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('slug',a.slug,'edition',a.edition,'kind',a.kind,'title',a.title,
    'summary',a.summary,'module',a.module_position,'lesson',a.lesson_position,
    'count',a.question_count,'passPercent',a.pass_percent,
    'minutes',a.time_minutes+coalesce((select d.extra_minutes from app_private.exam_adjustments d where
      (d.user_id,d.assessment_id)=(w,a.id)),0),
    'maxAttempts',a.max_attempts,'cooldown',a.cooldown_minutes,
    'requiredQuiz',a.required_quiz,'requiresLessons',a.requires_lessons,'certificate',a.grants_certificate,
    'lessonsReady',not a.requires_lessons or app_private.course_lessons_complete(w,a.course_id,a.course_version),
    'quizzesReady',a.kind<>'final' or app_private.required_quizzes_passed(w,a.course_id,a.course_version),
    'passed',exists(select 1 from app_private.exam_passes p where (p.user_id,p.assessment_id)=(w,a.id)),
    'attempts',h.total,'resume',h.resume,'best',h.best,'retryAfter',h.retry_after,
    'retryPending',coalesce(h.retry_after>statement_timestamp(),false),
    'review',a.reveal_answers)
  from lateral (
    select count(*) total,
      (array_agg(e.id) filter(where e.state='open' and (e.expires_at is null or e.expires_at>statement_timestamp())))[1] resume,
      max((e.points*100)/e.max_points) best,
      max(coalesce(e.finished_at,e.expires_at))+make_interval(mins=>a.cooldown_minutes) retry_after
    from app_private.exam_attempts e where (e.user_id,e.assessment_id)=(w,a.id)
  ) h
$$;

create function public.assessments_for_course(course_slug text) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('course',c.slug,'title',v.title,'cover',v.catalog_fields->'cover'->>'asset',
    'version',v.version,'assessments',coalesce((
      select jsonb_agg(app_private.assessment_card(a,auth.uid()) order by a.module_position nulls last,a.lesson_position nulls last,a.kind,a.slug)
      from app_private.assessments a where (a.course_id,a.course_version)=(c.id,v.version) and a.current and app_private.assessment_attachment_visible(a)
    ),'[]'::jsonb))
  from public.courses c join public.course_versions v on (v.course_id,v.version)=(c.id,c.current_version)
  where c.slug=course_slug and app_private.lms_can_open(c.id)
$$;
create function public.assessment_overview() returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('course',c.slug,'title',v.title,
    'final', app_private.assessment_card(a,auth.uid())) order by c.position),'[]'::jsonb)
  from public.enrollments e join public.courses c on c.id=e.course_id
  join public.course_versions v on (v.course_id,v.version)=(c.id,c.current_version)
  join app_private.assessments a on (a.course_id,a.course_version)=(c.id,v.version) and a.current and a.kind='final'
  where e.user_id=app_private.assessment_user() and app_private.lms_can_open(c.id)
$$;

create function public.assessment_start(course_slug text, assessment_slug text) returns uuid
language plpgsql security definer set search_path='' as $$
declare a app_private.assessments; w uuid:=app_private.assessment_user(); active app_private.exam_attempts;
  now_at timestamptz; number integer; qids uuid[]:='{}'; more uuid[]; module_item record; part integer; result_id uuid; duration integer;
begin
  if w is null then raise exception 'not_available' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('assessment:'||w::text,0));
  now_at:=clock_timestamp();
  select e.* into a from app_private.assessments e join public.courses c on (c.id,c.current_version)=(e.course_id,e.course_version)
    where c.slug=course_slug and e.slug=assessment_slug and e.current and app_private.lms_can_open(c.id) and app_private.assessment_attachment_visible(e);
  if not found then raise exception 'not_available' using errcode='42501'; end if;

  select * into active from app_private.exam_attempts x where (x.user_id,x.assessment_id)=(w,a.id) and x.state='open' for update;
  if found then
    if active.expires_at is null or active.expires_at>now_at then return active.id; end if;
    perform app_private.assess_result(active.id,now_at);
  end if;
  if a.requires_lessons and not app_private.course_lessons_complete(w,a.course_id,a.course_version)
    or a.kind='final' and not app_private.required_quizzes_passed(w,a.course_id,a.course_version)
    then raise exception 'requirements_missing' using errcode='42501'; end if;
  if (select count(*) from app_private.exam_attempts x where x.user_id=w and x.started_at>=now_at-interval '1 hour')>=25
    or (select count(*) from app_private.exam_attempts x where x.user_id=w and x.state='open'
      and (x.expires_at is null or x.expires_at>now_at))>=4
    then raise exception 'attempt_limit' using errcode='42501'; end if;
  select count(*) into number from app_private.exam_attempts x where (x.user_id,x.assessment_id)=(w,a.id);
  if a.max_attempts is not null and number>=a.max_attempts then raise exception 'attempt_limit' using errcode='42501'; end if;
  if exists (select 1 from app_private.exam_attempts x where (x.user_id,x.assessment_id)=(w,a.id)
      and x.finished_at+make_interval(mins=>a.cooldown_minutes)>now_at) then raise exception 'cooldown' using errcode='42501'; end if;

  for module_item in select * from jsonb_each_text(a.module_minimums) loop
    if module_item.key !~ '^[1-9][0-9]{0,3}$' or module_item.value !~ '^[1-9][0-9]?$'
      then raise exception 'invalid_question_pool'; end if;
    part:=module_item.value::integer;
    select coalesce(array_agg(s.id),'{}') into more from (
      select q.id from app_private.assessment_question_pool p join app_private.question_items q
        on (q.id,q.bank_id)=(p.question_id,a.bank_id)
      join app_private.question_editions v on (v.question_id,v.edition)=(q.id,p.question_edition)
      where p.assessment_id=a.id and v.published and v.difficulty=any(a.difficulties)
        and q.module_position=module_item.key::integer
      order by random() limit part
    ) s;
    if cardinality(more)<>part then raise exception 'invalid_question_pool'; end if;
    qids:=qids||more;
  end loop;
  if cardinality(qids)>a.question_count then raise exception 'invalid_question_pool'; end if;
  select coalesce(array_agg(s.id),'{}') into more from (
    select q.id from app_private.assessment_question_pool p join app_private.question_items q
      on (q.id,q.bank_id)=(p.question_id,a.bank_id)
    join app_private.question_editions v on (v.question_id,v.edition)=(q.id,p.question_edition)
    where p.assessment_id=a.id and v.published and v.difficulty=any(a.difficulties)
      and not(q.id=any(qids)) and (a.module_position is null or q.module_position=a.module_position)
    order by random() limit a.question_count-cardinality(qids)
  ) s;
  qids:=qids||more;
  if cardinality(qids)<>a.question_count then raise exception 'invalid_question_pool'; end if;

  duration:=a.time_minutes+coalesce((select x.extra_minutes from app_private.exam_adjustments x where (x.user_id,x.assessment_id)=(w,a.id)),0);
  insert into app_private.exam_attempts(user_id,assessment_id,attempt_no,rules,started_at,expires_at,max_points)
  select w,a.id,number+1,jsonb_build_object('passPercent',a.pass_percent,'review',a.reveal_answers,
    'title',a.title,'kind',a.kind,'edition',a.edition,'certificate',a.grants_certificate,
    'certificateScore',a.certificate_score,'cooldown',a.cooldown_minutes,'maxAttempts',a.max_attempts,
    'courseTitle',v.title,'course',c.slug,'version',a.course_version,'slug',a.slug),
    now_at,now_at+make_interval(mins=>duration),(
      select sum(q.points) from app_private.assessment_question_pool p join app_private.question_editions q
        on (q.question_id,q.edition)=(p.question_id,p.question_edition)
      where p.assessment_id=a.id and q.question_id=any(qids))
  from public.courses c join public.course_versions v on (v.course_id,v.version)=(c.id,a.course_version)
  where c.id=a.course_id returning id into result_id;

  insert into app_private.exam_questions(attempt_id,position,question_id,question_edition,prompt,kind,content,choices,
    correct,normalization,explanation,module_position,module_title,lesson_slug,points)
  select result_id,row_number() over(order by random()),q.id,v.edition,v.prompt,v.kind,v.content,
    coalesce((select jsonb_agg(j order by random()) from jsonb_array_elements(v.choices) j),'[]'::jsonb),
    v.correct,v.normalizing,v.explanation,q.module_position,m.outline_title,
    (select l.lms_slug from public.lessons l where (l.course_id,l.version,l.module_position)=(a.course_id,a.course_version,q.module_position)
      and l.lms_published order by l.position limit 1),v.points
  from app_private.assessment_question_pool p join app_private.question_items q on q.id=p.question_id
  join app_private.question_editions v on (v.question_id,v.edition)=(q.id,p.question_edition)
  join public.modules m on (m.course_id,m.version,m.position)=(a.course_id,a.course_version,q.module_position)
  where p.assessment_id=a.id and q.id=any(qids);
  if (select count(*) from app_private.exam_questions q where q.attempt_id=result_id)<>a.question_count
    then raise exception 'invalid_question_pool'; end if;
  insert into app_private.exam_events(attempt_id,event) values(result_id,'started');
  return result_id;
end
$$;

create function public.assessment_save(attempt uuid, question integer, response jsonb, marked boolean, expected integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a app_private.exam_attempts; setup app_private.assessments; q app_private.exam_questions; s app_private.exam_answers;
  w uuid:=app_private.assessment_user(); now_at timestamptz;
begin
  select * into a from app_private.exam_attempts e where e.id=attempt and e.user_id=w for update;
  if not found then raise exception 'not_available' using errcode='42501'; end if;
  now_at:=clock_timestamp();
  if a.state<>'open' then return jsonb_build_object('status','closed'); end if;
  if a.expires_at is not null and now_at>=a.expires_at then
    perform app_private.assess_result(a.id,now_at);
    return jsonb_build_object('status','closed');
  end if;
  select * into setup from app_private.assessments e where e.id=a.assessment_id;
  if not app_private.lms_can_open(setup.course_id) or not exists(
    select 1 from public.courses c where (c.id,c.current_version)=(setup.course_id,setup.course_version)
  ) then raise exception 'not_available' using errcode='42501'; end if;
  select * into q from app_private.exam_questions e where (e.attempt_id,e.position)=(attempt,question);
  if not found or marked is null or expected is null or expected<0
    or octet_length(response::text)>4000 or not app_private.assessment_answer_valid(q,response)
    then raise exception 'invalid_answer' using errcode='22023'; end if;
  select * into s from app_private.exam_answers e where (e.attempt_id,e.position)=(attempt,question);
  if s.revision is not null and (s.value,s.flagged) is not distinct from (response,marked)
    then return jsonb_build_object('status','saved','revision',s.revision,'value',s.value,'flagged',s.flagged); end if;
  if coalesce(s.revision,0)<>expected then
    return jsonb_build_object('status','conflict','revision',coalesce(s.revision,0),'value',s.value,'flagged',coalesce(s.flagged,false));
  end if;
  insert into app_private.exam_answers(attempt_id,position,value,flagged,saved_at) values(attempt,question,response,marked,now_at)
  on conflict(attempt_id,position) do update set value=excluded.value,flagged=excluded.flagged,
    saved_at=excluded.saved_at,revision=app_private.exam_answers.revision+1 returning * into s;
  return jsonb_build_object('status','saved','revision',s.revision,'value',s.value,'flagged',s.flagged);
end
$$;

create function public.assessment_finish(attempt uuid) returns text
language plpgsql security definer set search_path='' as $$
declare a app_private.exam_attempts; setup app_private.assessments;
begin
  select * into a from app_private.exam_attempts e where e.id=attempt and e.user_id=app_private.assessment_user() for update;
  if not found then raise exception 'not_available' using errcode='42501'; end if;
  if a.state<>'open' then return a.state; end if;
  select * into setup from app_private.assessments e where e.id=a.assessment_id;
  if (a.expires_at is null or clock_timestamp()<a.expires_at)
    and (not app_private.lms_can_open(setup.course_id) or not exists(
      select 1 from public.courses c where (c.id,c.current_version)=(setup.course_id,setup.course_version)))
    then raise exception 'not_available' using errcode='42501'; end if;
  return app_private.assess_result(a.id,clock_timestamp());
end
$$;

create function public.assessment_attempt(attempt uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a app_private.exam_attempts; setup app_private.assessments; projection jsonb; now_at timestamptz;
begin
  select * into a from app_private.exam_attempts e where e.id=attempt and e.user_id=app_private.assessment_user();
  if not found then return null; end if;
  now_at:=clock_timestamp();
  if a.state='open' and a.expires_at is not null and a.expires_at<=now_at then
    perform app_private.assess_result(a.id,now_at);
    select * into a from app_private.exam_attempts e where e.id=attempt;
  end if;
  select * into setup from app_private.assessments e where e.id=a.assessment_id;
  if a.state='open' then
    if not app_private.lms_can_open(setup.course_id) or not exists (
      select 1 from public.courses c where (c.id,c.current_version)=(setup.course_id,setup.course_version))
      then return null; end if;
    select jsonb_build_object('questions',jsonb_agg(jsonb_build_object('position',q.position,'prompt',q.prompt,'kind',q.kind,
      'context',q.content,'choices',q.choices,'points',q.points,'answer',s.value,'flagged',coalesce(s.flagged,false),
      'revision',coalesce(s.revision,0)) order by q.position)) into projection
    from app_private.exam_questions q left join app_private.exam_answers s using(attempt_id,position) where q.attempt_id=a.id;
  else
    select jsonb_build_object('modules',coalesce(jsonb_agg(to_jsonb(m) order by m.module),'[]'::jsonb))
      into projection from (
        select q.module_position module,q.module_title title,min(q.lesson_slug) lesson,sum(q.points) maximum,
          coalesce(sum(q.points) filter(where app_private.assessment_correct(q,s.value)),0) earned
        from app_private.exam_questions q left join app_private.exam_answers s using(attempt_id,position)
        where q.attempt_id=a.id group by q.module_position,q.module_title
      ) m;
    if (a.rules->>'review')::boolean and (a.rules->>'kind')<>'final' then
      projection:=projection||jsonb_build_object('review',(
        select jsonb_agg(jsonb_build_object('position',q.position,'prompt',q.prompt,'kind',q.kind,'choices',q.choices,
          'correct',q.correct,'answer',s.value,'explanation',q.explanation,'ok',app_private.assessment_correct(q,s.value)) order by q.position)
        from app_private.exam_questions q left join app_private.exam_answers s using(attempt_id,position)
        where q.attempt_id=a.id
      ));
    end if;
  end if;
  return jsonb_build_object('id',a.id,'rules',a.rules,'state',a.state,'started',a.started_at,'expires',a.expires_at,
    'serverNow',now_at,'finished',a.finished_at,'number',a.attempt_no,'points',a.points,'maximum',a.max_points,
    'correct',a.correct_count,'answered',a.answered_count,'total',(select count(*) from app_private.exam_questions q where q.attempt_id=a.id))
    || projection;
end
$$;

create function public.assessment_history(course_filter text default null, status_filter text default null, page_after integer default 0)
returns jsonb language plpgsql security definer set search_path='' as $$
declare w uuid:=app_private.assessment_user(); pending uuid; n timestamptz:=clock_timestamp();
begin
  if w is null then return '[]'::jsonb; end if;
  for pending in select e.id from app_private.exam_attempts e where e.user_id=w and e.state='open' and e.expires_at<=n
    loop perform app_private.assess_result(pending,n); end loop;
  return coalesce((
    select jsonb_agg(item.entry order by item.started_at desc,item.id) from (
      select e.id,e.started_at,jsonb_build_object('id',e.id,'rules',e.rules,'state',e.state,'started',e.started_at,'number',e.attempt_no,
        'percent',(e.points*100)/e.max_points,
        'best',(select max(x.points*100/x.max_points) from app_private.exam_attempts x where (x.user_id,x.assessment_id)=(w,e.assessment_id)),
        'attempts',(select count(*) from app_private.exam_attempts x where (x.user_id,x.assessment_id)=(w,e.assessment_id))) entry
      from app_private.exam_attempts e where e.user_id=w and (course_filter is null or e.rules->>'course'=course_filter)
        and (status_filter is null or e.state=status_filter)
      order by e.started_at desc,e.id limit 21 offset greatest(0,least(coalesce(page_after,0),10000))
    ) item
  ),'[]'::jsonb);
end
$$;

revoke all on function app_private.assessment_user(),app_private.assessment_attachment_visible(app_private.assessments),app_private.course_lessons_complete(uuid,text,text),
  app_private.required_quizzes_passed(uuid,text,text),app_private.assessment_normalize(text,jsonb),
  app_private.assessment_correct(app_private.exam_questions,jsonb),app_private.assessment_answer_valid(app_private.exam_questions,jsonb),
  app_private.assess_result(uuid,timestamptz),app_private.assessment_card(app_private.assessments,uuid) from public,anon,authenticated;
revoke all on function public.assessments_for_course(text),public.assessment_overview(),public.assessment_start(text,text),
  public.assessment_save(uuid,integer,jsonb,boolean,integer),public.assessment_finish(uuid),public.assessment_attempt(uuid),
  public.assessment_history(text,text,integer) from public,anon,authenticated;
grant execute on function public.assessments_for_course(text),public.assessment_overview(),public.assessment_start(text,text),
  public.assessment_save(uuid,integer,jsonb,boolean,integer),public.assessment_finish(uuid),public.assessment_attempt(uuid),
  public.assessment_history(text,text,integer) to authenticated;
