alter table app_private.question_banks
  add constraint unique_bank_title unique(course_id,course_version,title);
create function app_private.allowed_question_data(data jsonb) returns boolean
language sql immutable set search_path='' as $$
  select coalesce(jsonb_typeof(data->'context')='object' and data - array['context','left']='{}'
    and case data->'context'->>'kind'
      when 'plain' then (data->'context') - 'kind'='{}'
      when 'scenario' then (data->'context') - array['kind','title','text']='{}'
      when 'image' then (data->'context') - array['kind','source','alt','caption']='{}'
      when 'table' then (data->'context') - array['kind','caption','columns','rows']='{}'
      when 'formula' then (data->'context') - array['kind','text']='{}'
      when 'code' then (data->'context') - array['kind','language','text']='{}'
      else false end,false)
$$;
create function app_private.allowed_question_choices(options jsonb) returns boolean
language sql immutable set search_path='' as $$
  select not exists(select 1 from jsonb_array_elements(options) j
    where jsonb_typeof(j)<>'object' or j - array['id','text']<>'{}' or jsonb_typeof(j->'id') is distinct from 'string'
      or jsonb_typeof(j->'text') is distinct from 'string')
$$;
alter table app_private.question_editions
  add constraint question_public_fields_only check(app_private.allowed_question_data(content) and app_private.allowed_question_choices(choices));
alter table app_private.question_editions alter column content set default '{"context":{"kind":"plain"}}';
revoke all on function app_private.allowed_question_data(jsonb),app_private.allowed_question_choices(jsonb) from public,anon,authenticated;
