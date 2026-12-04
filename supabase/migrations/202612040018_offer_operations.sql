create function app_private.offer_admin_entry(p public.products) returns jsonb
language sql stable set search_path='' as $$
  select jsonb_build_object('id',p.id,'title',coalesce(o.title,'Kursavio Premium '||p.premium_days),
    'slug',o.slug,'kind',coalesce(o.kind::text,'premium'),'enabled',p.enabled,'days',p.premium_days,
    'amount',(select x.amount_grosze from public.prices x where x.product_id=p.id and x.starts_at<=statement_timestamp()
      and (x.ends_at is null or x.ends_at>statement_timestamp()) order by x.starts_at desc limit 1),
    'versions',(select coalesce(jsonb_agg(to_jsonb(v)-'created_by'-'approved_by'||
      jsonb_build_object('ready',app_private.offer_program_ready(v.id),'members',m.courses,
        'individualTotal',m.total,'missingPrices',m.missing_prices) order by v.edition desc),'[]')
      from (select * from app_private.offer_versions where product_id=p.id order by edition desc limit 30) v
      cross join lateral (
        select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'title',cv.title,'ready',app_private.offer_course_ready(c.id),
          'assessment',member.assessment_id,'amount',cost.amount_grosze) order by member.position),'[]') as courses,
          coalesce(sum(cost.amount_grosze),0) as total,count(*) filter(where cost.amount_grosze is null) as missing_prices
        from app_private.offer_version_courses member join public.courses c on c.id=member.course_id
        join public.course_versions cv on (cv.course_id,cv.version)=(c.id,c.current_version)
        left join public.products single on single.course_id=c.id
        left join lateral (select amount_grosze from public.prices x where x.product_id=single.id and starts_at<=statement_timestamp()
          and (ends_at is null or ends_at>statement_timestamp()) order by starts_at desc limit 1) cost on true
        where member.edition_id=v.id
      ) m))
  from (select 1) x left join public.offers o on (o.kind,o.slug)=(p.offer_kind,p.offer_slug)
$$;

create function public.offer_admin_list(section text, search text default '', page_no integer default 1, status_filter text default '')
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare q text:=left(btrim(coalesce(search,'')),120); page_offset integer:=(greatest(1,least(coalesce(page_no,1),10000))-1)*12;
begin
  perform app_private.admin_need(case when section='periods' then 'access' else 'pricing' end,false);
  if section='courses' then
    return (with matching as (
      select c.id,c.slug,v.title,c.status,c.current_version from public.courses c
      join public.course_versions v on (v.course_id,v.version)=(c.id,c.current_version)
      where q='' or strpos(lower(c.id||' '||v.title),lower(q))>0
    ), paged as (select * from matching order by title,id limit 12 offset page_offset)
    select jsonb_build_object('total',(select count(*) from matching),'rows',coalesce(jsonb_agg(to_jsonb(p)||
      jsonb_build_object('ready',app_private.offer_course_ready(p.id),'exam',(
        select a.id from app_private.assessments a where (a.course_id,a.course_version)=(p.id,p.current_version)
          and a.current and a.kind='final' order by a.slug limit 1)) order by p.title,p.id),'[]')) from paged p);
  end if;
  if section='periods' then
    if not app_private.commerce_enabled() then return null; end if;
    return (with matching as (
      select p.item_id,p.order_id,p.days,p.starts_at,p.ends_at,p.renewed,p.revoked_at,o.number,
        case when p.revoked_at is not null then 'refunded' when p.starts_at>statement_timestamp() then 'scheduled'
          when p.ends_at<=statement_timestamp() then 'expired'
          when p.ends_at<=statement_timestamp()+interval '168 hours' then 'ending' else 'active' end state
      from app_private.premium_periods p join app_private.orders o on o.id=p.order_id
      where o.environment='test' and (q='' or strpos(lower(o.number),lower(q))>0)
    ), filtered as (select * from matching where status_filter='' or state=status_filter),
      paged as (select * from filtered order by starts_at desc,item_id limit 12 offset page_offset)
    select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce(jsonb_agg(to_jsonb(p)||
      jsonb_build_object('sources',(select count(*) from public.course_entitlements g where g.user_id=(
        select user_id from app_private.premium_periods where item_id=p.item_id) and g.source='subscription'
        and g.source_reference='commerce:premium:'||p.item_id)) order by p.starts_at desc,p.item_id),'[]')) from paged p);
  end if;
  if section not in ('pakiety','sciezki','premium') then return null; end if;
  return (with matching as (
    select p.id from public.products p left join public.offers o on (o.kind,o.slug)=(p.offer_kind,p.offer_slug)
    where (p.offer_kind::text=section or (section='premium' and p.premium_days is not null))
      and (q='' or strpos(lower(p.id||' '||coalesce(o.title,'')),lower(q))>0)
      and (status_filter='' or exists(select 1 from app_private.offer_versions v where v.product_id=p.id and v.status=status_filter)
        or (status_filter='unversioned' and not exists(select 1 from app_private.offer_versions v where v.product_id=p.id)))
  ), paged as (select id from matching order by id limit 12 offset page_offset)
  select jsonb_build_object('total',(select count(*) from matching),'rows',coalesce(jsonb_agg(app_private.offer_admin_entry(p) order by p.id),'[]'))
    from paged h join public.products p on p.id=h.id);
end
$$;

create function public.offer_admin_product(target text) returns jsonb
language sql stable security definer set search_path='' as $$
  select app_private.offer_admin_entry(p) from public.products p
  where app_private.admin_can('pricing') and p.id=target and p.course_id is null
$$;

create function public.offer_admin_write(operation text,target text,payload jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare p public.products; v app_private.offer_versions; next_id uuid; member jsonb; idx integer:=0;
  current_price bigint; prices integer; why text:=btrim(coalesce(payload->>'note',''));
begin
  perform app_private.admin_need(case when operation='draft' then 'pricing' else 'publish' end,true);
  if operation not in ('draft','approve','archive') or octet_length(payload::text)>90000 or length(why) not between 8 and 1000 then
    raise exception 'offer_input' using errcode='22023';
  end if;
  select * into p from public.products x where x.id=target and x.course_id is null for update;
  if not found then raise exception 'offer_missing' using errcode='42501'; end if;
  if operation='draft' then
    if jsonb_typeof(payload->'members') is distinct from 'array' or jsonb_array_length(payload->'members') not between 1 and 250
      or jsonb_typeof(payload->'goals') is distinct from 'array'
      or ((payload->>'certificate')::boolean or (payload->>'project')::boolean) and p.offer_kind is distinct from 'sciezki'::public.offer_kind
      then raise exception 'offer_input' using errcode='22023'; end if;
    insert into app_private.offer_versions(product_id,edition,title,description,audience,goals,requirements,access_terms,
      completion_terms,proposed_amount,project_required,certificate_program,created_by,note)
    select p.id,coalesce(max(x.edition),0)+1,btrim(payload->>'title'),btrim(payload->>'description'),btrim(payload->>'audience'),
      array(select btrim(item) from jsonb_array_elements_text(payload->'goals') item where length(btrim(item)) between 3 and 300),
      btrim(payload->>'requirements'),btrim(payload->>'access'),btrim(payload->>'completion'),
      (payload->>'amount')::integer,coalesce((payload->>'project')::boolean,false),coalesce((payload->>'certificate')::boolean,false),
      auth.uid(),why from app_private.offer_versions x where x.product_id=p.id returning id into next_id;
    for member in select value from jsonb_array_elements(payload->'members') loop
      idx:=idx+1;
      if member->>'assessment' is not null and (p.offer_kind is distinct from 'sciezki'::public.offer_kind or
        not exists(select 1 from app_private.assessments a join public.courses c on (c.id,c.current_version)=(a.course_id,a.course_version)
          where a.id=(member->>'assessment')::uuid and a.course_id=member->>'id' and a.kind='final' and a.current))
        then raise exception 'offer_assessment' using errcode='22023'; end if;
      insert into app_private.offer_version_courses(edition_id,course_id,position,assessment_id)
        values(next_id,member->>'id',idx,(member->>'assessment')::uuid);
    end loop;
  else
    select * into v from app_private.offer_versions x where x.id=(payload->>'edition')::uuid and x.product_id=p.id for update;
    if not found or v.status='archived' then raise exception 'offer_conflict' using errcode='40001'; end if;
    next_id:=v.id;
    if operation='archive' then
      update app_private.offer_versions set status='archived' where id=v.id;
    else
      select count(*),min(x.id) into prices,current_price from public.prices x where x.product_id=p.id
        and x.starts_at<=statement_timestamp() and (x.ends_at is null or x.ends_at>statement_timestamp()) and x.amount_grosze>0;
      if v.status<>'draft' or v.created_by is not distinct from auth.uid() or prices<>1 or not p.enabled
        or not app_private.commerce_enabled()
        or not exists(select 1 from app_private.commerce_test_products t where t.product_id=p.id)
        or not exists(select 1 from auth.users u where u.id=auth.uid() and u.email ~* '@(example|kursavio)\.test$')
        or not app_private.offer_program_ready(v.id)
        or exists(select 1 from app_private.offer_version_courses m join public.courses c on c.id=m.course_id
          where m.edition_id=v.id and not app_private.commerce_fixture(c.id,c.slug))
        then raise exception 'offer_gate' using errcode='42501'; end if;
      update app_private.offer_versions set status='archived' where product_id=p.id and status='approved';
      update app_private.offer_versions set status='approved',price_id=current_price,approved_at=clock_timestamp(),approved_by=auth.uid() where id=v.id;
    end if;
  end if;
  insert into public.admin_audit(actor_id,action,detail) values(auth.uid(),'offer_'||operation,
    jsonb_build_object('product',target,'edition',next_id,'reason',why));
  return next_id;
end
$$;

create function public.offer_sales_report() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  perform app_private.admin_need('pricing',false);
  if not app_private.commerce_enabled() then return null; end if;
  return (with paid as (
    select o.id,o.total_grosze from app_private.orders o where o.environment='test' and o.status='paid'
      and exists(select 1 from app_private.finance_payments e where e.order_id=o.id and e.outcome='applied')
  ), gross as (
    select i.product_kind,count(*) sales,sum(i.amount_grosze) total from paid o
    join app_private.order_items i on i.order_id=o.id group by i.product_kind
  ), refunded as (
    select i.product_kind,sum(a.amount_grosze) total from app_private.refund_allocations a
    join app_private.payment_refunds r on r.id=a.refund_id and r.status='completed' and r.environment='test'
    join app_private.order_items i on i.id=a.item_id group by i.product_kind
  ), period_stats as (
    select count(*) filter(where revoked_at is null and starts_at<=statement_timestamp() and ends_at>statement_timestamp()) active,
      count(*) filter(where revoked_at is null and ends_at<=statement_timestamp()) expired,
      count(*) filter(where revoked_at is null and starts_at>statement_timestamp()) scheduled,
      count(*) filter(where renewed) renewals,count(*) filter(where revoked_at is not null) revoked from app_private.premium_periods
  )
  select jsonb_build_object('items',(select jsonb_agg(jsonb_build_object('kind',k,'count',coalesce(g.sales,0),
      'amount',coalesce(g.total,0),'refunds',coalesce(r.total,0)) order by n)
    from unnest(array['course','bundle','path','premium30','premium365']) with ordinality as labels(k,n)
    left join gross g on g.product_kind=k left join refunded r on r.product_kind=k),
    'periods',(select to_jsonb(p) from period_stats p),
    'average',coalesce((select round(avg(total_grosze)) from paid),0),
    'payments',coalesce((select sum(amount_grosze) from app_private.finance_payments),0),
    'refunds',coalesce((select sum(amount_grosze) from app_private.financial_entries where kind='refund'),0),
    'overpayments',coalesce((select sum(amount_grosze) from app_private.finance_payments where outcome in ('duplicate_payment','different_payment')),0),
    'settlements',coalesce((select sum(amount_grosze) from app_private.financial_entries where kind='payout'),0)));
end
$$;

revoke all on function app_private.offer_admin_entry(public.products),public.offer_admin_list(text,text,integer,text),
  public.offer_admin_product(text),public.offer_admin_write(text,text,jsonb),public.offer_sales_report() from public,anon,authenticated;
grant execute on function public.offer_admin_list(text,text,integer,text),
  public.offer_admin_product(text),public.offer_admin_write(text,text,jsonb),public.offer_sales_report() to authenticated;
