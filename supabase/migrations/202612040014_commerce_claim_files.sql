create table app_private.customer_claim_files (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references app_private.customer_claims,
  byte_size integer not null check(byte_size between 6 and 786432),
  sha256 text not null check(sha256 ~ '^[0-9a-f]{64}$'),
  actor uuid not null,
  created_at timestamptz not null default now()
);
create index customer_claim_files_claim on app_private.customer_claim_files(claim_id,created_at);
alter table app_private.customer_claim_files enable row level security;
revoke all on app_private.customer_claim_files from public,anon,authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('kursavio-private-claims','kursavio-private-claims',false,786432,array['application/pdf'])
on conflict (id) do nothing;

create function public.commerce_claim_files(operation text, claim uuid, file uuid default null, payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=app_private.assessment_user();
  c app_private.customer_claims;
  buyer uuid;
  size_bytes integer;
begin
  if actor is null or not app_private.commerce_enabled() or octet_length(payload::text)>1024 then return null; end if;
  select * into c from app_private.customer_claims where id=claim for update;
  if not found then return null; end if;
  select o.buyer_id into buyer from app_private.orders o where o.id=c.order_id and o.environment='test';
  if not found or (buyer is distinct from actor and not app_private.admin_can('sales_support')) then return null; end if;
  if operation='list' then
    return (select coalesce(jsonb_agg(jsonb_build_object('id',f.id,'size',f.byte_size,'date',f.created_at) order by f.created_at),'[]')
      from app_private.customer_claim_files f where f.claim_id=claim);
  end if;
  if operation='read' then
    return (select jsonb_build_object('id',f.id,'size',f.byte_size) from app_private.customer_claim_files f where (f.id,f.claim_id)=(file,claim));
  end if;
  if c.status='closed' or not app_private.commerce_rate_limit(actor,'finance-attachment',12) then return null; end if;
  if (select count(*) from app_private.customer_claim_files where claim_id=claim)>=6 then return null; end if;
  if operation='prepare' then return jsonb_build_object('allowed',true); end if;
  if operation='register' and file is not null then
    size_bytes:=(payload->>'size')::integer;
    if size_bytes not between 6 and 786432 or not exists(select 1 from storage.objects s where s.bucket_id='kursavio-private-claims'
      and s.name=claim::text||'/'||file::text||'.pdf' and s.metadata->>'mimetype'='application/pdf' and s.metadata->>'size'=size_bytes::text)
      then return null; end if;
    insert into app_private.customer_claim_files(id,claim_id,byte_size,sha256,actor)
      values(file,claim,size_bytes,payload->>'sha256',actor) on conflict do nothing;
    return jsonb_build_object('id',file);
  end if;
  return null;
end
$$;
revoke all on function public.commerce_claim_files(text,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.commerce_claim_files(text,uuid,uuid,jsonb) to authenticated;
