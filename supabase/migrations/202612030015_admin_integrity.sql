create function public.admin_certificate_file(document uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select app_private.certificate_view(c)||jsonb_build_object('storageKey',c.user_id::text||'/'||c.id::text||'.pdf',
    'changes',coalesce((select jsonb_agg(jsonb_build_object('state',r.state,'requested_at',r.requested_at,'resolved_at',r.resolved_at))
      from app_private.certificate_changes r where r.certificate_id=c.id),'[]'))
  from app_private.certificates c where c.id=$1 and app_private.admin_can('certificates')
$$;

create function public.admin_certificate_storage(object_name text) returns boolean
language sql stable security definer set search_path='' as $$
  select app_private.admin_can('certificates') and exists(select 1 from app_private.certificates c
    where c.revoked_at is null and c.user_id::text||'/'||c.id::text||'.pdf'=object_name)
$$;
create policy certificate_operator_pdf on storage.objects for select to authenticated
  using(bucket_id='kursavio-private-certificates' and public.admin_certificate_storage(name));

create index admin_support_operator_time on app_private.support_messages(operator,created_at desc) where kind='customer';
create index admin_course_edits on app_private.course_editorial(changed_at desc);
create index admin_grants_user_expiry on public.course_entitlements(user_id,expires_at) where revoked_at is null;

create or replace function public.export_account() returns jsonb
language sql stable security definer set search_path='' as $$
  select public.export_account_stage4()||jsonb_build_object('support',coalesce((
    select jsonb_agg(to_jsonb(c)-'assignee'-'priority'-'source_key'||jsonb_build_object('messages',coalesce((
      select jsonb_agg(jsonb_build_object('id',m.id,'kind',m.kind,'body',m.body,'date',m.created_at) order by m.id)
      from app_private.support_messages m where m.case_id=c.id and m.kind in ('reply','customer')),'[]')) order by c.created_at desc)
    from app_private.support_cases c where c.user_id=auth.uid()),'[]'))
  where app_private.has_role('{student,editor,support,admin,superadmin}')
$$;

create function public.website_seo(path text) returns jsonb
language sql stable security definer set search_path='' as $$
  select x.content from app_private.website_editions x join app_private.website_entries e using(kind,slug)
  where x.kind='seo' and not e.archived and x.effective_at<=statement_timestamp() and x.content->>'path'=$1
  order by x.effective_at desc,x.edition desc limit 1
$$;
create index site_seo_path on app_private.website_editions((content->>'path'),effective_at desc) where kind='seo' and effective_at is not null;

create function public.platform_public_settings() returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('brand',coalesce((select jsonb_strip_nulls(jsonb_build_object(
    'name',nullif(k.value->>'name',''),'tagline',nullif(k.value->>'tagline',''),
    'logo',case when app_private.safe_public_image(k.value->>'logo') then nullif(k.value->>'logo','') end,
    'favicon',case when app_private.safe_public_image(k.value->>'favicon') then nullif(k.value->>'favicon','') end,
    'contact',case when k.value->>'contact' ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then k.value->>'contact' end
  )) from app_private.admin_settings k where k.key='brand'),'{}'),
    'registration',coalesce((select k.value->>'account_registration'<>'false' from app_private.admin_settings k where k.key='availability'),true))
$$;

revoke all on function public.admin_certificate_file(uuid),public.admin_certificate_storage(text),public.website_seo(text),public.platform_public_settings() from public,anon,authenticated;
grant execute on function public.admin_certificate_file(uuid),public.admin_certificate_storage(text) to authenticated;
grant execute on function public.website_seo(text),public.platform_public_settings() to anon,authenticated;

create or replace function app_private.assessment_user() returns uuid
language sql stable security definer set search_path='' as $$
  select u.id from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null
    and not exists(select 1 from app_private.account_suspensions s where s.user_id=u.id)
$$;

create function app_private.registration_available() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if exists(select 1 from app_private.admin_settings k where k.key='availability' and k.value->>'account_registration'='false')
    then raise exception 'registration_disabled' using errcode='23514'; end if;
  return new;
end
$$;
revoke all on function app_private.registration_available() from public,anon,authenticated;
create trigger kursavio_registration_available before insert on auth.users for each row execute function app_private.registration_available();

create or replace function public.lms_outline(course_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select app_private.lms_card(c,v) || jsonb_build_object('modules', case when app_private.lms_can_open(c.id) then (
    select coalesce(jsonb_agg(jsonb_build_object('number',m.position,'title',m.outline_title,'lessons',(
      select coalesce(jsonb_agg(jsonb_build_object(
        'slug',l.lms_slug,'number',l.position,'title',case when l.lms_published then l.outline_title else 'Lekcja niedostępna' end,'minutes',l.minutes,'format',l.format,
        'available',l.lms_published and coalesce(b.lms_content is not null or length(b.markdown)>0,false),
        'required',l.required,'completed',p.completed_at is not null) order by l.position),'[]'::jsonb)
      from public.lessons l left join public.lesson_bodies b on (b.course_id,b.version,b.module_position,b.position)=(l.course_id,l.version,l.module_position,l.position)
      left join public.learning_progress p on
        (p.user_id,p.course_id,p.version,p.module_position,p.lesson_position) =
        (auth.uid(),l.course_id,l.version,l.module_position,l.position)
      where (l.course_id,l.version,l.module_position) = (m.course_id,m.version,m.position) and l.lms_slug is not null
    )) order by m.position),'[]'::jsonb)
    from public.modules m where (m.course_id,m.version) = (c.id,v.version)
  ) else '[]'::jsonb end)
  from public.courses c join public.course_versions v on (v.course_id,v.version) = (c.id,c.current_version)
  join public.categories cat on cat.id=c.category_id
  where c.slug=course_slug and c.status='published' and v.lms_enabled and c.access <> 'public_sample'
    and app_private.assessment_user() is not null and (app_private.lms_can_open(c.id) or (cat.visible and c.archived_at is null and c.access='account_free')
      or exists(select 1 from public.enrollments e where e.user_id=auth.uid() and e.course_id=c.id)
      or (cat.visible and c.archived_at is null and exists(select 1 from public.products p where p.course_id=c.id)))
$$;


create function public.account_access_active() returns boolean language sql stable security definer set search_path='' as $$
  select app_private.assessment_user() is not null
$$;
revoke all on function public.account_access_active() from public,anon,authenticated;
grant execute on function public.account_access_active() to authenticated;
do $$
declare item text;
begin
  foreach item in array array['profiles','user_roles','consents','account_deletion_requests','favorites','enrollments','course_entitlements','learning_progress','lms_notes','lms_bookmarks','lms_feedback']
  loop
    execute format('create policy active_account_required on public.%I as restrictive for all to authenticated using ((select public.account_access_active())) with check ((select public.account_access_active()))', item);
  end loop;
end
$$;
