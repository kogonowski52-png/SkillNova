create type public.account_role as enum ('student', 'editor', 'support', 'admin', 'superadmin');
create type public.legal_kind as enum ('terms', 'privacy');
create type public.consent_kind as enum ('terms', 'privacy', 'marketing');

create table public.profiles (
  user_id uuid primary key references auth.users on delete cascade,
  first_name text not null default '' check (char_length(first_name) <= 80),
  last_name text check (char_length(last_name) <= 100),
  communication boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.user_roles (
  user_id uuid primary key references auth.users on delete cascade,
  role public.account_role not null default 'student'
);
create table public.legal_documents (
  kind public.legal_kind not null,
  version text not null check (version ~ '^[a-zA-Z0-9._-]{1,60}$'),
  title text not null check (char_length(title) between 1 and 200),
  body text not null check (char_length(body) between 1 and 100000),
  approved_at timestamptz,
  withdrawn_at timestamptz,
  check (withdrawn_at is null or (approved_at is not null and withdrawn_at >= approved_at)),
  primary key (kind, version)
);
create table public.consents (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  kind public.consent_kind not null,
  document_kind public.legal_kind,
  document_version text,
  granted boolean not null,
  recorded_at timestamptz not null default now(),
  foreign key (document_kind, document_version) references public.legal_documents match full,
  check ((kind = 'marketing' and document_kind is null) or
    (document_kind is not null and kind::text = document_kind::text and granted))
);
create index consents_user_kind on public.consents(user_id, kind, id desc);
create table public.account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  state text not null default 'pending' check (state in ('pending','completed','declined')),
  requested_at timestamptz not null default now()
);
create unique index one_deletion_request_pending on public.account_deletion_requests(user_id) where state = 'pending';
create table public.admin_audit (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users on delete set null,
  subject_id uuid references auth.users on delete set null,
  action text not null,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

do $$
declare item text;
begin
  foreach item in array array['profiles','user_roles','legal_documents','consents','account_deletion_requests','admin_audit']
  loop
    execute format('alter table public.%I enable row level security', item);
    execute format('revoke all on public.%I from anon, authenticated, public', item);
  end loop;
end
$$;
grant select on public.profiles, public.user_roles, public.consents, public.account_deletion_requests to authenticated;
grant update(first_name, last_name, communication) on public.profiles to authenticated;
create policy profile_read on public.profiles for select to authenticated using (user_id = (select auth.uid()));
create policy profile_update on public.profiles for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_role on public.user_roles for select to authenticated using (user_id = (select auth.uid()));
create policy own_consent on public.consents for select to authenticated using (user_id = (select auth.uid()));
create policy own_deletion on public.account_deletion_requests for select to authenticated using (user_id = (select auth.uid()));

create function app_private.preserve_document_version() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if old.approved_at is not null and (new.kind, new.version, new.title, new.body, new.approved_at)
    is distinct from (old.kind, old.version, old.title, old.body, old.approved_at) then
    raise exception 'publish_a_new_document_version';
  end if;
  return new;
end
$$;
revoke all on function app_private.preserve_document_version() from public, anon, authenticated;
create trigger immutable_approved_document before update on public.legal_documents
for each row execute function app_private.preserve_document_version();

create function app_private.current_documents() returns setof public.legal_documents
language sql stable set search_path = ''
as $$
  select distinct on (d.kind) d.*
  from public.legal_documents d where d.approved_at <= statement_timestamp() and d.withdrawn_at is null
  order by d.kind, d.approved_at desc, d.version desc
$$;

create function public.get_legal_documents()
returns table(kind public.legal_kind, version text, title text, body text)
language sql stable security definer set search_path = ''
as $$ select d.kind, d.version, d.title, d.body from app_private.current_documents() d $$;

create function app_private.create_account() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  terms text;
  privacy text;
  metadata jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  select version into terms from app_private.current_documents() where kind = 'terms';
  select version into privacy from app_private.current_documents() where kind = 'privacy';
  if terms is null or privacy is null
    or metadata->>'terms_version' is distinct from terms
    or metadata->>'privacy_version' is distinct from privacy then
    raise exception 'registration_documents_required';
  end if;
  insert into public.profiles(user_id, first_name)
    values (new.id, left(btrim(coalesce(metadata->>'first_name', '')), 80));
  insert into public.user_roles(user_id, role) values (new.id, 'student');
  insert into public.consents(user_id, kind, document_kind, document_version, granted) values
    (new.id, 'terms', 'terms', terms, true), (new.id, 'privacy', 'privacy', privacy, true);
  if metadata->'marketing' = 'true'::jsonb then
    insert into public.consents(user_id, kind, granted) values(new.id, 'marketing', true);
  end if;
  return new;
end
$$;
create trigger kursavio_account after insert on auth.users
for each row execute function app_private.create_account();

create function app_private.has_role(required public.account_role[]) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles r join auth.users u on u.id = r.user_id
    where r.user_id = auth.uid() and u.email_confirmed_at is not null and r.role = any(required)
  )
$$;

create function public.set_account_role(target uuid, new_role public.account_role) returns void
language plpgsql security definer set search_path = ''
as $$
declare before_role public.account_role;
begin
  lock table public.user_roles in share row exclusive mode;
  if not app_private.has_role(array['superadmin']::public.account_role[]) or target is null or target = auth.uid() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select r.role into before_role from public.user_roles r join auth.users u on u.id = r.user_id
    where r.user_id = target and u.email_confirmed_at is not null for update of r;
  if not found then raise exception 'account_unavailable'; end if;
  if before_role is distinct from new_role then
    update public.user_roles set role = new_role where user_id = target;
    insert into public.admin_audit(actor_id, subject_id, action, detail)
      values(auth.uid(), target, 'role_changed', jsonb_build_object('before', before_role, 'after', new_role));
  end if;
end
$$;

-- Bootstrap is callable only through a privileged SQL connection. Both bootstrap and ordinary changes are audited.
create function app_private.bootstrap_owner(target uuid) returns void
language plpgsql set search_path = ''
as $$
begin
  lock table public.user_roles in share row exclusive mode;
  if exists (select 1 from public.user_roles where role = 'superadmin') then raise exception 'owner_exists'; end if;
  update public.user_roles r set role = 'superadmin' from auth.users u
    where r.user_id = u.id and u.id = target and u.email_confirmed_at is not null;
  if not found then raise exception 'verified_account_required'; end if;
  insert into public.admin_audit(subject_id, action, detail) values(target, 'owner_bootstrapped', '{"role":"superadmin"}');
end
$$;

create function public.set_marketing_consent(granted boolean) returns void
language plpgsql security definer set search_path = ''
as $$
declare current_value boolean;
begin
  if auth.uid() is null or granted is null then raise exception 'forbidden' using errcode = '42501'; end if;
  perform 1 from public.profiles where user_id = auth.uid() for update;
  select c.granted into current_value from public.consents c where c.user_id = auth.uid() and c.kind = 'marketing' order by c.id desc limit 1;
  if coalesce(current_value, false) <> granted then
    insert into public.consents(user_id, kind, granted) values (auth.uid(), 'marketing', granted);
  end if;
end
$$;

create function public.request_account_deletion() returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode = '42501'; end if;
  insert into public.account_deletion_requests(user_id) values(auth.uid()) on conflict do nothing;
end
$$;

revoke all on function app_private.create_account(), app_private.current_documents(), app_private.has_role(public.account_role[]), app_private.bootstrap_owner(uuid) from public, anon, authenticated;
revoke all on function public.get_legal_documents(), public.set_account_role(uuid, public.account_role), public.set_marketing_consent(boolean), public.request_account_deletion() from public, anon, authenticated;
grant execute on function public.get_legal_documents() to anon, authenticated;
grant execute on function public.set_account_role(uuid, public.account_role), public.set_marketing_consent(boolean), public.request_account_deletion() to authenticated;
