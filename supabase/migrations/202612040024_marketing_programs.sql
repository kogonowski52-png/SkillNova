create table app_private.referral_accounts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid unique references auth.users on delete set null,
  created_at timestamptz not null default now()
);
create table app_private.marketing_referrals (
  id uuid primary key default gen_random_uuid(),
  link_id uuid not null references app_private.referral_accounts,
  buyer_id uuid unique references auth.users on delete set null,
  discount_id uuid unique references app_private.discount_rules on delete set null,
  reward_id uuid unique references app_private.discount_rules on delete set null,
  order_id uuid unique references app_private.orders,
  status text not null default 'joined' check(status in ('joined','qualified','rewarded','rejected','review')),
  policy text not null default '10-test-1',
  due_at timestamptz,
  created_at timestamptz not null default now()
);
create index referral_due on app_private.marketing_referrals(due_at) where status='qualified';
create table app_private.marketing_rules (
  kind text primary key check(kind in ('cart','course_release','course_next','bundle_next','return_learning','monthly','path_next','premium_next')),
  enabled boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into app_private.marketing_rules(kind) values('cart'),('course_release'),('course_next'),('bundle_next'),
  ('return_learning'),('monthly'),('path_next'),('premium_next');
create table app_private.marketing_events (
  key text primary key,
  kind text not null,
  course_id text references public.courses,
  user_id uuid references auth.users on delete cascade,
  recorded_at timestamptz not null default now()
);
create index marketing_events_kind on app_private.marketing_events(kind,recorded_at);

create table app_private.marketing_creatives (
  id uuid primary key default gen_random_uuid(),
  kind text not null check(kind in ('landing','banner')),
  slug text not null check(slug~'^[a-z0-9][a-z0-9-]{2,90}$'),
  scope text not null check(scope in ('home','catalog','category','course','bundle','premium','landing')),
  title text not null check(length(title) between 5 and 140),
  blocks jsonb not null check(jsonb_typeof(blocks)='array' and jsonb_array_length(blocks) between 1 and 24),
  revision integer not null check(revision>0),
  starts_at timestamptz,
  ends_at timestamptz,
  priority integer not null default 0 check(priority between 0 and 1000),
  state text not null default 'draft' check(state in ('draft','active','archived')),
  actor uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  unique(kind,slug,revision),
  check(ends_at is null or (starts_at is not null and ends_at>starts_at))
);
create unique index marketing_creatives_current on app_private.marketing_creatives(kind,slug) where state='active';

do $$
declare t text;
begin
  foreach t in array array['referral_accounts','marketing_referrals','marketing_rules','marketing_events','marketing_creatives'] loop
    execute format('alter table app_private.%I enable row level security',t);
    execute format('revoke all on app_private.%I from public,anon,authenticated',t);
  end loop;
end
$$;

create function app_private.referral_code(target uuid, family text) returns text
language sql immutable set search_path='' as $$
  select family||'-'||upper(replace(target::text,'-',''))
$$;

create function public.marketing_customer(operation text,payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  who uuid:=app_private.assessment_user(); address text; link app_private.referral_accounts;
  referral app_private.marketing_referrals; rule_id uuid; contact app_private.marketing_contacts; other_code text;
begin
  if not app_private.commerce_enabled() or who is null or octet_length(payload::text)>4096 then return null; end if;
  select lower(u.email) into address from auth.users u where u.id=who;
  if address !~ '^[a-z0-9._+%-]+@(example|kursavio)\.test$'
    or exists(select 1 from app_private.account_suspensions s where s.user_id=who) then return null; end if;
  if operation='preferences' then
    select * into contact from app_private.marketing_contacts c where c.email=address and (c.user_id=who or c.user_id is null);
    return coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'purpose',a.purpose,'scope',a.scope,
      'confirmed',a.confirmed_at,'withdrawn',a.withdrawn_at) order by a.requested_at desc)
      from (select * from app_private.marketing_consents where contact_id=contact.id order by requested_at desc limit 50)a),'[]');
  end if;
  if not app_private.commerce_rate_limit(who,'marketing-account',25) then return jsonb_build_object('error','rate'); end if;
  if operation='subscribe' then
    perform app_private.marketing_subscribe(payload||jsonb_build_object('email',address,'source','account'));
    return jsonb_build_object('ok',true);
  end if;
  if operation='withdraw' then
    select * into contact from app_private.marketing_contacts c where c.email=address and (c.user_id=who or c.user_id is null);
    perform app_private.marketing_withdraw(contact.id,(payload->>'id')::uuid);
    return jsonb_build_object('ok',true);
  end if;
  if operation='link' then
    insert into app_private.referral_accounts(owner_id) values(who) on conflict do nothing;
  end if;
  if operation='join' then
    perform pg_advisory_xact_lock(hashtextextended('commerce-cart:'||who::text,0));
    other_code:=upper(trim(coalesce(payload->>'code','')));
    select * into link from app_private.referral_accounts l where l.owner_id is not null and l.owner_id<>who
      and l.id=case when other_code~'^POLEC-[0-9A-F]{32}$' then substring(other_code from 7)::uuid end;
    if not found or exists(select 1 from app_private.orders o where o.buyer_id=who and o.environment='test'
        and (o.status='paid' or (o.status in ('pending','failed') and o.expires_at>now()))) then
      return jsonb_build_object('error','referral'); end if;
    select * into referral from app_private.marketing_referrals r where r.buyer_id=who;
    if found then
      return jsonb_build_object('ok',referral.link_id=link.id,'existing',true);
    end if;
    if (select count(*) from app_private.marketing_referrals r where r.link_id=link.id)>=100 then
      return jsonb_build_object('error','referral'); end if;
    insert into app_private.marketing_referrals(link_id,buyer_id) values(link.id,who) returning * into referral;
    insert into app_private.discount_rules(code,revision,mode,value,minimum,starts_at,ends_at,capacity,customer_limit,first_order,buyer_id,state)
      values(app_private.referral_code(referral.id,'WITAJ'),1,'percent',10,2999,now(),now()+interval '30 days',1,1,true,who,'active')
      returning id into rule_id;
    update app_private.marketing_referrals set discount_id=rule_id where id=referral.id;
    return jsonb_build_object('ok',true);
  end if;
  if operation not in ('read','link') then return null; end if;
  select * into link from app_private.referral_accounts l where l.owner_id=who;
  return jsonb_build_object('link',app_private.referral_code(link.id,'POLEC'),
    'received',(select jsonb_build_object('code',d.code,'status',r.status) from app_private.marketing_referrals r
      join app_private.discount_rules d on d.id=r.discount_id where r.buyer_id=who),
    'history',(select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'created',r.created_at,'status',r.status,
      'reward',case when r.status='rewarded' then d.code end) order by r.created_at desc),'[]')
      from (select * from app_private.marketing_referrals x where x.link_id=link.id order by x.created_at desc limit 100)r
      left join app_private.discount_rules d on d.id=r.reward_id));
exception when invalid_text_representation then return null;
end
$$;

create function app_private.referral_tick() returns void
language plpgsql set search_path='' as $$
declare row_item record; rule_id uuid;
begin
  update app_private.marketing_referrals r set order_id=o.id,status='qualified',due_at=o.fulfilled_at+interval '168 hours'
    from app_private.discount_uses u join app_private.orders o on o.id=u.order_id
    where r.discount_id=u.rule_id and r.status='joined' and o.environment='test' and o.status='paid' and o.fulfillment='fulfilled'
      and o.buyer_id=r.buyer_id and o.subtotal_grosze>=2999;
  update app_private.marketing_referrals r set status='rejected'
    where r.status='qualified' and exists(select 1 from app_private.payment_refunds f join app_private.finance_payments pay
     on (pay.provider,pay.event_id)=(f.provider,f.payment_event_id)
     where f.order_id=r.order_id and f.status='completed' and pay.outcome='applied');
  for row_item in select r.*,l.owner_id from app_private.marketing_referrals r join app_private.referral_accounts l on l.id=r.link_id
    where r.status='qualified' and r.due_at<=statement_timestamp() order by r.due_at,r.id limit 50 for update of r skip locked loop
    if row_item.owner_id is null or exists(select 1 from app_private.payment_refunds f where f.order_id=row_item.order_id and f.status='completed') then
      update app_private.marketing_referrals set status='rejected' where id=row_item.id;
      continue;
    end if;
    insert into app_private.discount_rules(code,revision,mode,value,minimum,starts_at,ends_at,capacity,customer_limit,buyer_id,state)
      values(app_private.referral_code(row_item.id,'NAGRODA'),1,'amount',1000,2999,now(),now()+interval '30 days',1,1,row_item.owner_id,'active')
      returning id into rule_id;
    update app_private.marketing_referrals set reward_id=rule_id,status='rewarded' where id=row_item.id;
  end loop;
end
$$;

create function app_private.referral_refund() returns trigger
language plpgsql set search_path='' as $$
begin
  if new.status<>'completed' or new.status=old.status then return new; end if;
  -- Correct only the primary payment used to qualify the order.
  if not exists(select 1 from app_private.finance_payments f where (f.provider,f.event_id)=(new.provider,new.payment_event_id)
    and f.outcome='applied') then return new; end if;
  update app_private.marketing_referrals r set status=case when r.reward_id is null then 'rejected' else 'review' end
    where r.status in ('qualified','rewarded') and r.order_id=new.order_id;
  update app_private.discount_rules d set state='archived' from app_private.marketing_referrals r
    where r.order_id=new.order_id and r.status='review' and d.id=r.reward_id and not exists(
      select 1 from app_private.discount_uses u join app_private.orders o on o.id=u.order_id
      where u.rule_id=d.id and (o.status='paid' or (o.status in ('pending','failed') and u.expires_at>now())));
  return new;
end
$$;
create trigger marketing_referral_refund after update of status on app_private.payment_refunds
  for each row execute function app_private.referral_refund();

create function app_private.marketing_course_event() returns trigger
language plpgsql set search_path='' as $$
begin
  if not app_private.commerce_enabled() then return new; end if;
  if tg_table_name='courses' then
    if new.status='published' and old.status<>'published' then
      insert into app_private.marketing_events(key,kind,course_id)
        values('release:'||new.id||':'||new.current_version,'course_release',new.id) on conflict do nothing;
    end if;
  elsif new.completed_at is not null and app_private.course_lessons_complete(new.user_id,new.course_id,new.version) then
    insert into app_private.marketing_events(key,kind,course_id,user_id)
      values('complete:'||new.user_id||':'||new.course_id||':'||new.version,'course_next',new.course_id,new.user_id) on conflict do nothing;
  end if;
  return new;
end
$$;
create trigger marketing_course_release after update of status on public.courses
  for each row execute function app_private.marketing_course_event();
create trigger marketing_course_complete after insert or update of completed_at on public.learning_progress
  for each row execute function app_private.marketing_course_event();

revoke all on function app_private.referral_code(uuid,text),app_private.referral_tick(),app_private.referral_refund(),
  app_private.marketing_course_event(),public.marketing_customer(text,jsonb) from public,anon,authenticated;
grant execute on function public.marketing_customer(text,jsonb) to authenticated;
