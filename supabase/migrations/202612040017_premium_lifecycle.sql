create or replace function app_private.commerce_order_summary(o app_private.orders) returns jsonb
language sql stable set search_path='' as $$
  select jsonb_build_object('id',o.id,'number',o.number,'environment',o.environment,'createdAt',o.created_at,
    'expiresAt',o.expires_at,'status',app_private.commerce_status(o),'fulfillment',o.fulfillment,'review',o.review_reason,
    'total',o.total_grosze,'paidAt',o.paid_at,'fulfilledAt',o.fulfilled_at,
    'latestAttempt',(select a.status from app_private.payment_attempts a where a.order_id=o.id order by a.created_at desc,a.id desc limit 1),
    'items',(select coalesce(jsonb_agg(jsonb_build_object('id',i.product_id,'priceId',i.price_id::text,'title',i.title,
      'amount',i.amount_grosze,'accessDays',i.access_days,'category',i.category,'updatePolicy',i.update_policy,
      'kind',i.product_kind,'snapshot',i.offer_snapshot,
      'period',(select jsonb_build_object('startsAt',p.starts_at,'endsAt',p.ends_at,'renewed',p.renewed,'revokedAt',p.revoked_at)
        from app_private.premium_periods p where p.item_id=i.id),
      'courses',(select jsonb_agg(jsonb_build_object('id',c.course_id,'title',c.title,'slug',c.slug,
        'version',c.course_version,'materials',c.materials) order by c.position,c.course_id)
        from app_private.order_item_courses c where (c.order_id,c.item_id)=(o.id,i.id))) order by i.title,i.product_id),'[]'::jsonb)
      from app_private.order_items i where i.order_id=o.id))
$$;

alter table app_private.notification_outbox drop constraint notification_outbox_kind_check;
alter table app_private.notification_outbox add constraint notification_outbox_kind_check check(
  (finance_key is null and kind in ('received','paid','access','failed','fulfillment_issue')) or
  (finance_key is not null and kind in ('claim_received','withdrawal_received','claim_reply','refund_requested','refund_approved',
    'refund_completed','refund_problem','document_issued','document_corrected','bundle_access','path_access',
    'premium_access','premium_renewal','premium_week','premium_day','premium_expired','path_completed','path_certificate'))
);

create function app_private.premium_activate(o app_private.orders, line app_private.order_items)
returns void language plpgsql set search_path='' as $$
declare
  previous timestamptz;
  realized_at timestamptz;
  period app_private.premium_periods;
begin
  -- Same ordering for fulfillment and refund: order row, then the account lock.
  perform pg_advisory_xact_lock(hashtextextended('premium-period:'||o.buyer_id,0));
  realized_at:=clock_timestamp();
  select max(p.ends_at) into previous from app_private.premium_periods p
    where p.user_id=o.buyer_id and p.revoked_at is null;
  insert into app_private.premium_periods(item_id,order_id,user_id,days,starts_at,ends_at,renewed)
    values(line.id,o.id,o.buyer_id,line.access_days,greatest(realized_at,previous),
      greatest(realized_at,previous)+make_interval(hours=>line.access_days*24),previous is not null or exists(
        select 1 from app_private.premium_periods p where p.user_id=o.buyer_id))
    returning * into period;
  insert into public.course_entitlements(user_id,course_id,source,source_reference,starts_at,expires_at)
    select o.buyer_id,c.course_id,'subscription','commerce:premium:'||line.id,period.starts_at,period.ends_at
    from app_private.order_item_courses c where (c.order_id,c.item_id)=(o.id,line.id);
  insert into public.enrollments(user_id,course_id)
    select o.buyer_id,c.course_id from app_private.order_item_courses c where (c.order_id,c.item_id)=(o.id,line.id)
    on conflict do nothing;
  perform app_private.finance_notice(o.id,line.id,case when period.renewed then 'premium_renewal' else 'premium_access' end);
  insert into app_private.notification_outbox(order_id,kind,finance_key,next_at)
    values(o.id,'premium_week',line.id,period.ends_at-interval '168 hours'),
      (o.id,'premium_day',line.id,period.ends_at-interval '24 hours'),
      (o.id,'premium_expired',line.id,period.ends_at)
    on conflict do nothing;
end
$$;

create function app_private.premium_refund_access() returns trigger
language plpgsql set search_path='' as $$
declare buyer uuid;
begin
  if new.status<>'completed' or old.status='completed' then return new; end if;
  select o.buyer_id into buyer from app_private.orders o where o.id=new.order_id and o.environment='test';
  if buyer is null then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended('premium-period:'||buyer,0));
  with ended as (
    update app_private.premium_periods p set revoked_at=new.finalized_at
      where p.order_id=new.order_id and p.revoked_at is null and app_private.finance_item_revoked(p.order_id,p.item_id)
      returning p.item_id
  )
  update public.course_entitlements g set revoked_at=new.finalized_at
    from ended e where g.user_id=buyer and g.source='subscription'
      and g.source_reference='commerce:premium:'||e.item_id and g.revoked_at is null;
  delete from app_private.notification_outbox n
    using app_private.premium_periods p
    where p.order_id=new.order_id and p.revoked_at is not null
      and n.finance_key=p.item_id and n.kind in ('premium_week','premium_day','premium_expired')
      and n.sent_at is null and n.lease is null;
  return new;
end
$$;
create trigger premium_refund_access after update of status on app_private.payment_refunds
  for each row execute function app_private.premium_refund_access();

revoke all on function app_private.premium_activate(app_private.orders,app_private.order_items),
 app_private.premium_refund_access() from public,anon,authenticated;

create or replace function app_private.commerce_fulfill(target uuid) returns text
language plpgsql set search_path='' as $$
declare o app_private.orders; line app_private.order_items; member record; granted integer:=0;
begin
  if not app_private.commerce_enabled() then return 'disabled'; end if;
  select * into o from app_private.orders where id=target and environment='test' for update;
  if not found or o.status<>'paid' or o.fulfillment<>'pending' then return 'ignored'; end if;
  if not exists(select 1 from app_private.payment_events e where e.order_id=o.id and e.outcome='applied'
    and e.event_type='paid' and (e.amount_grosze,e.currency,e.environment)=(o.total_grosze,o.currency,'test')) then return 'invalid'; end if;
  -- A worker may hold several order locks while draining its bounded batch.
  -- Defer instead of waiting when another transaction holds this account.
  if o.buyer_id is not null and exists(select 1 from app_private.order_items i
    where i.order_id=o.id and i.product_kind in ('premium30','premium365'))
    and not pg_try_advisory_xact_lock(hashtextextended('premium-period:'||o.buyer_id,0))
    then return 'deferred'; end if;
  begin
    if o.buyer_id is null or exists(select 1 from app_private.account_suspensions s where s.user_id=o.buyer_id) then
      raise exception using message='commerce_buyer_unavailable';
    end if;
    for line in select i.* from app_private.order_items i where i.order_id=o.id
      and not app_private.finance_item_revoked(i.order_id,i.id) order by i.id loop
      if not exists(select 1 from app_private.order_item_courses ic where ic.item_id=line.id) then
        raise exception 'commerce_empty_item';
      end if;
      for member in select c.course_id,c.slug from app_private.order_item_courses c
        where c.order_id=o.id and c.item_id=line.id order by c.course_id loop
        if not app_private.commerce_fixture(member.course_id,member.slug) or not exists(
          select 1 from public.courses c join public.course_versions v on (v.course_id,v.version)=(c.id,c.current_version)
          where c.id=member.course_id and app_private.commerce_fixture(c.id,c.slug) and c.status='published'
            and c.access='paid' and v.lms_enabled
        ) then raise exception 'commerce_course_unavailable'; end if;
        if line.product_kind not in ('premium30','premium365') then
          perform app_private.grant_course_access(o.buyer_id,member.course_id,'purchase','commerce:test:'||o.id::text,
            case when line.access_days is not null then now()+make_interval(days=>line.access_days) end);
        end if;
      end loop;
      if line.product_kind in ('premium30','premium365') then
        if line.offer_snapshot is null or line.access_days is distinct from
          (case when line.product_kind='premium30' then 30 else 365 end) then raise exception 'premium_invalid_snapshot'; end if;
        perform app_private.premium_activate(o,line);
      elsif line.product_kind in ('bundle','path') then
        perform app_private.finance_notice(o.id,line.id,line.product_kind||'_access');
      end if;
      granted:=granted+1;
    end loop;
    if granted=0 then
      if exists(select 1 from app_private.order_item_courses where order_id=o.id) then
        update app_private.orders set fulfillment='not_started',review_reason=null where id=o.id;
        return 'refunded';
      end if;
      raise exception using message='commerce_empty_order';
    end if;
    update app_private.orders set fulfillment='fulfilled',fulfilled_at=now(),
      review_reason=case when review_reason='fulfillment_error' then null else review_reason end where id=o.id;
    insert into app_private.fulfillment_events(order_id,outcome) values(o.id,'granted');
    if exists(select 1 from app_private.order_items i where i.order_id=o.id and i.product_kind='course'
      and not app_private.finance_item_revoked(i.order_id,i.id)) then
      insert into app_private.notification_outbox(order_id,kind) values(o.id,'access') on conflict do nothing;
    end if;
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
        and (n.kind not in ('premium_week','premium_day','premium_expired') or exists(
          select 1 from app_private.premium_periods p where p.item_id=n.finance_key and p.revoked_at is null
            and (n.kind='premium_expired' or p.ends_at>statement_timestamp())))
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
