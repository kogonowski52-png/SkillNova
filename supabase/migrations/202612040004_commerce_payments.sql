alter table app_private.payment_attempts
  add column simulated_at timestamptz,
  add column simulated_event uuid unique,
  add constraint simulator_schedule_pair check((simulated_at is null)=(simulated_event is null));
create index payment_simulator_due on app_private.payment_attempts(simulated_at) where simulated_at is not null;

create function app_private.commerce_status(o app_private.orders) returns text
language sql stable set search_path='' as $$
  select case when o.status in ('pending','failed') and o.expires_at<=statement_timestamp() then 'expired' else o.status end
$$;

create function app_private.commerce_order_summary(o app_private.orders) returns jsonb
language sql stable set search_path='' as $$
  select jsonb_build_object('id',o.id,'number',o.number,'environment',o.environment,'createdAt',o.created_at,
    'expiresAt',o.expires_at,'status',app_private.commerce_status(o),'fulfillment',o.fulfillment,'review',o.review_reason,
    'total',o.total_grosze,'paidAt',o.paid_at,'fulfilledAt',o.fulfilled_at,
    'latestAttempt',(select a.status from app_private.payment_attempts a where a.order_id=o.id order by a.created_at desc,a.id desc limit 1),
    'items',(select coalesce(jsonb_agg(jsonb_build_object('id',i.product_id,'priceId',i.price_id::text,'title',i.title,
      'amount',i.amount_grosze,'accessDays',i.access_days,'category',i.category,'updatePolicy',i.update_policy,
      'courses',(select jsonb_agg(jsonb_build_object('id',c.course_id,'title',c.title,'slug',c.slug,
        'version',c.course_version,'materials',c.materials) order by c.course_id)
        from app_private.order_item_courses c where (c.order_id,c.item_id)=(o.id,i.id))) order by i.title,i.product_id),'[]'::jsonb)
      from app_private.order_items i where i.order_id=o.id))
$$;

create function app_private.commerce_order_detail(o app_private.orders, with_buyer boolean default false) returns jsonb
language sql stable set search_path='' as $$
  select app_private.commerce_order_summary(o) || jsonb_build_object(
    'email',case when with_buyer then o.buyer_email end,'buyerId',case when with_buyer then o.buyer_id end,
    'documents',(select coalesce(jsonb_agg(jsonb_build_object('kind',d.kind,'version',d.version,'title',d.title,
      'body',d.body,'accepted',d.accepted,'recordedAt',d.recorded_at) order by array_position(array['terms','delivery','commencement','withdrawal','marketing'],d.kind)),'[]'::jsonb)
      from app_private.order_legal_acceptances d where d.order_id=o.id),
    'attempts',(select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'providerSession',a.provider_session,'status',a.status,'method',a.method,
      'amount',a.amount_grosze,'currency',a.currency,'createdAt',a.created_at,'paidAt',a.paid_at,'scheduled',a.simulated_at is not null)
      order by a.created_at desc,a.id),'[]'::jsonb) from app_private.payment_attempts a where a.order_id=o.id))
$$;

create function public.commerce_customer(section text,target uuid default null,page_no integer default 1) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  buyer uuid:=app_private.assessment_user();
  p integer:=greatest(1,least(page_no,10000));
begin
  if buyer is null or not app_private.commerce_enabled() then return null; end if;
  if section='orders' then
    return jsonb_build_object('total',(select count(*) from app_private.orders where buyer_id=buyer and environment='test'),
      'rows',(select coalesce(jsonb_agg(app_private.commerce_order_summary(q) order by q.created_at desc,q.id),'[]'::jsonb)
        from (select o.* from app_private.orders o where o.buyer_id=buyer and o.environment='test'
          order by o.created_at desc,o.id offset (p-1)*15 limit 15) q));
  end if;
  if section='order' then
    return (select app_private.commerce_order_detail(o) || jsonb_build_object('email',o.buyer_email) from app_private.orders o
      where (o.id,o.buyer_id,o.environment)=(target,buyer,'test'));
  end if;
  if section='attempt' then
    return (select jsonb_build_object('id',a.id,'orderId',o.id,'number',o.number,'providerSession',a.provider_session,
      'amount',a.amount_grosze,'currency',a.currency,'method',a.method,'status',a.status,
      'orderStatus',app_private.commerce_status(o),'scheduled',a.simulated_at is not null)
      from app_private.payment_attempts a join app_private.orders o on o.id=a.order_id
      where (a.id,o.buyer_id,o.environment)=(target,buyer,'test'));
  end if;
  return null;
end
$$;

create function public.commerce_payment(operation text, target uuid, request_key uuid default null, selected_method text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare buyer uuid:=app_private.assessment_user(); o app_private.orders; a app_private.payment_attempts; attempt_id uuid;
begin
  if buyer is null or not app_private.commerce_enabled() then raise exception 'commerce_forbidden' using errcode='42501'; end if;
  if not app_private.commerce_rate_limit(buyer,'payment',28) then return jsonb_build_object('error','rate'); end if;
  select * into o from app_private.orders where (id,buyer_id,environment)=(target,buyer,'test') for update;
  if not found then return null; end if;
  if operation='cancel' then
    if app_private.commerce_status(o) in ('pending','failed') then
      update app_private.orders set status='cancelled' where id=o.id;
    end if;
    return jsonb_build_object('id',o.id);
  end if;
  if operation<>'start' or request_key is null or selected_method is null or selected_method not in ('blik','transfer','card') then
    return jsonb_build_object('error','input');
  end if;
  select * into a from app_private.payment_attempts p where p.order_id=o.id and p.request_key=commerce_payment.request_key;
  if found then
    if a.method<>selected_method then return jsonb_build_object('error','idempotency'); end if;
    return jsonb_build_object('id',a.id,'providerSession',a.provider_session,'amount',a.amount_grosze);
  end if;
  if app_private.commerce_status(o) not in ('pending','failed') then return jsonb_build_object('error','inactive'); end if;
  if (select count(*) from app_private.payment_attempts where order_id=o.id)>=8 then return jsonb_build_object('error','attempts'); end if;
  attempt_id:=gen_random_uuid();
  insert into app_private.payment_attempts(id,order_id,request_key,provider,provider_session,method,amount_grosze,currency)
    values(attempt_id,o.id,request_key,'simulator',attempt_id::text,selected_method,o.total_grosze,o.currency) returning * into a;
  update app_private.orders set status='pending' where id=o.id and status='failed';
  return jsonb_build_object('id',a.id,'providerSession',a.provider_session,'amount',a.amount_grosze);
end
$$;

create function app_private.commerce_apply_event(event jsonb) returns text
language plpgsql set search_path='' as $$
declare
  attempt_id uuid:=(event->>'attemptId')::uuid;
  callback_id uuid:=(event->>'eventId')::uuid;
  order_id uuid:=(event->>'orderId')::uuid;
  kind text:=event->>'type';
  amount bigint:=(event->>'amount')::bigint;
  currency text:=event->>'currency';
  digest text:=app_private.commerce_digest(event::text);
  o app_private.orders;
  a app_private.payment_attempts;
  outcome text;
  prior_digest text;
begin
  if not app_private.commerce_enabled() or event->>'environment' is distinct from 'test' or event->>'provider' is distinct from 'simulator'
    or kind is null or kind not in ('paid','failed','cancelled','expired') or amount is null or amount<=0
    or currency is null or currency !~ '^[A-Z]{3}$' or callback_id is null or order_id is null or attempt_id is null then return 'invalid'; end if;
  select * into o from app_private.orders where id=order_id and environment='test' for update;
  if not found then return 'invalid'; end if;
  select * into a from app_private.payment_attempts p where (p.id,p.order_id,p.provider)=(attempt_id,o.id,'simulator') for update;
  if not found or a.provider_session is distinct from event->>'sessionId' then return 'invalid'; end if;
  if amount<>o.total_grosze or amount<>a.amount_grosze or currency<>o.currency or currency<>a.currency then outcome:='mismatch';
  elsif a.status='paid' then outcome:='ignored';
  elsif kind='paid' and o.status='paid' then outcome:='duplicate_payment';
  elsif kind='paid' and app_private.commerce_status(o) in ('expired','cancelled') then outcome:='late_payment';
  elsif kind<>'paid' and a.status<>'pending' then outcome:='ignored';
  else outcome:='applied';
  end if;
  insert into app_private.payment_events(provider,event_id,order_id,attempt_id,event_type,amount_grosze,currency,environment,payload_hash,outcome)
  values(a.provider,callback_id,o.id,a.id,kind,amount,currency,'test',digest,outcome) on conflict do nothing;
  if not found then
    select e.payload_hash into prior_digest from app_private.payment_events e where (e.provider,e.event_id)=(a.provider,callback_id);
    if prior_digest=digest then return 'duplicate'; end if;
    return 'conflict';
  end if;
  if outcome='mismatch' then
    update app_private.orders set review_reason='payment_mismatch' where id=o.id and status<>'paid' and review_reason is null;
    return outcome;
  end if;
  if outcome='ignored' then return outcome; end if;

  update app_private.payment_attempts set status=kind,paid_at=case when kind='paid' then now() end,
    simulated_at=null,simulated_event=null where id=a.id;
  if outcome='duplicate_payment' then
    update app_private.orders set review_reason='duplicate_payment' where id=o.id;
  elsif outcome='late_payment' then
    update app_private.orders set status='paid',paid_at=now(),fulfillment='needs_review',review_reason='late_payment' where id=o.id;
    insert into app_private.notification_outbox(order_id,kind) values(o.id,'paid'),(o.id,'fulfillment_issue') on conflict do nothing;
  elsif kind='paid' then
    update app_private.orders set status='paid',paid_at=now(),fulfillment='pending',review_reason=null where id=o.id;
    insert into app_private.fulfillment_events(order_id,outcome) values(o.id,'queued');
    insert into app_private.notification_outbox(order_id,kind) values(o.id,'paid') on conflict do nothing;
  elsif o.status in ('pending','failed') then
    if o.expires_at<=statement_timestamp() then
      update app_private.orders set status='expired' where id=o.id;
    elsif not exists(select 1 from app_private.payment_attempts p where p.order_id=o.id and p.status='pending') then
      update app_private.orders set status='failed' where id=o.id;
    end if;
    if kind='failed' then
      insert into app_private.notification_outbox(order_id,kind) values(o.id,'failed') on conflict do nothing;
    end if;
  end if;
  return outcome;
end
$$;

create function app_private.commerce_fulfill(target uuid) returns text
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
      join app_private.order_items i on (i.order_id,i.id)=(c.order_id,c.item_id) where c.order_id=o.id order by c.course_id loop
      if not app_private.commerce_fixture(line.course_id,line.slug) or not exists (
        select 1 from public.courses c join public.course_versions v on (v.course_id,v.version)=(c.id,c.current_version)
        where c.id=line.course_id and app_private.commerce_fixture(c.id,c.slug) and c.status='published' and c.access='paid' and v.lms_enabled
      ) then raise exception using message='commerce_course_unavailable'; end if;
      perform app_private.grant_course_access(o.buyer_id,line.course_id,'purchase','commerce:test:'||o.id::text,
        case when line.access_days is not null then now()+make_interval(days=>line.access_days) end);
    end loop;
    if not found then raise exception using message='commerce_empty_order'; end if;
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

create function public.commerce_machine(operation text, raw text, issued bigint, signature text) returns jsonb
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
  if operation='mail_claim' then
    with candidate as (
      select n.id from app_private.notification_outbox n join app_private.orders o on o.id=n.order_id
      where o.environment='test' and o.buyer_email ~* '^[a-z0-9._+%-]+@(example|kursavio)\.test$'
        and n.sent_at is null and n.next_at<=statement_timestamp() and (n.leased_until is null or n.leased_until<=statement_timestamp())
      order by n.created_at,n.id limit 1 for update of n skip locked
    ), leased as (
      update app_private.notification_outbox n set lease=gen_random_uuid(),leased_until=now()+interval '45 seconds',attempts=n.attempts+1
      from candidate c where c.id=n.id returning n.*
    ) select jsonb_build_object('id',n.id,'lease',n.lease,'kind',n.kind,'email',o.buyer_email,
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

revoke all on function app_private.commerce_status(app_private.orders),app_private.commerce_order_summary(app_private.orders),
  app_private.commerce_order_detail(app_private.orders,boolean),app_private.commerce_apply_event(jsonb),app_private.commerce_fulfill(uuid)
  from public,anon,authenticated;
revoke all on function public.commerce_customer(text,uuid,integer),public.commerce_payment(text,uuid,uuid,text),
  public.commerce_machine(text,text,bigint,text) from public,anon,authenticated;
grant execute on function public.commerce_customer(text,uuid,integer),public.commerce_payment(text,uuid,uuid,text) to authenticated;
grant execute on function public.commerce_machine(text,text,bigint,text) to anon;
