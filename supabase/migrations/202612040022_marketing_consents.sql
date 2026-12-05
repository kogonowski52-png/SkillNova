-- The isolated commerce secret authenticates internal calls in a distinct HMAC domain.
create table app_private.marketing_settings (
  singleton boolean primary key default true check(singleton),
  paused boolean not null default true,
  weekly_limit integer not null default 3 check(weekly_limit between 1 and 3),
  google_budget integer not null default 70000 check(google_budget>=0),
  meta_budget integer not null default 30000 check(meta_budget>=0)
);
insert into app_private.marketing_settings default values;

create table app_private.marketing_contacts (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check(email ~ '^[a-z0-9._+%-]+@(example|kursavio)\.test$' and length(email)<=180),
  user_id uuid unique references auth.users on delete set null,
  status text not null default 'pending' check(status in ('pending','active','unsubscribed','undeliverable','blocked')),
  created_at timestamptz not null default now()
);
create table app_private.marketing_consent_versions (
  purpose text not null check(purpose in ('newsletter','offers','cart','interest','attribution')),
  version text not null,
  channel text not null check(channel in ('email','site')),
  body text not null check(length(body) between 20 and 4000),
  environment text not null check(environment='test'),
  primary key(purpose,version)
);
insert into app_private.marketing_consent_versions values
  ('newsletter','10-test-1','email','Chcę otrzymywać newsletter Kursavio z poradami i wiadomościami o Akademii. W próbie poczta trafia do Mailpit.','test'),
  ('interest','10-test-1','email','Chcę otrzymać wiadomość o udostępnieniu wskazanego kursu. Zapis dotyczy tylko tej zapowiedzi.','test'),
  ('offers','10-test-1','email','Chcę otrzymywać osobne wiadomości o ofertach Kursavio i propozycjach dalszej nauki.','test'),
  ('cart','10-test-1','email','Chcę otrzymać do dwóch przypomnień o zawartości mojego koszyka.','test'),
  ('attribution','10-test-1','site','Zgadzam się na zapis oznaczeń źródła kampanii przy moim testowym zamówieniu.','test');

create table app_private.marketing_consents (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid not null references app_private.marketing_contacts,
  purpose text not null,
  scope text not null default '',
  version text not null,
  source text not null check(source in ('newsletter','course','preferences','account','checkout')),
  requested_at timestamptz not null default now(),
  confirmed_at timestamptz,
  withdrawn_at timestamptz,
  confirmation_hash text unique check(confirmation_hash ~ '^[a-f0-9]{64}$'),
  expires_at timestamptz not null default (now()+interval '48 hours'),
  foreign key(purpose,version) references app_private.marketing_consent_versions,
  check((purpose='interest' and scope~'^SN-[0-9]{3,5}$') or (purpose<>'interest' and scope=''))
);
create unique index marketing_one_current_consent on app_private.marketing_consents(contact_id,purpose,scope)
  where withdrawn_at is null;
create index marketing_consent_segment on app_private.marketing_consents(purpose,scope,contact_id)
  where withdrawn_at is null and confirmed_at is not null;

create table app_private.marketing_campaigns (
  id uuid primary key default gen_random_uuid(),
  label text not null check(length(label) between 5 and 140),
  subject text not null check(length(subject) between 5 and 140 and subject !~ '[[:cntrl:]]'),
  preheader text not null check(length(preheader)<=180),
  purpose text not null check(purpose in ('newsletter','offers','interest')),
  segment text not null check(segment in ('all','excel','ai','grafika','course','bundle','premium','expired','interest')),
  scope text not null default '',
  blocks jsonb not null check(jsonb_typeof(blocks)='array' and jsonb_array_length(blocks) between 1 and 24),
  revision integer not null default 1,
  max_recipients integer not null check(max_recipients between 1 and 1000),
  state text not null default 'draft' check(state in ('draft','previewed','approved','scheduled','queued','paused','completed','cancelled')),
  created_by uuid references auth.users on delete set null,
  approved_by uuid references auth.users on delete set null,
  planned_at timestamptz,
  created_at timestamptz not null default now(),
  check((purpose='interest' and segment='interest' and scope~'^SN-[0-9]{3,5}$')
    or (purpose<>'interest' and segment<>'interest' and scope=''))
);
create table app_private.marketing_jobs (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid not null references app_private.marketing_contacts,
  consent_id uuid references app_private.marketing_consents,
  campaign_id uuid references app_private.marketing_campaigns,
  key text not null unique,
  kind text not null check(kind in ('confirm','preview','welcome','campaign','cart','course_release','course_next','bundle_next','return_learning','monthly','path_next','premium_next')),
  context jsonb not null default '{}',
  due_at timestamptz not null default now(),
  attempts integer not null default 0,
  lease uuid,
  leased_until timestamptz,
  sent_at timestamptz,
  cancelled_at timestamptz,
  exhausted_at timestamptz,
  check((lease is null)=(leased_until is null))
);
create index marketing_pending_jobs on app_private.marketing_jobs(due_at,id)
  where sent_at is null and cancelled_at is null and exhausted_at is null;
create index marketing_jobs_contact on app_private.marketing_jobs(contact_id,sent_at);
create index marketing_jobs_campaign on app_private.marketing_jobs(campaign_id) where campaign_id is not null;

do $$
declare t text;
begin
  foreach t in array array['marketing_settings','marketing_contacts','marketing_consent_versions',
    'marketing_consents','marketing_campaigns','marketing_jobs'] loop
    execute format('alter table app_private.%I enable row level security',t);
    execute format('revoke all on app_private.%I from public,anon,authenticated',t);
  end loop;
end
$$;

create function app_private.marketing_key(domain text,target uuid) returns text
language sql stable set search_path='' as $$
  select target::text||'.'||encode(extensions.hmac(convert_to('kursavio-marketing:'||domain||':'||target,'UTF8'),
    decode(c.machine_key,'hex'),'sha256'),'hex') from app_private.commerce_test_config c where c.singleton
$$;

create function app_private.marketing_contact_for_key(token text) returns uuid
language sql stable set search_path='' as $$
  select c.id from app_private.marketing_contacts c
  where c.id=case when token~'^[0-9a-f-]{36}\.[0-9a-f]{64}$' then split_part(token,'.',1)::uuid end
    and app_private.commerce_digest(app_private.marketing_key('preferences',c.id))=app_private.commerce_digest(token)
$$;

create function app_private.marketing_withdraw(who uuid,target uuid default null) returns void
language plpgsql set search_path='' as $$
begin
  perform 1 from app_private.marketing_contacts c where c.id=who for update;
  update app_private.marketing_consents c set withdrawn_at=clock_timestamp(),confirmation_hash=null
    where c.contact_id=who and c.withdrawn_at is null and (target is null or c.id=target);
  update app_private.marketing_jobs j set cancelled_at=clock_timestamp(),lease=null,leased_until=null
    where j.contact_id=who and j.sent_at is null and j.cancelled_at is null and (target is null or j.consent_id=target);
  update app_private.marketing_contacts c set status=case when exists(
    select 1 from app_private.marketing_consents a where a.contact_id=who and a.withdrawn_at is null
      and a.confirmed_at is not null) then 'active' else 'unsubscribed' end
    where c.id=who and c.status not in ('blocked','undeliverable');
end
$$;

create function app_private.marketing_detach_account() returns trigger
language plpgsql security definer set search_path='' as $$
declare who uuid;
begin
  if tg_op='UPDATE' and old.email is not distinct from new.email then return new; end if;
  select id into who from app_private.marketing_contacts where user_id=old.id;
  if who is not null then
    perform app_private.marketing_withdraw(who);
    update app_private.marketing_contacts set user_id=null where id=who;
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end
$$;
create trigger marketing_account_email after update of email on auth.users
  for each row execute function app_private.marketing_detach_account();
create trigger marketing_account_deleted before delete on auth.users
  for each row execute function app_private.marketing_detach_account();

create function app_private.marketing_subscribe(payload jsonb) returns void
language plpgsql set search_path='' as $$
declare
  address text:=lower(btrim(coalesce(payload->>'email','')));
  intention text:=payload->>'purpose'; target text:=coalesce(payload->>'scope','');
  location text:=payload->>'source'; contact app_private.marketing_contacts; consent_id uuid; previous record;
begin
  if not app_private.commerce_enabled() or address !~ '^[a-z0-9._+%-]+@(example|kursavio)\.test$' or length(address)>180
    or payload->'accepted' is distinct from 'true'::jsonb or intention is null
    or intention not in ('newsletter','offers','cart','interest','attribution')
    or location not in ('newsletter','course','preferences','account','checkout')
    or payload->>'version' is distinct from '10-test-1'
    or (intention<>'interest' and target<>'') or (intention='interest' and not exists(
      select 1 from public.courses c join public.categories x on x.id=c.category_id and x.visible
      where c.id=target and c.status='coming_soon' and c.archived_at is null))
    then return; end if;
  insert into app_private.marketing_contacts(email) values(address) on conflict do nothing;
  select * into contact from app_private.marketing_contacts c where c.email=address for update;
  if contact.status in ('blocked','undeliverable') then return; end if;
  if (select count(*) from app_private.marketing_consents x where x.contact_id=contact.id
    and x.requested_at>statement_timestamp()-interval '24 hours')>=8 then return; end if;
  select * into previous from app_private.marketing_consents x where (x.contact_id,x.purpose,x.scope)=(contact.id,intention,target)
    and x.withdrawn_at is null;
  if found then
    if previous.confirmed_at is not null or previous.requested_at>statement_timestamp()-interval '15 minutes' then return; end if;
    perform app_private.marketing_withdraw(contact.id,previous.id);
  end if;
  insert into app_private.marketing_consents(contact_id,purpose,scope,version,source)
    values(contact.id,intention,target,'10-test-1',location) returning id into consent_id;
  update app_private.marketing_consents set confirmation_hash=app_private.commerce_digest(app_private.marketing_key('confirm',consent_id))
    where id=consent_id;
  insert into app_private.marketing_jobs(contact_id,consent_id,key,kind)
    values(contact.id,consent_id,'confirm:'||consent_id,'confirm');
  update app_private.marketing_contacts c set status='pending' where c.id=contact.id and c.status='unsubscribed';
end
$$;

create function app_private.marketing_confirm(token text) returns boolean
language plpgsql set search_path='' as $$
declare c app_private.marketing_consents; record_contact app_private.marketing_contacts;
begin
  if token is null or token !~ '^[0-9a-f-]{36}\.[0-9a-f]{64}$' then return false; end if;
  select * into c from app_private.marketing_consents x where x.confirmation_hash=app_private.commerce_digest(token);
  if not found then return false; end if;
  select * into record_contact from app_private.marketing_contacts x where x.id=c.contact_id for update;
  if record_contact.status in ('blocked','undeliverable') then return false; end if;
  update app_private.marketing_consents x set confirmed_at=now(),confirmation_hash=null where x.id=c.id
    and x.confirmation_hash=app_private.commerce_digest(token) and x.withdrawn_at is null
    and x.expires_at>statement_timestamp() and x.confirmed_at is null;
  if not found then return false; end if;
  update app_private.marketing_contacts x set status='active',
    user_id=(select u.id from auth.users u where lower(u.email)=x.email and u.email_confirmed_at is not null limit 1)
    where x.id=c.contact_id;
  if c.purpose='newsletter' then
    insert into app_private.marketing_jobs(contact_id,consent_id,key,kind)
      values(c.contact_id,c.id,'welcome:'||c.contact_id,'welcome') on conflict do nothing;
  end if;
  return true;
end
$$;

revoke all on function app_private.marketing_key(text,uuid),app_private.marketing_contact_for_key(text),
  app_private.marketing_withdraw(uuid,uuid),app_private.marketing_detach_account(),
  app_private.marketing_subscribe(jsonb),app_private.marketing_confirm(text) from public,anon,authenticated;
