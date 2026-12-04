create or replace function app_private.admin_can(permission text) returns boolean
language sql stable set search_path='' as $$
  select case
    when permission in ('desk') then app_private.has_role('{editor,support,admin,superadmin}')
    when permission in ('academy','author','media','questions','website') then app_private.has_role('{editor,admin,superadmin}')
    when permission in ('support','customers','sales_support') then app_private.has_role('{support,admin,superadmin}')
    when permission in ('publish','pricing','access','certificates','audit','sales_ops') then app_private.has_role('{admin,superadmin}')
    when permission in ('owner') then app_private.has_role('{superadmin}')
    else false
  end
$$;

create function app_private.commerce_sales_filter(filters jsonb) returns setof app_private.orders
language sql stable set search_path='' as $$
  select o.* from app_private.orders o where o.environment='test'
    and (nullif(filters->>'q','') is null or position(upper(left(filters->>'q',70)) in o.number)>0 or o.id::text=filters->>'q')
    and (nullif(filters->>'status','') is null or app_private.commerce_status(o)=filters->>'status'
      or (filters->>'status'='review' and o.review_reason is not null)
      or (filters->>'status'='fulfilled' and o.fulfillment='fulfilled'))
    and (nullif(filters->>'from','') is null or o.created_at>=((filters->>'from')::date::timestamp at time zone 'Europe/Warsaw'))
    and (nullif(filters->>'to','') is null or o.created_at<(((filters->>'to')::date+1)::timestamp at time zone 'Europe/Warsaw'))
    and (nullif(filters->>'product','') is null or exists(select 1 from app_private.order_items i where i.order_id=o.id and i.product_id=filters->>'product'))
$$;

create function public.commerce_admin(section text, filters jsonb default '{}', target uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  page_no integer:=greatest(1,least(case when filters->>'page' ~ '^[0-9]{1,5}$' then (filters->>'page')::integer else 1 end,10000));
  selected_order app_private.orders;
  can_operate boolean:=app_private.admin_can('sales_ops');
  buyer uuid:=app_private.assessment_user();
begin
  perform app_private.admin_need(case when section='detail' or section='orders' then 'sales_support' else 'sales_ops' end,
    section in ('export','retry'));
  if octet_length(filters::text)>1500 then return null; end if;
  if section in ('list','orders','payments','detail','report','retry','export') and not app_private.commerce_enabled() then return null; end if;
  if section='orders' then
    return jsonb_build_object('total',(select count(*) from app_private.commerce_sales_filter(filters)),
      'rows',(select coalesce(jsonb_agg(app_private.commerce_order_summary(q) order by q.created_at desc,q.id),'[]'::jsonb) from
        (select * from app_private.commerce_sales_filter(filters) order by created_at desc,id offset (page_no-1)*20 limit 20) q),
      'products',(select coalesce(jsonb_agg(to_jsonb(x) order by x.title),'[]'::jsonb) from
        (select product_id,max(title) as title from app_private.order_items group by product_id limit 100) x));
  end if;
  if section='detail' then
    select * into selected_order from app_private.orders where id=target and environment='test';
    if not found then return null; end if;
    return (case when can_operate then app_private.commerce_order_detail(selected_order,true)
      else app_private.commerce_order_summary(selected_order) || jsonb_build_object('attempts',(
        select coalesce(jsonb_agg(jsonb_build_object('status',a.status,'method',a.method,'amount',a.amount_grosze,
          'createdAt',a.created_at) order by a.created_at desc,a.id),'[]'::jsonb) from app_private.payment_attempts a where a.order_id=selected_order.id)) end)
      || jsonb_build_object('history',(select coalesce(jsonb_agg(to_jsonb(h)-'id'-'order_id' order by h.id),'[]'::jsonb) from app_private.order_status_history h where h.order_id=selected_order.id),
      'fulfillmentEvents',(select coalesce(jsonb_agg(to_jsonb(f)-'id'-'order_id' order by f.id),'[]'::jsonb) from app_private.fulfillment_events f where f.order_id=selected_order.id),
      'events',case when can_operate then (select coalesce(jsonb_agg(to_jsonb(e)-'payload_hash'-'order_id' order by e.received_at,e.event_id),'[]'::jsonb)
        from app_private.payment_events e where e.order_id=selected_order.id) end);
  end if;
  if section='retry' then
    if not app_private.commerce_rate_limit(buyer,'sales-retry',8) then return jsonb_build_object('error','rate'); end if;
    select * into selected_order from app_private.orders where id=target and environment='test' for update;
    if not found or selected_order.status<>'paid' or selected_order.fulfillment<>'needs_review' or not exists(select 1 from app_private.fulfillment_events f
      where f.order_id=selected_order.id and f.outcome='failed') or not exists(select 1 from app_private.payment_events e
      where e.order_id=selected_order.id and e.outcome='applied' and e.event_type='paid') then return null; end if;
    update app_private.orders set fulfillment='pending' where id=selected_order.id;
    insert into app_private.fulfillment_events(order_id,outcome) values(selected_order.id,'retry_requested');
    perform app_private.admin_audit_event('commerce_fulfillment_retry',selected_order.id::text,jsonb_build_object('environment','test'));
    return jsonb_build_object('id',selected_order.id);
  end if;
  if section='export' then
    if not app_private.commerce_rate_limit(buyer,'sales-export',5) then return jsonb_build_object('error','rate'); end if;
    perform app_private.admin_audit_event('commerce_export','test',jsonb_build_object('scope','filtered_orders'));
    return (select coalesce(jsonb_agg(jsonb_build_array(o.number,o.created_at,o.total_grosze,o.currency,
      app_private.commerce_status(o),o.fulfillment,coalesce(o.review_reason,''),o.environment) order by o.created_at desc,o.id),'[]'::jsonb)
      from (select * from app_private.commerce_sales_filter(filters) order by created_at desc,id limit 2000) o);
  end if;
  if section='payments' then
    return jsonb_build_object('total',(select count(*) from app_private.payment_attempts a join app_private.commerce_sales_filter(filters) o on o.id=a.order_id),
      'rows',(select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id),'[]'::jsonb) from (
        select a.id,a.created_at,a.status,a.method,a.amount_grosze,a.currency,o.number,o.id as order_id
        from app_private.payment_attempts a join app_private.commerce_sales_filter(filters) o on o.id=a.order_id
        order by a.created_at desc,a.id offset (page_no-1)*20 limit 20) x));
  end if;
  if section='report' then
    return (
      with orders as materialized (select * from app_private.commerce_sales_filter(filters)),
      attempts as materialized (select a.* from app_private.payment_attempts a join orders o on o.id=a.order_id),
      totals as (select count(*) as count, count(*) filter(where status='paid') as paid,
        count(*) filter(where app_private.commerce_status(o)='pending') as pending, count(*) filter(where review_reason is not null) as review,
        coalesce(sum(total_grosze),0) as ordered, coalesce(sum(total_grosze) filter(where fulfillment='fulfilled'),0) as fulfilled,
        coalesce(trunc(sum(total_grosze) filter(where status='paid')/nullif(count(*) filter(where status='paid'),0)),0)::bigint as average from orders o),
      received as (select coalesce(sum(amount_grosze) filter(where status='paid'),0) as received,
        count(*) filter(where status='failed') as failed_attempts from attempts),
      review as (select coalesce(sum(a.amount_grosze),0) as reconcile from attempts a join app_private.payment_events e
        on e.attempt_id=a.id and e.outcome in ('late_payment','duplicate_payment')),
      sold as (select i.product_id,max(i.title) as title,count(*) as units,sum(i.amount_grosze) as amount
        from app_private.order_items i join orders o on o.id=i.order_id and o.status='paid'
        group by i.product_id order by units desc,i.product_id limit 10),
      periods as (select (created_at at time zone 'Europe/Warsaw')::date as day,count(*) as orders,
        sum(total_grosze) as ordered, coalesce(sum(total_grosze) filter(where status='paid'),0) as paid
        from orders group by 1 order by 1 desc limit 31)
      select to_jsonb(t)||to_jsonb(r)||to_jsonb(v)||jsonb_build_object(
        'units',(select count(*) from app_private.order_items i join orders o on o.id=i.order_id where o.status='paid'),
        'products',(select coalesce(jsonb_agg(to_jsonb(s) order by units desc,product_id),'[]') from sold s),
        'periods',(select coalesce(jsonb_agg(to_jsonb(p) order by day desc),'[]') from periods p)) from totals t,received r,review v
    );
  end if;
  if section='readiness' then
    return (select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'title',v.title,'status',c.status,'archived',c.archived_at is not null,
      'categoryVisible',cat.visible,'version',v.version,'publishedVersion',c.current_version,'workflow',e.workflow,
      'review',e.review,'checks',app_private.admin_course_checks(c.id,v.version),'enabled',p.enabled,
      'price',(select x.amount_grosze from public.prices x where x.product_id=p.id and x.starts_at<=statement_timestamp()
        and (x.ends_at is null or x.ends_at>statement_timestamp()) order by x.starts_at desc limit 1),
      'materials',(select count(*) from public.materials m where (m.course_id,m.version)=(c.id,v.version) and m.published),
      'videos',(select count(*) from public.materials m where (m.course_id,m.version)=(c.id,v.version) and m.kind='video' and m.published),
      'projects',(select count(*) from app_private.project_packages x where (x.course_id,x.version)=(c.id,v.version) and x.state='approved'),
      'pendingProjects',(select count(*) from app_private.project_packages x where (x.course_id,x.version)=(c.id,v.version) and x.state in ('reserved','validated')),
      'certificate',v.catalog_fields->'certificate','gate',app_private.admin_course_gate(c.id,v.version,c.access))
      order by array_position(array['SN-016','SN-001','SN-031'],c.id)),'[]'::jsonb)
      from public.courses c join public.categories cat on cat.id=c.category_id
      join lateral(select * from public.course_versions r where r.course_id=c.id order by string_to_array(r.version,'.')::integer[] desc limit 1) v on true
      left join app_private.course_editorial e on (e.course_id,e.version)=(c.id,v.version)
      left join public.products p on p.course_id=c.id where c.id in ('SN-016','SN-001','SN-031'));
  end if;
  return null;
exception when invalid_datetime_format or datetime_field_overflow or invalid_text_representation then return null;
end
$$;

revoke all on function app_private.commerce_sales_filter(jsonb),public.commerce_admin(text,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.commerce_admin(text,jsonb,uuid) to authenticated;
