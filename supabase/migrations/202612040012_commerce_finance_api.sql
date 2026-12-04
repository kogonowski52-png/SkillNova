create function app_private.finance_reserve(data jsonb, actor uuid) returns jsonb
language plpgsql set search_path='' as $$
declare
  o app_private.orders;
  p app_private.finance_payments;
  r app_private.payment_refunds;
  selected app_private.order_items;
  target uuid:=(data->>'order')::uuid;
  line uuid:=nullif(data->>'item','')::uuid;
  case_id uuid:=nullif(data->>'claim','')::uuid;
  key uuid:=(data->>'key')::uuid;
  digest text:=app_private.commerce_digest(data::text);
  mode text:=data->>'mode';
  reason text:=trim(data->>'reason');
  total bigint;
  reserved bigint;
  revoke_access boolean:=coalesce(data->'revoke'='true'::jsonb,false);
begin
  if key is null or mode is null or mode not in ('amount','order','item') or reason is null or length(reason) not between 8 and 600 then raise exception 'finance_input'; end if;
  select * into o from app_private.orders where id=target and environment='test' for update;
  if not found then return null; end if;
  select * into r from app_private.payment_refunds where (order_id,request_key)=(target,key);
  if found then
    if r.request_hash<>digest or r.requested_by<>actor then raise exception 'finance_idempotency'; end if;
    return jsonb_build_object('id',r.id,'duplicate',true);
  end if;
  select * into p from app_private.finance_payments e where (e.order_id,e.provider,e.event_id)=
    (target,data->>'provider',(data->>'payment')::uuid);
  if not found then raise exception 'finance_payment'; end if;
  if (mode<>'amount' or revoke_access) and p.outcome<>'applied' then raise exception 'finance_access_scope'; end if;
  if mode='order' then
    select sum(i.amount_grosze) into total from app_private.order_items i where i.order_id=target;
    if total is distinct from o.total_grosze then raise exception 'finance_allocation'; end if;
  elsif mode='item' then
    select * into selected from app_private.order_items i where (i.order_id,i.id)=(target,line);
    if not found then raise exception 'finance_allocation'; end if;
    total:=coalesce((nullif(data->>'amount',''))::bigint,selected.amount_grosze);
    select coalesce(sum(a.amount_grosze),0) into reserved from app_private.refund_allocations a
      join app_private.payment_refunds f on f.id=a.refund_id where a.item_id=line and f.status not in ('rejected','failed');
    if total+reserved>selected.amount_grosze then raise exception 'finance_allocation'; end if;
    if revoke_access and total<>selected.amount_grosze then raise exception 'finance_access_scope'; end if;
  else
    if revoke_access then raise exception 'finance_access_scope'; end if;
    total:=(data->>'amount')::bigint;
  end if;
  select coalesce(sum(amount_grosze),0) into reserved from app_private.payment_refunds f
    where (f.provider,f.payment_event_id)=(p.provider,p.event_id) and f.status not in ('rejected','failed');
  if total is null or total<=0 or total+reserved>p.amount_grosze then raise exception 'finance_capacity'; end if;
  if case_id is not null and not exists(select 1 from app_private.customer_claims c where (c.id,c.order_id)=(case_id,target)) then raise exception 'finance_case'; end if;
  insert into app_private.payment_refunds(order_id,provider,payment_event_id,gateway_account,external_payment,amount_grosze,reason,
    claim_id,request_key,request_hash,requested_by)
  values(o.id,p.provider,p.event_id,p.gateway_account,p.external_id,total,reason,case_id,key,digest,actor)
  returning * into r;
  if mode='order' then
    insert into app_private.refund_allocations(refund_id,order_id,item_id,amount_grosze,revoke_access)
      select r.id,i.order_id,i.id,i.amount_grosze,revoke_access from app_private.order_items i where i.order_id=o.id;
  elsif mode='item' then
    insert into app_private.refund_allocations values(r.id,o.id,line,total,revoke_access);
  end if;
  insert into app_private.refund_events(refund_id,status,actor,note) values(r.id,'requested',actor,reason);
  perform app_private.finance_notice(o.id,r.id,'refund_requested');
  perform app_private.admin_audit_event('finance_refund_requested',r.id::text,jsonb_build_object('amount',total));
  return jsonb_build_object('id',r.id);
end
$$;

create function app_private.finance_refund_decision(operation text, data jsonb, actor uuid) returns jsonb
language plpgsql set search_path='' as $$
declare
  r app_private.payment_refunds;
  target uuid:=(data->>'id')::uuid;
  scenario text:=coalesce(data->>'scenario','success');
  reason text:=trim(data->>'reason');
begin
  perform 1 from app_private.orders o where o.environment='test' and
    o.id=(select x.order_id from app_private.payment_refunds x where x.id=target) for update;
  if not found then return null; end if;
  select * into r from app_private.payment_refunds where id=target;
  if length(reason) not between 8 and 600 or reason is null then raise exception 'finance_reason'; end if;
  if operation='refund_approve' then
    if r.requested_by=actor then raise exception 'finance_dual_control'; end if;
    if r.status not in ('requested','review') or scenario not in ('success','failed','uncertain') then raise exception 'finance_transition'; end if;
    update app_private.payment_refunds set status='queued',approved_by=actor,approved_at=now() where id=r.id;
    insert into app_private.refund_jobs(refund_id,scenario) values(r.id,scenario);
    insert into app_private.refund_events(refund_id,status,actor,note)
      values(r.id,'approved',actor,reason),(r.id,'queued',null,'Dyspozycja czeka na lokalny proces.');
    perform app_private.finance_notice(r.order_id,r.id,'refund_approved');
  elsif operation='refund_reject' then
    if r.requested_by=actor then raise exception 'finance_dual_control'; end if;
    if r.status not in ('requested','review') then raise exception 'finance_transition'; end if;
    update app_private.payment_refunds set status='rejected',finalized_at=now() where id=r.id;
    insert into app_private.refund_events(refund_id,status,actor,note) values(r.id,'rejected',actor,reason);
    perform app_private.finance_notice(r.order_id,r.id,'refund_problem');
  elsif operation='refund_review' then
    if r.status<>'requested' then raise exception 'finance_transition'; end if;
    update app_private.payment_refunds set status='review' where id=r.id;
    insert into app_private.refund_events(refund_id,status,actor,note) values(r.id,'review',actor,reason);
  elsif operation='refund_observe' then
    if r.status<>'uncertain' then raise exception 'finance_transition'; end if;
    update app_private.refund_jobs set stage='observe',next_at=now() where refund_id=r.id and stage='wait';
    if not found then raise exception 'finance_transition'; end if;
    insert into app_private.refund_events(refund_id,status,actor,note) values(r.id,'uncertain',actor,reason);
  else return null;
  end if;
  perform app_private.admin_audit_event(operation,r.id::text,jsonb_build_object('environment','test'));
  return jsonb_build_object('id',r.id);
end
$$;

create function app_private.finance_claim(operation text, data jsonb, actor uuid) returns jsonb
language plpgsql set search_path='' as $$
declare
  o app_private.orders;
  c app_private.customer_claims;
  policy app_private.finance_policies;
  claim_kind text:=data->>'kind';
  channel text:=coalesce(data->>'channel','portal');
  body text:=trim(data->>'body');
  received timestamptz;
  owner uuid;
  key_requested uuid;
  notice uuid;
  recorded uuid;
begin
  if operation='claim_open' then
    select * into o from app_private.orders where id=(data->>'order')::uuid and environment='test';
    if not found then return null; end if;
    if channel='portal' then
      if o.buyer_id is distinct from actor then return null; end if;
    else
      perform app_private.admin_need('sales_support',false);
    end if;
    received:=case when channel='portal' then now() else coalesce((nullif(data->>'received',''))::timestamptz,now()) end;
    key_requested:=(data->>'key')::uuid;
    if length(body) not between 8 and 3000 or received>now() or received<'2020-01-01' or key_requested is null then raise exception 'finance_input'; end if;
    select * into policy from app_private.finance_policies p where p.kind=claim_kind and p.approved_at<=now() order by p.revision desc limit 1;
    insert into app_private.customer_claims(order_id,item_id,kind,channel,description,policy_id,received_at,due_at,request_key,created_by)
      values(o.id,(nullif(data->>'item',''))::uuid,claim_kind,channel,body,policy.id,received,
        (received at time zone 'Europe/Warsaw')::date+policy.response_days,key_requested,actor)
      on conflict do nothing returning * into c;
    if not found then
      select * into c from app_private.customer_claims where (order_id,customer_claims.request_key)=(o.id,key_requested);
      if c.created_by<>actor or (c.kind,c.description,c.channel,c.item_id) is distinct from (claim_kind,body,channel,(nullif(data->>'item',''))::uuid)
        then raise exception 'finance_idempotency'; end if;
      return jsonb_build_object('id',c.id,'duplicate',true);
    end if;
    insert into app_private.customer_claim_events(claim_id,kind,body,actor) values(c.id,'received',body,actor);
    if claim_kind='document' then
      insert into app_private.document_requests(claim_id,customer_type,requested_kind)
        values(c.id,coalesce(data->>'customerType','consumer'),coalesce(data->>'documentKind','payment'));
    end if;
    perform app_private.finance_notice(o.id,c.id,case when claim_kind='withdrawal' then 'withdrawal_received' else 'claim_received' end);
    if channel<>'portal' then perform app_private.admin_audit_event('finance_claim_recorded',c.id::text,jsonb_build_object('channel',channel)); end if;
    return jsonb_build_object('id',c.id);
  end if;
  select * into c from app_private.customer_claims where id=(data->>'id')::uuid for update;
  if not found then return null; end if;
  select * into o from app_private.orders where id=c.order_id and environment='test';
  if not found or c.status='closed' then return null; end if;
  if operation='claim_message' then
    if o.buyer_id is distinct from actor then return null; end if;
    claim_kind:='message';
  else
    perform app_private.admin_need('sales_support',false);
    if operation='claim_assign' then
      owner:=(data->>'assignee')::uuid;
      if not exists(select 1 from public.user_roles where user_id=owner and role in ('support','admin','superadmin')) then raise exception 'finance_assignee'; end if;
      update app_private.customer_claims set assignee=owner,status='review' where id=c.id;
      claim_kind:='assignment';
      body:='Przypisano sprawę do operatora obsługi.';
    elsif operation='claim_reply' then
      claim_kind:='reply';
      update app_private.customer_claims set status='answered' where id=c.id;
    elsif operation='claim_draft' then
      claim_kind:='draft';
    elsif operation='claim_close' then
      claim_kind:='closed';
      update app_private.customer_claims set status='closed' where id=c.id;
    else return null;
    end if;
    perform app_private.admin_audit_event(operation,c.id::text,jsonb_build_object('environment','test'));
  end if;
  if length(body) not between 3 and 3000 or body is null then raise exception 'finance_input'; end if;
  insert into app_private.customer_claim_events(claim_id,kind,body,actor) values(c.id,claim_kind,body,actor) returning id into recorded;
  if claim_kind='reply' then perform app_private.finance_notice(o.id,recorded,'claim_reply'); end if;
  return jsonb_build_object('id',c.id);
end
$$;

create function app_private.finance_registry(operation text, data jsonb, actor uuid) returns jsonb
language plpgsql set search_path='' as $$
declare
  o app_private.orders;
  previous app_private.sales_register;
  target uuid;
  recorded uuid;
  date_on date:=(data->>'date')::date;
  cents bigint:=(data->>'amount')::bigint;
  kind text:=data->>'kind';
  evidence text:=trim(data->>'evidence');
begin
  if operation='expense_verify' then
    update app_private.expense_register set verified_by=finance_registry.actor,verified_at=now()
      where id=(data->>'id')::uuid and verified_at is null returning id into recorded;
  elsif operation='expense_add' then
    if date_on is null or date_on>'2100-12-31' or date_on<'2020-01-01' then raise exception 'finance_date'; end if;
    insert into app_private.expense_register(category,effective_on,amount_grosze,description,evidence,actor)
      values(kind,date_on,cents,trim(data->>'body'),evidence,actor) returning id into recorded;
  elsif operation='sale_register' then
    if date_on is null or date_on>'2100-12-31' or date_on<'2020-01-01' then raise exception 'finance_date'; end if;
    target:=(nullif(data->>'order',''))::uuid;
    if kind='correction' then
      select * into previous from app_private.sales_register where id=(data->>'original')::uuid and sales_register.kind<>'correction' for update;
      if not found then raise exception 'finance_original'; end if;
      target:=previous.order_id;
      if previous.amount_grosze+cents+(select coalesce(sum(amount_grosze),0) from app_private.sales_register where correction_of=previous.id)<0 then
        raise exception 'finance_capacity';
      end if;
    elsif kind='accrued' then
      select * into o from app_private.orders where id=target and environment='test' and status='paid' for update;
      if not found or cents is distinct from o.total_grosze then raise exception 'finance_unpaid'; end if;
    elsif kind='outside' then
      if target is not null then raise exception 'finance_input'; end if;
    else raise exception 'finance_input';
    end if;
    insert into app_private.sales_register(order_id,document_id,correction_of,kind,amount_grosze,effective_on,evidence,actor)
      values(target,(nullif(data->>'document',''))::uuid,previous.id,kind,cents,date_on,evidence,actor) returning id into recorded;
  else return null;
  end if;
  if recorded is null then return null; end if;
  perform app_private.admin_audit_event(operation,recorded::text,jsonb_build_object('environment','test'));
  return jsonb_build_object('id',recorded);
end
$$;

create function app_private.finance_settlement(data jsonb, actor uuid, commit_batch boolean) returns jsonb
language plpgsql set search_path='' as $$
declare
  family text:=data->>'provider';
  account uuid:=nullif(data->>'account','')::uuid;
  opening bigint:=coalesce((data->>'opening')::bigint,0);
  lines jsonb:=data->'rows';
  row jsonb;
  report_digest text;
  p app_private.finance_payments;
  r app_private.payment_refunds;
  count_matches integer;
  match text;
  row_kind text;
  lookup_ref text;
  amount bigint;
  date_on date;
  batch uuid;
  entry uuid;
  result jsonb:='[]';
  balance bigint:=opening;
begin
  if family is null or family not in ('simulator','local_gateway','hotpay') or abs(opening)>25769803764
    or jsonb_typeof(lines) is distinct from 'array' or jsonb_array_length(lines) not between 1 and 200
    or (family='simulator' and account is not null) or (family<>'simulator' and not exists(
      select 1 from app_private.commerce_gateway_accounts a where (a.id,a.provider,a.environment)=(account,family,'test')
    )) then raise exception 'finance_import'; end if;
  report_digest:=app_private.commerce_digest(jsonb_build_array(family,account,opening,
    (select jsonb_agg(x order by x->>'kind',x->>'reference') from jsonb_array_elements(lines) x))::text);
  if commit_batch then
    perform pg_advisory_xact_lock(hashtextextended('finance-settlement:'||family||':'||coalesce(account::text,'simulator'),0));
    insert into app_private.settlement_batches(provider,gateway_account,fingerprint,opening_grosze,actor)
      values(family,account,report_digest,opening,actor) on conflict do nothing returning id into batch;
    if not found then
      select id into batch from app_private.settlement_batches b where b.fingerprint=report_digest;
      return jsonb_build_object('id',batch,'duplicate',true);
    end if;
  end if;
  if exists(select 1 from jsonb_array_elements(lines) as x group by x->>'reference',x->>'kind' having count(*)>1) then raise exception 'finance_import_duplicate'; end if;
  for row in select value from jsonb_array_elements(lines) loop
    row_kind:=row->>'kind';
    lookup_ref:=row->>'reference';
    amount:=(row->>'amount')::bigint;
    date_on:=(row->>'date')::date;
    if row_kind is null or row_kind not in ('payment','refund','fee','payout','correction')
      or lookup_ref is null or lookup_ref !~ '^[A-Za-z0-9._:/-]{1,128}$' or amount is null or amount=0
      or abs(amount)>25769803764 or (row_kind<>'correction' and amount<0)
      or date_on not between '2020-01-01' and '2100-12-31' or date_on is null then raise exception 'finance_import'; end if;
    p:=null;
    match:='manual';
    if row_kind in ('payment','fee') then
      select count(*) into count_matches from app_private.finance_payments f where f.provider=family and f.gateway_account is not distinct from account
        and (f.external_id=lookup_ref or f.event_id::text=lookup_ref);
      if count_matches>1 then match:='manual';
      elsif count_matches=1 then
        select * into p from app_private.finance_payments f where f.provider=family and f.gateway_account is not distinct from account and (f.external_id=lookup_ref or f.event_id::text=lookup_ref);
        match:=case when (row_kind='payment' and amount<>p.amount_grosze) or (row_kind='fee' and amount>p.amount_grosze) then 'amount' else 'matched' end;
      else match:='missing'; end if;
    elsif row_kind='refund' then
      select * into r from app_private.payment_refunds f where f.id::text=lookup_ref and f.status='completed'
        and f.provider=family and f.gateway_account is not distinct from account;
      if found then
        select * into p from app_private.finance_payments f where (f.provider,f.event_id)=(r.provider,r.payment_event_id);
        match:=case when amount=r.amount_grosze then 'matched' else 'amount' end;
      else match:='missing'; end if;
    elsif row_kind='payout' then match:='matched';
    end if;
    if exists(select 1 from app_private.settlement_entries e join app_private.settlement_batches b on b.id=e.batch_id
      where b.provider=family and b.gateway_account is not distinct from account and b.id is distinct from batch and e.kind=row_kind
      and (e.reference=lookup_ref or (row_kind='fee' and p.event_id is not null and e.payment_event_id=p.event_id))
      and e.match='matched') then match:='duplicate'; end if;
    balance:=balance+case when row_kind in ('payment','correction') then amount else -amount end;
    result:=result||jsonb_build_array(jsonb_build_object('reference',lookup_ref,'kind',row_kind,'amount',amount,'match',match,'date',date_on));
    if commit_batch then
      insert into app_private.settlement_entries(batch_id,reference,kind,amount_grosze,effective_on,payment_provider,payment_event_id,match)
        values(batch,lookup_ref,row_kind,amount,date_on,p.provider,p.event_id,match) returning id into entry;
      if match='matched' and row_kind in ('fee','payout') then
        insert into app_private.financial_entries(order_id,provider,payment_event_id,settlement_entry_id,gateway_account,kind,amount_grosze,effective_on)
          values(p.order_id,family,p.event_id,entry,account,row_kind,amount,date_on);
      end if;
    end if;
  end loop;
  if commit_batch then perform app_private.admin_audit_event('finance_settlement_import',batch::text,jsonb_build_object('rows',jsonb_array_length(lines))); end if;
  return jsonb_build_object('id',batch,'rows',result,'balance',balance);
end
$$;

create function public.commerce_finance_action(operation text, payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=app_private.assessment_user();
  o app_private.orders;
  original app_private.sales_documents;
  r app_private.payment_refunds;
  target uuid;
  entry uuid;
  version_no integer;
  policy_kind text;
begin
  if actor is null or not app_private.commerce_enabled() or jsonb_typeof(payload) is distinct from 'object'
    or octet_length(payload::text)>65536 then return null; end if;
  if not app_private.commerce_rate_limit(actor,'finance-action',55) then raise exception 'finance_rate'; end if;
  if operation in ('claim_open','claim_message','claim_assign','claim_reply','claim_draft','claim_close') then
    return app_private.finance_claim(operation,payload,actor);
  end if;
  perform app_private.admin_need(case when operation in ('policy_set','seller_set') then 'owner' else 'sales_ops' end,
    operation not in ('refund_review','refund_reserve','settlement_preview','expense_add'));
  if operation='refund_reserve' then return app_private.finance_reserve(payload,actor); end if;
  if operation in ('refund_review','refund_approve','refund_reject','refund_observe') then
    return app_private.finance_refund_decision(operation,payload,actor);
  end if;
  if operation in ('expense_add','expense_verify','sale_register') then
    return app_private.finance_registry(operation,payload,actor);
  end if;
  if operation in ('settlement_preview','settlement_commit') then
    return app_private.finance_settlement(payload,actor,operation='settlement_commit');
  end if;
  if operation='document_issue' then
    select * into o from app_private.orders where id=(payload->>'order')::uuid and environment='test' for update;
    if not found then return null; end if;
    if payload->>'kind'='correction' then
      select * into original from app_private.sales_documents d where (d.order_id,d.id)=(o.id,(payload->>'original')::uuid);
      if not found then raise exception 'finance_original'; end if;
    elsif payload->>'kind'='refund' then
      select * into r from app_private.payment_refunds f where (f.order_id,f.id)=(o.id,(payload->>'refund')::uuid);
      if not found then raise exception 'finance_refund_unconfirmed'; end if;
    end if;
    entry:=app_private.finance_issue(o,payload->>'kind',(payload->>'key')::uuid,r,original,
      nullif(trim(payload->>'reason'),''),actor,coalesce(payload->>'customerType','consumer'));
    if payload->>'claim' is not null then
      update app_private.document_requests d set fulfilled_by=entry where d.claim_id=(payload->>'claim')::uuid and d.fulfilled_by is null
        and exists(select 1 from app_private.customer_claims c where (c.id,c.order_id)=(d.claim_id,o.id));
      if not found then raise exception 'finance_case'; end if;
    end if;
    perform app_private.admin_audit_event('finance_document_issued',entry::text,jsonb_build_object('kind',payload->>'kind'));
    return jsonb_build_object('id',entry);
  end if;
  if operation='seller_set' then
    perform pg_advisory_xact_lock(hashtextextended('finance-seller-test',0));
    select coalesce(max(revision),0)+1 into version_no from app_private.finance_seller_profiles;
    insert into app_private.finance_seller_profiles(revision,label,billing_note)
      values(version_no,trim(payload->>'label'),trim(payload->>'reason')) returning id into target;
  elsif operation='policy_set' then
    policy_kind:=payload->>'kind';
    perform pg_advisory_xact_lock(hashtextextended('finance-policy-test:'||policy_kind,0));
    select coalesce(max(p.revision),0)+1 into version_no from app_private.finance_policies p where p.kind=policy_kind;
    insert into app_private.finance_policies(kind,revision,response_days,description,approved_at,actor)
      values(policy_kind,version_no,(payload->>'days')::integer,trim(payload->>'reason'),
        case when payload->'approved'='true'::jsonb then now() end,actor) returning id into target;
  else return null;
  end if;
  perform app_private.admin_audit_event(operation,target::text,jsonb_build_object('revision',version_no));
  return jsonb_build_object('id',target);
end
$$;
revoke all on function app_private.finance_reserve(jsonb,uuid),app_private.finance_refund_decision(text,jsonb,uuid),
  app_private.finance_claim(text,jsonb,uuid),app_private.finance_registry(text,jsonb,uuid),app_private.finance_settlement(jsonb,uuid,boolean)
  from public,anon,authenticated;
revoke all on function public.commerce_finance_action(text,jsonb) from public,anon,authenticated;
grant execute on function public.commerce_finance_action(text,jsonb) to authenticated;
