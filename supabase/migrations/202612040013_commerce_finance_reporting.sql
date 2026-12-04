create function app_private.finance_dashboard(period text) returns jsonb
language sql stable set search_path='' as $$
  with axes as (
    select (now() at time zone 'Europe/Warsaw')::date as today,
      case when period in ('day','week','month','quarter') then period else 'day' end as step
  ), ticks as (
    select step, generate_series(
      date_trunc(step,today::timestamp) - case step when 'quarter' then interval '21 months' when 'month' then interval '7 months'
        when 'week' then interval '7 weeks' else interval '7 days' end,
      date_trunc(step,today::timestamp),
      case step when 'quarter' then interval '3 months' when 'month' then interval '1 month'
        when 'week' then interval '1 week' else interval '1 day' end
    ) as bucket from axes
  ), data as (
    select step,bucket::date as date,
      (select coalesce(sum(e.amount_grosze),0) from app_private.finance_payments e
        where date_trunc(step,e.received_at at time zone 'Europe/Warsaw')=bucket) as payments,
      (select coalesce(sum(f.amount_grosze),0) from app_private.financial_entries f where f.kind='refund'
        and date_trunc(step,f.effective_on::timestamp)=bucket) as refunds
    from ticks
  ), sales as (
    select i.product_id,i.title,i.category,sum(i.amount_grosze) as amount,count(*) as orders
    from app_private.order_items i join app_private.orders o on o.id=i.order_id where o.environment='test' and o.status='paid'
      and exists(select 1 from app_private.finance_payments e where e.order_id=o.id and e.outcome='applied')
    group by i.product_id,i.title,i.category
  )
  select jsonb_build_object(
    'ordered',(select coalesce(sum(total_grosze),0) from app_private.orders where environment='test'),
    'paid',(select coalesce(sum(amount_grosze),0) from app_private.finance_payments),
    'overpaid',(select coalesce(sum(amount_grosze),0) from app_private.finance_payments where outcome in ('duplicate_payment','different_payment')),
    'refunds',(select coalesce(sum(amount_grosze),0) from app_private.financial_entries where kind='refund'),
    'reserved',(select coalesce(sum(amount_grosze),0) from app_private.payment_refunds where status not in ('completed','failed','rejected')),
    'fees',(select coalesce(sum(amount_grosze),0) from app_private.financial_entries where kind='fee'),
    'payouts',(select coalesce(sum(amount_grosze),0) from app_private.financial_entries where kind='payout'),
    'expenses',(select coalesce(sum(amount_grosze),0) from app_private.expense_register where verified_at is not null and category<>'fee'),
    'feeExpenses',(select coalesce(sum(amount_grosze),0) from app_private.expense_register where verified_at is not null and category='fee'),
    'average',(select coalesce(round(avg(o.total_grosze)),0) from app_private.orders o where o.environment='test' and o.status='paid'
      and exists(select 1 from app_private.finance_payments e where e.order_id=o.id and e.outcome='applied')),
    'chart',(select coalesce(jsonb_agg(to_jsonb(d) order by d.date),'[]') from data d),
    'products',(select coalesce(jsonb_agg(to_jsonb(s) order by s.amount desc),'[]') from (select * from sales order by amount desc limit 12) s),
    'categories',(select coalesce(jsonb_agg(to_jsonb(x) order by x.amount desc),'[]')
      from (select s.category,sum(s.amount) amount from sales s group by s.category order by amount desc limit 12) x)
  )
$$;

create function app_private.finance_quarters() returns jsonb
language sql stable set search_path='' as $$
  with today as (select (now() at time zone 'Europe/Warsaw')::date as current_day),
  quarters as (select generate_series(date_trunc('quarter',current_day)-interval '21 months',date_trunc('quarter',current_day),interval '3 months')::date first_day from today),
  aggregates as (
    select q.first_day as start,extract(year from q.first_day) as "year",extract(quarter from q.first_day) as "quarter",
      v.ceiling_grosze as ceiling,v.revision,v.approved_at as approved,v.source,
      coalesce((select sum(s.amount_grosze) from app_private.sales_register s where s.effective_on>=q.first_day and s.effective_on<q.first_day+interval '3 months'),0) as register,
      coalesce((select sum(case when l.kind='accrued_correction' then -l.amount_grosze else l.amount_grosze end) from app_private.commerce_reporting_entries l
        where l.environment='test' and l.kind in ('accrued','other_accrued','accrued_correction') and l.effective_on>=q.first_day and l.effective_on<q.first_day+interval '3 months'),0) as prior
    from quarters q left join lateral (select * from app_private.commerce_limit_versions c where c.year=extract(year from q.first_day)
      and c.environment='test' and (c.revision=1 or (c.updated_at at time zone 'Europe/Warsaw')::date<q.first_day+interval '3 months')
      order by (c.approved_at is not null) desc,c.revision desc limit 1) v on true
  )
  select coalesce(jsonb_agg(to_jsonb(a) order by a.start desc),'[]') from aggregates a
$$;

create function public.commerce_finance_read(operation text, filters jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  caller uuid:=app_private.assessment_user();
  target uuid:=(nullif(filters->>'id',''))::uuid;
  page_no integer:=least(10000,greatest(1,case when filters->>'page' ~ '^[0-9]{1,5}$' then (filters->>'page')::integer else 1 end));
  term text:=left(coalesce(filters->>'q',''),100);
  state text:=left(coalesce(filters->>'status',''),30);
  own boolean:=left(operation,3)='my_';
  limit_rows integer:=20;
  rows jsonb;
  result jsonb;
  total bigint;
begin
  if caller is null or not app_private.commerce_enabled() or octet_length(filters::text)>2048 then return null; end if;
  if not own then
    perform app_private.admin_need(case when operation in ('claims','claim','claim_orders','assignees') then 'sales_support' else 'sales_ops' end,operation='export');
  end if;
  if operation='summary' then return app_private.finance_dashboard(filters->>'period'); end if;
  if operation='quarters' then return app_private.finance_quarters(); end if;
  if operation='configuration' then
    return jsonb_build_object('policies',(select coalesce(jsonb_agg(to_jsonb(p)-'actor' order by p.created_at desc),'[]')
      from (select * from app_private.finance_policies order by created_at desc limit 20) p),
      'seller',(select to_jsonb(p) from app_private.finance_seller_profiles p order by revision desc limit 1),
      'accounts',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'provider',provider)),'[]') from app_private.commerce_gateway_accounts));
  end if;
  if operation in ('orders','my_orders','claim_orders') then
    select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at desc),'[]') into rows from (
      select o.id,o.number,o.status,o.total_grosze,o.created_at,
        (select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'title',i.title,'amount_grosze',i.amount_grosze) order by i.title),'[]')
          from app_private.order_items i where i.order_id=o.id) as items
      from app_private.orders o where o.environment='test' and (not own or o.buyer_id=caller)
        and (target is null or target=o.id) and (term='' or position(upper(term) in o.number)>0)
      order by o.created_at desc,o.id limit 50
    ) t;
    return rows;
  end if;
  if operation='payments' then
    return (select coalesce(jsonb_agg(to_jsonb(t) order by t.received_at desc),'[]') from (
      select p.*, o.number as order_number,p.amount_grosze-(select coalesce(sum(r.amount_grosze),0) from app_private.payment_refunds r
        where (r.provider,r.payment_event_id)=(p.provider,p.event_id) and r.status not in ('failed','rejected')) as remaining
      from app_private.finance_payments p join app_private.orders o on o.id=p.order_id
      where (target is null or p.order_id=target) and (term='' or position(upper(term) in o.number)>0)
        and (state='' or p.outcome=state)
      order by p.received_at desc,p.event_id limit 50
    ) t);
  end if;
  if operation in ('refunds','my_refunds') then
    with filtered as (
      select f.id,f.status,f.amount_grosze,f.requested_at,o.id as order_id,o.number as order_number,
        p.outcome
      from app_private.payment_refunds f join app_private.orders o on o.id=f.order_id
      join app_private.finance_payments p on (p.provider,p.event_id)=(f.provider,f.payment_event_id)
      where o.environment='test' and (not own or o.buyer_id=caller) and (state='' or state=f.status)
        and (term='' or position(upper(term) in o.number)>0)
    )
    select (select count(*) from filtered),coalesce(jsonb_agg(to_jsonb(t) order by t.requested_at desc),'[]')
      into total,rows from (select * from filtered order by requested_at desc,id limit limit_rows offset (page_no-1)*limit_rows) t;
    return jsonb_build_object('rows',rows,'total',total);
  end if;
  if operation in ('refund','my_refund') then
    return (select (to_jsonb(f)-'request_hash'-'request_key'-'gateway_account'-'external_payment'-'requested_by'-'approved_by')||
      jsonb_build_object('order_number',o.number,'can_approve',not own and f.requested_by<>caller,
        'outcome',p.outcome,'allocations',(select coalesce(jsonb_agg(jsonb_build_object('title',i.title,'amount_grosze',a.amount_grosze,'revoke_access',a.revoke_access)),'[]')
          from app_private.refund_allocations a join app_private.order_items i on i.id=a.item_id where a.refund_id=f.id),
        'events',(select coalesce(jsonb_agg(to_jsonb(e)-'actor' order by e.recorded_at,e.id),'[]') from app_private.refund_events e where e.refund_id=f.id),
        'document',(select d.id from app_private.sales_documents d where d.refund_id=f.id and d.kind='refund'))
      from app_private.payment_refunds f join app_private.orders o on o.id=f.order_id
      join app_private.finance_payments p on (p.provider,p.event_id)=(f.provider,f.payment_event_id)
      where f.id=target and o.environment='test' and (not own or o.buyer_id=caller));
  end if;
  if operation='assignees' then
    return (select coalesce(jsonb_agg(jsonb_build_object('id',u.user_id,'name',u.first_name,'role',r.role) order by u.first_name),'[]')
      from public.profiles u join public.user_roles r on r.user_id=u.user_id where r.role in ('support','admin','superadmin'));
  end if;
  if operation in ('claims','my_claims') then
    with filtered as (
      select c.id,c.number,c.kind,c.channel,c.status,c.received_at,c.due_at,o.number as order_number
      from app_private.customer_claims c join app_private.orders o on o.id=c.order_id
      where o.environment='test' and (not own or o.buyer_id=caller) and (state='' or state=c.status)
        and (term='' or position(upper(term) in o.number)>0 or position(term in c.number::text)>0)
    )
    select (select count(*) from filtered),coalesce(jsonb_agg(to_jsonb(t) order by t.received_at desc),'[]')
      into total,rows from (select * from filtered order by received_at desc,id limit limit_rows offset (page_no-1)*limit_rows) t;
    return jsonb_build_object('rows',rows,'total',total);
  end if;
  if operation in ('claim','my_claim') then
    return (select (to_jsonb(c)-'request_key'-'created_by'-'assignee')||jsonb_build_object(
      'order_number',o.number,'customer',case when not own then p.first_name end,'item',i.title,
      'assignee',case when not own then operator.first_name end,
      'request',(select to_jsonb(d) from app_private.document_requests d where d.claim_id=c.id),
      'refunds',(select coalesce(jsonb_agg(jsonb_build_object('id',f.id,'status',f.status,'amount_grosze',f.amount_grosze) order by f.requested_at desc),'[]')
        from app_private.payment_refunds f where f.claim_id=c.id),
      'events',(select coalesce(jsonb_agg(to_jsonb(e)-'actor' order by e.recorded_at,e.id),'[]') from app_private.customer_claim_events e
        where e.claim_id=c.id and (not own or e.kind not in ('draft','assignment'))))
      from app_private.customer_claims c join app_private.orders o on o.id=c.order_id left join app_private.order_items i on i.id=c.item_id
      left join public.profiles p on p.user_id=o.buyer_id left join public.profiles operator on operator.user_id=c.assignee
      where c.id=target and o.environment='test' and (not own or o.buyer_id=caller));
  end if;
  if operation in ('documents','my_documents') then
    return (select coalesce(jsonb_agg(to_jsonb(t) order by t.issued_at desc),'[]') from (
      select d.id,d.number,d.kind,d.version,d.issued_at,d.order_id,d.original_id,d.snapshot->'total' as total,o.number as order_number
      from app_private.sales_documents d join app_private.orders o on o.id=d.order_id
      where o.environment='test' and (not own or o.buyer_id=caller) and (target is null or o.id=target)
      order by d.issued_at desc,d.id limit limit_rows offset (page_no-1)*limit_rows
    ) t);
  end if;
  if operation in ('document','my_document') then
    return (select (to_jsonb(d)-'actor'-'request_key') from app_private.sales_documents d join app_private.orders o on o.id=d.order_id
      where d.id=target and o.environment='test' and (not own or o.buyer_id=caller));
  end if;
  if operation in ('sales','export') then
    if operation='export' then
      limit_rows:=1000;
      perform app_private.admin_audit_event('finance_export','sales-register',jsonb_build_object('environment','test'));
    end if;
    return (select coalesce(jsonb_agg(to_jsonb(t) order by t.effective_on desc,t.created_at desc),'[]') from (
      select s.id,s.kind,s.amount_grosze,s.effective_on,s.evidence,s.document_id,s.correction_of,o.number as order_number,s.created_at,
        (select coalesce(sum(m.amount_grosze),0) from app_private.sales_register m
          where (m.effective_on,m.created_at,m.id)<=(s.effective_on,s.created_at,s.id)) as accumulated
      from app_private.sales_register s left join app_private.orders o on o.id=s.order_id
      order by s.effective_on desc,s.created_at desc,s.id limit limit_rows offset (page_no-1)*limit_rows
    ) t);
  end if;
  if operation='expenses' then
    return (select coalesce(jsonb_agg(to_jsonb(t)-'actor'-'verified_by' order by t.effective_on desc,t.created_at desc),'[]') from (
      select * from app_private.expense_register order by effective_on desc,created_at desc,id limit limit_rows offset (page_no-1)*limit_rows
    ) t);
  end if;
  if operation='settlements' then
    return (select coalesce(jsonb_agg(to_jsonb(t)-'fingerprint'-'actor' order by t.created_at desc),'[]') from (
      select b.*, (select count(*) from app_private.settlement_entries e where e.batch_id=b.id and e.match<>'matched') as differences
      from app_private.settlement_batches b order by b.created_at desc,b.id limit limit_rows offset (page_no-1)*limit_rows
    ) t);
  end if;
  if operation='settlement' then
    return (select (to_jsonb(b)-'fingerprint'-'actor')||jsonb_build_object(
      'rows',(select coalesce(jsonb_agg(to_jsonb(e) order by e.effective_on,e.reference),'[]') from app_private.settlement_entries e where e.batch_id=b.id),
      'balance',b.opening_grosze+(select coalesce(sum(case when e.kind in ('payment','correction') then e.amount_grosze else -e.amount_grosze end),0)
        from app_private.settlement_entries e where e.batch_id=b.id))
      from app_private.settlement_batches b where b.id=target);
  end if;
  return result;
end
$$;
revoke all on function app_private.finance_dashboard(text),app_private.finance_quarters() from public,anon,authenticated;
revoke all on function public.commerce_finance_read(text,jsonb) from public,anon,authenticated;
grant execute on function public.commerce_finance_read(text,jsonb) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('kursavio-private-sales','kursavio-private-sales',false,5242880,array['application/pdf'])
on conflict (id) do nothing;
