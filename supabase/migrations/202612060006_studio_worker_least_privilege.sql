create or replace function app_private.is_studio_worker()
returns boolean language sql stable set search_path='' as $$
  select app_private.assessment_user() is not null
    and exists (
      select 1
      from app_private.studio_workers w
      join public.user_roles r on r.user_id=w.user_id
      where w.user_id=auth.uid() and w.enabled and r.role='student'
    )
$$;
