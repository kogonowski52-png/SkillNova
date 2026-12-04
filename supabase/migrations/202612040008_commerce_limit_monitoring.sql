create table app_private.commerce_limit_versions (
  id uuid primary key default gen_random_uuid(),
  environment text not null default 'test' check(environment='test'),
  year integer not null check(year between 2026 and 2100),
  revision integer not null check(revision>0),
  period text not null default 'quarter' check(period='quarter'),
  ceiling_grosze bigint not null check(ceiling_grosze between 1 and 100000000),
  source text not null check(source in ('https://podatki.gov.pl/poradniki-i-informatory/dzialalnosc-nierejestrowana','https://www.podatki.gov.pl/poradniki-i-informatory/dzialalnosc-nierejestrowana')),
  updated_at timestamptz not null default now(),
  approved_at timestamptz,
  created_by uuid references auth.users on delete set null,
  unique(environment,year,revision)
);
create table app_private.commerce_reporting_entries (
  id uuid primary key default gen_random_uuid(),
  environment text not null default 'test' check(environment='test'),
  kind text not null check(kind in ('accrued','other_accrued','accrued_correction','fee','refund','payout')),
  amount_grosze bigint not null check(amount_grosze between 1 and 100000000),
  effective_on date not null check(effective_on between '2026-01-01' and '2100-12-31'),
  note text not null check(length(note) between 8 and 180),
  recorded_at timestamptz not null default now(),
  actor uuid references auth.users on delete set null
);
create index reporting_entries_date on app_private.commerce_reporting_entries(environment,effective_on,recorded_at desc);
alter table app_private.commerce_limit_versions enable row level security;
alter table app_private.commerce_reporting_entries enable row level security;
revoke all on app_private.commerce_limit_versions,app_private.commerce_reporting_entries from public,anon,authenticated;

create function public.commerce_limit(operation text, payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  day date:=(statement_timestamp() at time zone 'Europe/Warsaw')::date;
  period_start date:=date_trunc('quarter',day::timestamp)::date;
  period_end date:=(period_start+interval '3 months')::date;
  cap app_private.commerce_limit_versions;
  input_year integer;
  actor uuid:=app_private.assessment_user();
  saved uuid;
  figures jsonb;
  accrued bigint;
begin
  perform app_private.admin_need(case when operation='report' then 'sales_ops' else 'owner' end,operation<>'report');
  if not app_private.commerce_enabled() or octet_length(payload::text)>2048 then return null; end if;
  if operation='configure' then
    if not app_private.commerce_rate_limit(actor,'limit-configure',8) then return null; end if;
    input_year:=(payload->>'year')::integer;
    perform pg_advisory_xact_lock(hashtextextended('commerce-limit-test:'||input_year::text,0));
    insert into app_private.commerce_limit_versions(year,revision,ceiling_grosze,source,approved_at,created_by)
    select input_year,1+coalesce(max(v.revision),0),(payload->>'amount')::bigint,payload->>'source',
      case when payload->'approved'='true'::jsonb then now() end,actor
      from app_private.commerce_limit_versions v where v.year=input_year and v.environment='test' returning id into saved;
    perform app_private.admin_audit_event('commerce_limit_version',saved::text,'{"environment":"test"}');
    return jsonb_build_object('id',saved);
  end if;
  if operation='entry' then
    if not app_private.commerce_rate_limit(actor,'limit-entry',20) then return null; end if;
    insert into app_private.commerce_reporting_entries(kind,amount_grosze,effective_on,note,actor)
    values(payload->>'kind',(payload->>'amount')::bigint,(payload->>'date')::date,trim(payload->>'note'),actor) returning id into saved;
    perform app_private.admin_audit_event('commerce_limit_entry',saved::text,'{"environment":"test"}');
    return jsonb_build_object('id',saved);
  end if;
  if operation<>'report' then return null; end if;
  select * into cap from app_private.commerce_limit_versions v where v.environment='test' and v.year=extract(year from day)
    order by (v.approved_at is not null) desc,v.revision desc limit 1;
  select jsonb_build_object('accrued',coalesce(sum(amount_grosze) filter(where kind='accrued'),0),
    'other',coalesce(sum(amount_grosze) filter(where kind='other_accrued'),0),
    'corrections',coalesce(sum(amount_grosze) filter(where kind='accrued_correction'),0),
    'fees',coalesce(sum(amount_grosze) filter(where kind='fee'),0),'refunds',coalesce(sum(amount_grosze) filter(where kind='refund'),0),
    'payouts',coalesce(sum(amount_grosze) filter(where kind='payout'),0)) into figures
    from app_private.commerce_reporting_entries e where e.environment='test' and e.effective_on>=period_start and e.effective_on<period_end;
  accrued:=(figures->>'accrued')::bigint+(figures->>'other')::bigint-(figures->>'corrections')::bigint;
  return figures||jsonb_build_object('quarter',extract(quarter from day),'year',extract(year from day),'periodStart',period_start,'periodEnd',period_end,
    'limit',case when cap.id is not null then to_jsonb(cap)-'created_by'-'id' end,
    'estimate',accrued,'remaining',case when cap.id is not null then greatest(0,cap.ceiling_grosze-accrued) end,
    'threshold',case when cap.id is not null then (select max(p) from unnest(array[0,70,85,95,100]) p where p=0 or accrued*100>=cap.ceiling_grosze*p) end,
    'ordered',(select coalesce(sum(o.total_grosze),0) from app_private.orders o where o.environment='test'
      and (o.created_at at time zone 'Europe/Warsaw')::date>=period_start and (o.created_at at time zone 'Europe/Warsaw')::date<period_end),
    'confirmed',(select coalesce(sum(a.amount_grosze),0) from app_private.payment_attempts a join app_private.orders o on o.id=a.order_id where o.environment='test'
      and a.status='paid' and (a.paid_at at time zone 'Europe/Warsaw')::date>=period_start and (a.paid_at at time zone 'Europe/Warsaw')::date<period_end),
    'overpaid',(select coalesce(sum(e.amount_grosze),0) from app_private.payment_events e where e.environment='test' and e.outcome='duplicate_payment'
      and (e.received_at at time zone 'Europe/Warsaw')::date>=period_start and (e.received_at at time zone 'Europe/Warsaw')::date<period_end),
    'entries',(select coalesce(jsonb_agg(to_jsonb(x) order by x.recorded_at desc),'[]') from (
      select e.kind,e.amount_grosze,e.effective_on,e.note,e.recorded_at from app_private.commerce_reporting_entries e
      where e.environment='test' and e.effective_on>=period_start and e.effective_on<period_end order by e.recorded_at desc limit 25) x));
exception when check_violation or not_null_violation or invalid_text_representation or numeric_value_out_of_range or datetime_field_overflow or invalid_datetime_format then
  return null;
end
$$;

revoke all on function public.commerce_limit(text,jsonb) from public,anon,authenticated;
grant execute on function public.commerce_limit(text,jsonb) to authenticated;
