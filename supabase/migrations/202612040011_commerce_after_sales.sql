create function app_private.finance_notice(target uuid, scope uuid, message text) returns void
language sql set search_path='' as $$
  insert into app_private.notification_outbox(order_id,kind,finance_key)
  values(target,message,scope) on conflict do nothing
$$;

create function app_private.finance_item_revoked(target uuid, line uuid) returns boolean
language sql stable set search_path='' as $$
  select exists(
    select 1 from app_private.order_items i where (i.order_id,i.id)=(target,line) and
      (select coalesce(sum(a.amount_grosze),0) from app_private.refund_allocations a
       join app_private.payment_refunds r on r.id=a.refund_id where a.item_id=i.id and a.revoke_access and r.status='completed')>=i.amount_grosze
  )
$$;

create function app_private.finance_issue(o app_private.orders, document_kind text, request_key uuid,
  refund app_private.payment_refunds, original app_private.sales_documents, reason text,
  actor uuid, customer_type text) returns uuid
language plpgsql set search_path='' as $$
declare
  issued uuid;
  document_total bigint;
  seller app_private.finance_seller_profiles;
  items jsonb;
  terms jsonb;
begin
  if o.environment<>'test' or document_kind not in ('order','contract','payment','refund','bill_sample','invoice_sample','correction')
    or customer_type not in ('consumer','business') then raise exception 'finance_input'; end if;
  select id into issued from app_private.sales_documents d where d.order_id=o.id and d.request_key=finance_issue.request_key;
  if found then
    if not exists(select 1 from app_private.sales_documents d where d.id=issued and d.kind=document_kind and
      d.original_id is not distinct from original.id and d.refund_id is not distinct from refund.id
      and d.snapshot->>'reason' is not distinct from reason and d.snapshot->>'customerType'=customer_type) then
      raise exception 'finance_idempotency';
    end if;
    return issued;
  end if;
  if document_kind in ('order','contract','payment') then
    select id into issued from app_private.sales_documents d where d.order_id=o.id and d.kind=document_kind;
    if found then return issued; end if;
  end if;
  if document_kind='refund' and refund.status is distinct from 'completed' then raise exception 'finance_refund_unconfirmed'; end if;
  if document_kind in ('payment','bill_sample','invoice_sample') and o.status<>'paid' then raise exception 'finance_unpaid'; end if;
  if document_kind='correction' and (original.id is null or original.kind='correction' or length(reason) not between 8 and 600) then
    raise exception 'finance_original';
  end if;
  select * into seller from app_private.finance_seller_profiles order by revision desc limit 1;
  if document_kind in ('bill_sample','invoice_sample') and seller.id is null then raise exception 'finance_seller_required'; end if;
  document_total:=case when refund.id is not null then refund.amount_grosze else o.total_grosze end;
  select coalesce(jsonb_agg(jsonb_build_object('title',i.title,'amount',case when refund.id is null then i.amount_grosze else ra.amount_grosze end) order by i.id),'[]')
    into items from app_private.order_items i left join app_private.refund_allocations ra
      on (ra.item_id,ra.refund_id)=(i.id,refund.id)
    where i.order_id=o.id and (refund.id is null or ra.refund_id is not null);
  if refund.id is not null and jsonb_array_length(items)=0 then
    items:=jsonb_build_array(jsonb_build_object('title','Zwrot wpłaty','amount',refund.amount_grosze));
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('title',a.title,'version',a.version,'body',a.body,'accepted',a.accepted) order by a.kind),'[]')
    into terms from app_private.order_legal_acceptances a
    where a.order_id=o.id and a.kind<>'marketing' and document_kind='contract';
  if original.id is not null then
    items:=original.snapshot->'items';
    document_total:=(original.snapshot->>'total')::bigint;
  end if;
  insert into app_private.sales_documents(order_id,refund_id,kind,request_key,original_id,actor,snapshot)
    values(o.id,refund.id,document_kind,request_key,original.id,actor,
      jsonb_build_object('order',o.number,'total',document_total,'currency',o.currency,
        'buyer',case when o.buyer_email ~* '@(example|kursavio)\.test$' then o.buyer_email end,
        'seller',coalesce(seller.label,'Profil sprzedawcy oczekuje zatwierdzenia'),
        'sellerNote',seller.billing_note,'sellerVersion',seller.revision,'customerType',customer_type,
        'items',items,'terms',terms,'original',original.number,'reason',reason))
    returning id into issued;
  if original.id is not null then
    insert into app_private.document_corrections values(issued,original.id,reason);
  end if;
  perform app_private.finance_notice(o.id,issued,case when original.id is null then 'document_issued' else 'document_corrected' end);
  return issued;
end
$$;

create function app_private.finance_finalize(r app_private.payment_refunds) returns void
language plpgsql set search_path='' as $$
declare o app_private.orders;
begin
  if not app_private.commerce_enabled() or r.environment<>'test' or r.status not in ('sent','pending','uncertain') or r.approved_by is null then
    raise exception 'finance_transition';
  end if;
  select * into o from app_private.orders where id=r.order_id and environment='test' for update;
  if not found then raise exception 'finance_order'; end if;
  update app_private.payment_refunds set status='completed',finalized_at=now() where id=r.id returning * into r;
  insert into app_private.refund_events(refund_id,status,note) values(r.id,'completed','Potwierdzenie rozliczenia w symulatorze zwrotów.');
  insert into app_private.financial_entries(order_id,provider,payment_event_id,refund_id,gateway_account,kind,amount_grosze,effective_on)
    values(r.order_id,r.provider,r.payment_event_id,r.id,r.gateway_account,'refund',r.amount_grosze,(now() at time zone 'Europe/Warsaw')::date);
  update public.course_entitlements g set revoked_at=now()
    where g.user_id=o.buyer_id and g.source='purchase' and g.source_reference='commerce:test:'||o.id::text and g.revoked_at is null
    and exists(select 1 from app_private.order_item_courses c where c.order_id=o.id and c.course_id=g.course_id
      and app_private.finance_item_revoked(c.order_id,c.item_id))
    and not exists(select 1 from app_private.order_item_courses c where c.order_id=o.id and c.course_id=g.course_id
      and not app_private.finance_item_revoked(c.order_id,c.item_id));
  perform app_private.finance_notice(o.id,r.id,'refund_completed');
  perform app_private.finance_issue(o,'refund',r.id,r,null,null,null,'consumer');
end
$$;

create function app_private.finance_refund_tick() returns integer
language plpgsql set search_path='' as $$
declare
  g app_private.refund_jobs;
  r app_private.payment_refunds;
  target uuid;
  touched integer:=0;
begin
  if not app_private.commerce_enabled() then return 0; end if;
  for target in select distinct o.id from app_private.refund_jobs j join app_private.payment_refunds f on f.id=j.refund_id
    join app_private.orders o on o.id=f.order_id where o.environment='test' and j.stage in ('dispatch','confirm','observe') and j.next_at<=now()
    order by o.id limit 10 loop
    -- Same order-first lock as checkout fulfillment and refund reservations.
    perform 1 from app_private.orders o where o.id=target for update of o skip locked;
    if not found then continue; end if;
    select j.* into g from app_private.refund_jobs j join app_private.payment_refunds f on f.id=j.refund_id
      where f.order_id=target and j.stage in ('dispatch','confirm','observe') and j.next_at<=now()
      order by j.next_at,j.refund_id limit 1 for update of j skip locked;
    if not found then continue; end if;
    select * into r from app_private.payment_refunds where id=g.refund_id;
    if g.stage='dispatch' and r.status='queued' then
      update app_private.payment_refunds set status='sent' where id=r.id;
      update app_private.refund_jobs set stage='confirm',dispatched_at=now(),next_at=now()+interval '1 second' where refund_id=r.id;
      insert into app_private.refund_events(refund_id,status,note)
        values(r.id,'sent','Dyspozycja utrwalona w odseparowanym symulatorze zwrotów.');
    elsif g.stage='confirm' and r.status in ('sent','pending') then
      if g.scenario='failed' then
        update app_private.payment_refunds set status='failed',finalized_at=now() where id=r.id;
        update app_private.refund_jobs set stage='done' where refund_id=r.id;
        insert into app_private.refund_events(refund_id,status,note) values(r.id,'failed','Symulator potwierdził niewykonanie zwrotu.');
        perform app_private.finance_notice(r.order_id,r.id,'refund_problem');
      elsif g.scenario='uncertain' then
        update app_private.payment_refunds set status='uncertain' where id=r.id;
        update app_private.refund_jobs set stage='wait' where refund_id=r.id;
        insert into app_private.refund_events(refund_id,status,note) values(r.id,'uncertain','Symulator nie przekazał rozstrzygającej odpowiedzi.');
        perform app_private.finance_notice(r.order_id,r.id,'refund_problem');
      elsif r.status='sent' then
        update app_private.payment_refunds set status='pending' where id=r.id;
        update app_private.refund_jobs set next_at=now()+interval '1 second' where refund_id=r.id;
        insert into app_private.refund_events(refund_id,status,note) values(r.id,'pending','Symulator przyjął dyspozycję. Potwierdzenie jest oczekiwane.');
      else
        perform app_private.finance_finalize(r);
        update app_private.refund_jobs set stage='done' where refund_id=r.id;
      end if;
    elsif g.stage='observe' and r.status='uncertain' then
      -- A distinct, repeatable lookup in the simulator for its persisted dispatch.
      perform app_private.finance_finalize(r);
      update app_private.refund_jobs set stage='done' where refund_id=r.id;
    end if;
    touched:=touched+1;
  end loop;
  return touched;
end
$$;

revoke all on function app_private.finance_notice(uuid,uuid,text),
  app_private.finance_item_revoked(uuid,uuid),
  app_private.finance_issue(app_private.orders,text,uuid,app_private.payment_refunds,app_private.sales_documents,text,uuid,text),
  app_private.finance_finalize(app_private.payment_refunds),app_private.finance_refund_tick() from public,anon,authenticated;

create or replace function app_private.commerce_fulfill(target uuid) returns text
language plpgsql set search_path='' as $$
declare o app_private.orders; line record;
begin
  if not app_private.commerce_enabled() then return 'disabled'; end if;
  select * into o from app_private.orders where id=target and environment='test' for update;
  if not found or o.status<>'paid' or o.fulfillment<>'pending' then return 'ignored'; end if;
  if not exists(select 1 from app_private.payment_events e where e.order_id=o.id and e.outcome='applied'
    and e.event_type='paid' and (e.amount_grosze,e.currency,e.environment)=(o.total_grosze,o.currency,'test')) then return 'invalid'; end if;
  begin
    if o.buyer_id is null or exists(select 1 from app_private.account_suspensions s where s.user_id=o.buyer_id) then
      raise exception using message='commerce_buyer_unavailable';
    end if;
    for line in select c.course_id,c.slug,i.access_days from app_private.order_item_courses c
      join app_private.order_items i on (i.order_id,i.id)=(c.order_id,c.item_id) where c.order_id=o.id and not app_private.finance_item_revoked(c.order_id,c.item_id) order by c.course_id loop
      if not app_private.commerce_fixture(line.course_id,line.slug) or not exists (
        select 1 from public.courses c join public.course_versions v on (v.course_id,v.version)=(c.id,c.current_version)
        where c.id=line.course_id and app_private.commerce_fixture(c.id,c.slug) and c.status='published' and c.access='paid' and v.lms_enabled
      ) then raise exception using message='commerce_course_unavailable'; end if;
      perform app_private.grant_course_access(o.buyer_id,line.course_id,'purchase','commerce:test:'||o.id::text,
        case when line.access_days is not null then now()+make_interval(days=>line.access_days) end);
    end loop;
    if not found then
      if exists(select 1 from app_private.order_item_courses where order_id=o.id) then
        update app_private.orders set fulfillment='not_started',review_reason=null where id=o.id;
        return 'refunded';
      end if;
      raise exception using message='commerce_empty_order';
    end if;
    update app_private.orders set fulfillment='fulfilled',fulfilled_at=now(),
      review_reason=case when review_reason='fulfillment_error' then null else review_reason end where id=o.id;
    insert into app_private.fulfillment_events(order_id,outcome) values(o.id,'granted');
    insert into app_private.notification_outbox(order_id,kind) values(o.id,'access') on conflict do nothing;
    return 'fulfilled';
  exception when others then
    update app_private.orders set fulfillment='needs_review',review_reason=coalesce(review_reason,'fulfillment_error') where id=o.id;
    insert into app_private.fulfillment_events(order_id,outcome) values(o.id,'failed');
    insert into app_private.notification_outbox(order_id,kind) values(o.id,'fulfillment_issue') on conflict do nothing;
    return 'needs_review';
  end;
end
$$;

create or replace function public.commerce_machine(operation text, raw text, issued bigint, signature text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  private_key text;
  payload jsonb;
  current_epoch bigint:=floor(extract(epoch from statement_timestamp()));
  target uuid;
  simulated record;
  message jsonb;
begin
  select machine_key into private_key from app_private.commerce_test_config where singleton;
  if private_key is null or issued is null or issued not between current_epoch-60 and current_epoch+10
    or raw is null or octet_length(raw)>8192 or operation is null or length(operation)>16
    or signature is null or signature !~ '^[0-9a-f]{64}$' or
    extensions.digest(convert_to(signature,'UTF8'),'sha256')<>extensions.digest(convert_to(encode(
      extensions.hmac(convert_to(concat_ws(E'\n','kursavio-commerce-v1',operation,issued,raw),'UTF8'),decode(private_key,'hex'),'sha256'),'hex'),'UTF8'),'sha256')
    then raise exception 'commerce_forbidden' using errcode='42501'; end if;
  payload:=raw::jsonb;
  if operation='event' then return jsonb_build_object('result',app_private.commerce_apply_event(payload)); end if;
  if operation='delay' then
    target:=(payload->>'attemptId')::uuid;
    update app_private.payment_attempts set simulated_at=now()+interval '20 seconds',simulated_event=gen_random_uuid()
    where id=target and status='pending' and simulated_at is null and exists(
      select 1 from app_private.orders o where (o.id,o.environment)=(payment_attempts.order_id,'test'));
    return jsonb_build_object('scheduled',found);
  end if;
  if operation='tick' then
    -- Acquire order first, following the same lock order as interactive payment events.
    for simulated in select a.id,a.order_id,a.simulated_event,a.provider_session,a.amount_grosze,a.currency
      from app_private.orders o join app_private.payment_attempts a on o.id=a.order_id
      where o.environment='test' and a.simulated_at<=statement_timestamp()
      order by o.id,a.id limit 10 for update of o skip locked loop
      perform app_private.commerce_apply_event(jsonb_build_object('provider','simulator','environment','test',
        'eventId',simulated.simulated_event,'attemptId',simulated.id,'orderId',simulated.order_id,'sessionId',simulated.provider_session,
        'type','paid','amount',simulated.amount_grosze,'currency',simulated.currency));
    end loop;
    for target in select id from app_private.orders where environment='test' and status='paid' and fulfillment='pending'
      order by id limit 10 for update skip locked loop
      perform app_private.commerce_fulfill(target);
    end loop;
    for target in select id from app_private.orders where environment='test' and status in ('pending','failed') and expires_at<=statement_timestamp()
      order by id limit 25 for update skip locked loop
      update app_private.orders set status='expired' where id=target;
    end loop;
    return '{}'::jsonb;
  end if;
  if operation='finance_tick' then return jsonb_build_object('processed',app_private.finance_refund_tick()); end if;
  if operation='mail_claim' then
    with candidate as (
      select n.id from app_private.notification_outbox n join app_private.orders o on o.id=n.order_id
      where o.environment='test' and o.buyer_email ~* '^[a-z0-9._+%-]+@(example|kursavio)\.test$'
        and n.sent_at is null and n.next_at<=statement_timestamp() and (n.leased_until is null or n.leased_until<=statement_timestamp())
      order by n.next_at,n.created_at,n.id limit 1 for update of n skip locked
    ), leased as (
      update app_private.notification_outbox n set lease=gen_random_uuid(),leased_until=now()+interval '45 seconds',attempts=n.attempts+1
      from candidate c where c.id=n.id returning n.*
    ) select jsonb_build_object('id',n.id,'lease',n.lease,'kind',n.kind,'email',o.buyer_email,
      'salesDocument',(select to_jsonb(d)-'actor'-'request_key' from app_private.sales_documents d
        where d.id=n.finance_key and d.order_id=o.id and n.kind in ('document_issued','document_corrected','refund_completed')),
      'order',case when n.kind='received' or n.kind='paid' then app_private.commerce_order_detail(o) else app_private.commerce_order_summary(o) end)
      into message from leased n join app_private.orders o on o.id=n.order_id;
    return message;
  end if;
  if operation='mail_ack' then
    update app_private.notification_outbox set sent_at=case when payload->'sent'='true'::jsonb then now() end,
      next_at=now()+make_interval(secs=>least(900,5*(1<<least(attempts,8)))),lease=null,leased_until=null
    where (id,lease)=((payload->>'id')::uuid,(payload->>'lease')::uuid) and sent_at is null;
    return jsonb_build_object('acknowledged',found);
  end if;
  return null;
exception when invalid_text_representation or numeric_value_out_of_range then return jsonb_build_object('result','invalid');
end
$$;
