alter table app_private.expense_register add column marketing_channel text check(marketing_channel in ('google','meta','other')),
  add column marketing_campaign_id uuid references app_private.marketing_campaigns;

create function app_private.marketing_deletion_requested() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  perform app_private.marketing_withdraw((select c.id from app_private.marketing_contacts c where c.user_id=new.user_id));
  return new;
end
$$;
create trigger marketing_account_request after insert on public.account_deletion_requests
  for each row execute function app_private.marketing_deletion_requested();

create function public.marketing_public(place text, target text default '') returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(to_jsonb(c)-'actor' order by c.priority desc,c.slug),'[]')
  from (select * from app_private.marketing_creatives a where app_private.commerce_enabled() and a.state='active'
    and (a.starts_at is null or a.starts_at<=statement_timestamp()) and (a.ends_at is null or a.ends_at>statement_timestamp())
    and ((a.kind='banner' and a.scope=place and (target='' or a.slug=target))
      or (a.kind='landing' and place='landing' and a.slug=target))
    order by a.priority desc,a.slug limit 3)c
$$;

create function app_private.marketing_report() returns jsonb
language sql stable set search_path='' as $$
  select jsonb_build_object(
    'active',(select count(*) from app_private.marketing_contacts where status='active'),
    'pending',(select count(*) from app_private.marketing_contacts where status='pending'),
    'unsubscribed',(select count(*) from app_private.marketing_contacts where status='unsubscribed'),
    'new30',(select count(*) from app_private.marketing_contacts where created_at>now()-interval '30 days'),
    'campaigns',(select count(*) from app_private.marketing_campaigns),
    'dispatched',(select count(*) from app_private.marketing_jobs where sent_at is not null),
    'queued',(select count(*) from app_private.marketing_jobs where sent_at is null and cancelled_at is null and exhausted_at is null),
    'failures',(select count(*) from app_private.marketing_jobs where exhausted_at is not null),
    'discounts',(select coalesce(sum(u.amount),0) from app_private.discount_uses u join app_private.orders o on o.id=u.order_id where o.status='paid' and app_private.discount_paid(o.id)),
    'redemptions',(select count(*) from app_private.discount_uses u join app_private.orders o on o.id=u.order_id where o.status='paid' and app_private.discount_paid(o.id)),
    'referrals',(select count(*) from app_private.marketing_referrals where status in ('qualified','rewarded')),
    'recovered',(select count(distinct o.id) from app_private.orders o join app_private.marketing_contacts c on c.user_id=o.buyer_id
      where o.status='paid' and o.environment='test' and exists(select 1 from app_private.marketing_jobs j
        where j.kind='cart' and j.contact_id=c.id and j.sent_at between o.created_at-interval '48 hours' and o.created_at)),
    'attributed',(select count(*) from app_private.orders where environment='test' and status='paid' and campaign_attribution is not null),
    'sales',(select coalesce(sum(total_grosze),0) from app_private.orders where environment='test' and status='paid' and campaign_attribution is not null),
    'refunds',(select coalesce(sum(r.amount_grosze),0) from app_private.payment_refunds r join app_private.orders o on o.id=r.order_id
      where o.campaign_attribution is not null and r.status='completed'),
    'costs',(select coalesce(sum(amount_grosze),0) from app_private.expense_register where category='marketing' and verified_at is not null),
    'channels',(select jsonb_agg(jsonb_build_object('channel',label,'budget',budget,'cost',cost,'orders',orders,
      'customers',customers,'amount',gross,'refunds',refunds,'cac',round(cost/nullif(customers,0)),
      'roas',round(gross/nullif(cost,0),2),'afterCosts',gross-refunds-cost))
      from app_private.marketing_settings settings cross join lateral
        (values('google',settings.google_budget),('meta',settings.meta_budget)) x(label,budget)
      cross join lateral (select coalesce(sum(e.amount_grosze),0)::numeric cost from app_private.expense_register e
        where e.category='marketing' and e.verified_at is not null and e.marketing_channel=x.label and
          date_trunc('month',e.effective_on)=date_trunc('month',current_date)) fee
      cross join lateral (select count(*) orders,coalesce(sum(o.total_grosze),0)::numeric gross,
        count(distinct o.buyer_id) filter(where not exists(select 1 from app_private.orders older where older.buyer_id=o.buyer_id
          and older.environment='test' and older.status='paid' and (older.created_at,older.id)<(o.created_at,o.id))) customers,
        coalesce(sum((select sum(f.amount_grosze) from app_private.payment_refunds f where f.order_id=o.id and f.status='completed')),0) refunds
        from app_private.orders o where o.environment='test' and o.status='paid'
          and lower(o.campaign_attribution->>'utm_source')=x.label and date_trunc('month',o.paid_at)=date_trunc('month',now())) sales),
    'interest',(select coalesce(jsonb_agg(to_jsonb(i)),'[]') from (
      select a.scope,c.category_id,v.title,count(*) interested,count(*) filter(where a.confirmed_at>=now()-interval '30 days') recent
      from app_private.marketing_consents a join public.courses c on c.id=a.scope
      join public.course_versions v on (v.course_id,v.version)=(c.id,c.current_version)
      where a.purpose='interest' and a.confirmed_at is not null and a.withdrawn_at is null
      group by a.scope,c.category_id,v.title order by count(*) desc,a.scope limit 25)i),
    'interestCategories',(select coalesce(jsonb_agg(to_jsonb(i)),'[]') from (
      select g.id,g.name,count(*) interested
      from app_private.marketing_consents a join public.courses c on c.id=a.scope
      join public.categories g on g.id=c.category_id
      where a.purpose='interest' and a.confirmed_at is not null and a.withdrawn_at is null
      group by g.id,g.name order by count(*) desc,g.name)i),
    'interestTimeline',(select coalesce(jsonb_agg(to_jsonb(i)),'[]') from (
      select to_char(date_trunc('month',a.confirmed_at at time zone 'Europe/Warsaw'),'YYYY-MM') as "month",
        count(*) confirmed,count(*) filter(where a.withdrawn_at is null) active
      from app_private.marketing_consents a
      where a.purpose='interest' and a.confirmed_at>=
        (date_trunc('month',now() at time zone 'Europe/Warsaw')-interval '5 months') at time zone 'Europe/Warsaw'
      group by 1 order by 1)i),
    'campaignCosts',(select coalesce(jsonb_agg(to_jsonb(i)),'[]') from (
      select c.id,c.label,count(*) entries,sum(e.amount_grosze) amount
      from app_private.expense_register e join app_private.marketing_campaigns c on c.id=e.marketing_campaign_id
      where e.category='marketing' and e.verified_at is not null and
        date_trunc('month',e.effective_on)=date_trunc('month',current_date)
      group by c.id,c.label order by sum(e.amount_grosze) desc,c.id limit 15)i))
$$;

create function public.marketing_admin_read(section text, page_no integer default 1, target uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare page_offset integer:=(greatest(1,least(coalesce(page_no,1),10000))-1)*15;
begin
  if section='export' then raise exception 'admin_forbidden' using errcode='42501'; end if;
  perform app_private.admin_need(case
    when section in ('campaigns','editor','landing','banner','automations') then 'website' else 'pricing' end);
  if not app_private.commerce_enabled() then return null; end if;
  if section in ('report','interest','budget') then return app_private.marketing_report(); end if;
  if section='settings' then return (select to_jsonb(s) from app_private.marketing_settings s); end if;
  if section='automations' then return (select jsonb_agg(to_jsonb(r) order by r.kind) from app_private.marketing_rules r); end if;
  if section='audience' then return (select jsonb_build_object('total',(select count(*) from app_private.marketing_contacts),
    'rows',coalesce(jsonb_agg(to_jsonb(c)),'[]')) from (
      select id,left(email,1)||'…@'||split_part(email,'@',2) address,status,created_at from app_private.marketing_contacts
      order by created_at desc,id limit 15 offset page_offset)c); end if;
  if section='editor' then return (select to_jsonb(c)-'created_by'-'approved_by'||
    jsonb_build_object('eligible',(select count(*) from app_private.marketing_recipients(c))) from app_private.marketing_campaigns c where c.id=target); end if;
  if section='campaigns' then return (select jsonb_build_object('total',(select count(*) from app_private.marketing_campaigns),
    'rows',coalesce(jsonb_agg(to_jsonb(c)-'created_by'-'approved_by'-'blocks'||
      jsonb_build_object('eligible',(select count(*) from app_private.marketing_recipients(c)))),'[]'))
    from (select * from app_private.marketing_campaigns order by created_at desc,id limit 15 offset page_offset)c); end if;
  if section in ('landing','banner') then return (select jsonb_build_object('total',(select count(*) from app_private.marketing_creatives where kind=section),
    'rows',coalesce(jsonb_agg(to_jsonb(c)-'actor'),'[]')) from (
      select * from app_private.marketing_creatives where kind=section order by priority desc,slug,revision desc limit 15 offset page_offset)c); end if;
  if section='discounts' then return (select jsonb_build_object('total',(select count(*) from app_private.discount_rules),
    'rows',coalesce(jsonb_agg(to_jsonb(d)-'buyer_id'-'approved_by'-'created_by'),'[]')) from (
      select * from app_private.discount_rules order by created_at desc,id limit 15 offset page_offset)d); end if;
  if section='prices' then return (select jsonb_build_object('total',(select count(*) from app_private.offered_prices),
    'rows',coalesce(jsonb_agg(to_jsonb(p)||jsonb_build_object('reference',app_private.price_reference(p.product_id,now(),p.environment))),'[]'))
    from (select * from app_private.offered_prices order by observed_at desc,id desc limit 15 offset page_offset)p); end if;
  if section='referrals' then return (select jsonb_build_object('total',(select count(*) from app_private.marketing_referrals),
    'rows',coalesce(jsonb_agg(to_jsonb(r)-'buyer_id'-'link_id'),'[]')) from (
      select * from app_private.marketing_referrals order by created_at desc,id limit 15 offset page_offset)r); end if;
  if section='carts' then return (select jsonb_build_object('total',(select count(*) from app_private.marketing_jobs where kind='cart'),
    'rows',coalesce(jsonb_agg(to_jsonb(j)-'contact_id'-'consent_id'-'lease'-'key'),'[]')) from (
      select * from app_private.marketing_jobs where kind='cart' order by due_at desc,id limit 15 offset page_offset)j); end if;
  return null;
end
$$;

create function public.marketing_admin_write(operation text,data jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid(); target uuid:=(data->>'id')::uuid; result uuid; rule app_private.discount_rules;
  c app_private.marketing_campaigns; asset app_private.marketing_creatives;
  promotion_code text; address text; contact uuid; offer text; reason text:=btrim(coalesce(data->>'reason',''));
  export_page integer;
begin
  if not app_private.commerce_enabled() or octet_length(data::text)>26000 then raise exception 'marketing_disabled' using errcode='42501'; end if;
  perform app_private.admin_need(case
    when operation in ('settings','block','cost','export') then 'owner' when operation in ('draft','creative','preview') then 'website'
    when operation in ('approve','schedule','pause','cancel','publish_creative') then 'publish' else 'pricing' end,
    operation not in ('draft','creative'));
  if operation not in ('draft','creative') and length(reason) not between 8 and 600 then raise exception 'marketing_reason'; end if;
  if operation='export' then
    export_page:=greatest(1,least(coalesce((data->>'page')::integer,1),10000));
    perform app_private.admin_audit_event('marketing_export','marketing',jsonb_build_object('page',export_page,'reason',reason));
    return (select coalesce(jsonb_agg(to_jsonb(recipients)),'[]') from (
      select email,status,created_at from app_private.marketing_contacts order by id limit 15 offset (export_page-1)*15) recipients);
  elsif operation='settings' then
    update app_private.marketing_settings set paused=(data->>'paused')::boolean,weekly_limit=(data->>'limit')::integer,
      google_budget=(data->>'google')::integer,meta_budget=(data->>'meta')::integer;
  elsif operation='automation' then
    update app_private.marketing_rules set enabled=(data->>'enabled')::boolean,updated_at=now() where kind=data->>'kind';
    if not found then raise exception 'marketing_input'; end if;
  elsif operation='block' then
    perform app_private.marketing_withdraw(target);
    update app_private.marketing_contacts set status=case when data->>'status'='undeliverable' then 'undeliverable' else 'blocked' end where id=target;
    if not found then raise exception 'marketing_input'; end if;
  elsif operation='cost' then
    update app_private.expense_register set marketing_channel=data->>'channel',marketing_campaign_id=(data->>'campaign')::uuid
      where id=target and category='marketing' and verified_at is not null;
    if not found then raise exception 'marketing_input'; end if;
  elsif operation='draft' then
    if not app_private.marketing_blocks_valid(data->'blocks') then raise exception 'marketing_blocks'; end if;
    insert into app_private.marketing_campaigns(label,subject,preheader,purpose,segment,scope,blocks,max_recipients,created_by,revision)
      values(btrim(data->>'label'),btrim(data->>'subject'),coalesce(data->>'preheader',''),data->>'purpose',data->>'segment',
        coalesce(data->>'scope',''),data->'blocks',(data->>'limit')::integer,actor,coalesce((select revision+1 from app_private.marketing_campaigns where id=target),1))
      returning id into result;
  elsif operation in ('preview','approve','schedule','pause','cancel') then
    select * into c from app_private.marketing_campaigns q where q.id=target for update;
    if not found then raise exception 'marketing_input'; end if;
    if operation='preview' and c.state in ('draft','previewed') then
      select lower(u.email) into address from auth.users u where u.id=actor;
      insert into app_private.marketing_contacts(email) values(address) on conflict do nothing;
      select id into contact from app_private.marketing_contacts where email=address and status not in ('blocked','undeliverable');
      if contact is null then raise exception 'marketing_test_account'; end if;
      insert into app_private.marketing_jobs(contact_id,campaign_id,key,kind)
        values(contact,c.id,'preview:'||c.id||':'||actor,'preview') on conflict do nothing;
      update app_private.marketing_campaigns set state='previewed' where id=c.id;
    elsif operation='approve' and c.state='previewed' and c.created_by is distinct from actor and exists(
      select 1 from app_private.marketing_jobs j where j.campaign_id=c.id and j.kind='preview' and j.sent_at is not null) then
      update app_private.marketing_campaigns set state='approved',approved_by=actor where id=c.id;
    elsif operation='schedule' and c.state in ('approved','paused') and c.approved_by is not null then
      update app_private.marketing_campaigns set state='scheduled',planned_at=greatest(now(),(data->>'at')::timestamptz) where id=c.id;
    elsif operation='pause' and c.state in ('scheduled','queued') then
      update app_private.marketing_campaigns set state='paused' where id=c.id;
    elsif operation='cancel' and c.state not in ('completed','cancelled') then
      update app_private.marketing_campaigns set state='cancelled' where id=c.id;
      update app_private.marketing_jobs set cancelled_at=now(),lease=null,leased_until=null
        where campaign_id=c.id and sent_at is null and cancelled_at is null;
    else raise exception 'marketing_transition'; end if;
    result:=c.id;
  elsif operation='creative' then
    if not app_private.marketing_blocks_valid(data->'blocks') then raise exception 'marketing_blocks'; end if;
    perform pg_advisory_xact_lock(hashtextextended('marketing-creative:'||(data->>'kind')||':'||(data->>'slug'),0));
    insert into app_private.marketing_creatives(kind,slug,scope,title,blocks,revision,starts_at,ends_at,priority,actor)
      values(data->>'kind',data->>'slug',data->>'scope',data->>'title',data->'blocks',
        (select coalesce(max(x.revision),0)+1 from app_private.marketing_creatives x where (x.kind,x.slug)=(data->>'kind',data->>'slug')),
        (data->>'start')::timestamptz,(data->>'end')::timestamptz,coalesce((data->>'priority')::integer,0),actor) returning id into result;
  elsif operation='publish_creative' then
    select * into asset from app_private.marketing_creatives where id=target for update;
    if not found or asset.state<>'draft' or asset.actor=actor then raise exception 'marketing_transition'; end if;
    perform pg_advisory_xact_lock(hashtextextended('marketing-creative:'||asset.kind||':'||asset.slug,0));
    update app_private.marketing_creatives set state='archived' where (kind,slug)=(asset.kind,asset.slug) and state='active';
    update app_private.marketing_creatives set state='active' where id=target;
    result:=target;
  elsif operation='discount_draft' then
    promotion_code:=upper(btrim(data->>'code'));
    perform pg_advisory_xact_lock(hashtextextended('marketing-discount:'||promotion_code,0));
    insert into app_private.discount_rules(code,revision,mode,value,minimum,maximum,starts_at,ends_at,capacity,customer_limit,
      first_order,buyer_id,products,excluded,kinds,category,visibility,campaign_id,created_by)
      values(promotion_code,(select coalesce(max(d.revision),0)+1 from app_private.discount_rules d where d.code=promotion_code),
        data->>'mode',(data->>'value')::integer,coalesce((data->>'minimum')::integer,0),(data->>'maximum')::integer,
        (data->>'start')::timestamptz,(data->>'end')::timestamptz,(data->>'capacity')::integer,(data->>'customerLimit')::integer,
        coalesce((data->>'firstOrder')::boolean,false),(data->>'buyer')::uuid,
        array(select jsonb_array_elements_text(coalesce(data->'products','[]'))),
        array(select jsonb_array_elements_text(coalesce(data->'excluded','[]'))),
        array(select jsonb_array_elements_text(coalesce(data->'kinds','[]'))),data->>'category',
        coalesce(data->>'visibility','shared'),(data->>'campaign')::uuid,actor) returning id into result;
  elsif operation in ('discount_active','discount_archive') then
    select * into rule from app_private.discount_rules d where d.id=target;
    if not found then raise exception 'marketing_input'; end if;
    perform pg_advisory_xact_lock(hashtextextended('marketing-discount:'||rule.code,0));
    select * into rule from app_private.discount_rules d where d.id=target for update;
    if operation='discount_archive' then
      update app_private.discount_rules set state='archived' where id=target;
    else
      if rule.state<>'draft' or rule.created_by=actor or rule.ends_at<=now() or
        (rule.visibility='individual' and not exists(select 1 from auth.users u where u.id=rule.buyer_id and lower(u.email)~'@(example|kursavio)\.test$'))
        or exists(select 1 from unnest(rule.products) p(id) where not exists(
          select 1 from app_private.commerce_test_products t where t.product_id=p.id))
        then raise exception 'marketing_transition'; end if;
      if rule.visibility='public' and (cardinality(rule.products)<>1 or app_private.commerce_product(rule.products[1],null) is null or
        app_private.price_reference(rule.products[1],greatest(now(),rule.starts_at),'test')->>'minimum' is null)
        then raise exception 'marketing_price_history'; end if;
      update app_private.discount_rules set state='archived' where discount_rules.code=rule.code and state='active';
      update app_private.discount_rules set state='active',approved_by=actor where id=target;
      if rule.visibility='public' then
        insert into app_private.offered_prices(product_id,amount,observed_at,offered_until,kind,environment,evidence,campaign_id)
        select p.product_id,greatest(1,p.amount_grosze-least(p.amount_grosze-1,coalesce(rule.maximum,2147483647),
          case when rule.mode='percent' then (p.amount_grosze::bigint*rule.value+50)/100 else rule.value end)),
          greatest(now(),rule.starts_at),rule.ends_at,'public_code','test',reason,rule.campaign_id
        from public.prices p where p.product_id=rule.products[1] and p.ends_at is null and p.starts_at<=now();
      end if;
    end if;
    result:=target;
  elsif operation='price_evidence' then
    offer:=data->>'product';
    if not exists(select 1 from app_private.commerce_test_products t where t.product_id=offer) then raise exception 'marketing_input'; end if;
    insert into app_private.offered_prices(product_id,amount,observed_at,offered_until,kind,environment,evidence)
      values(offer,(data->>'amount')::integer,coalesce((data->>'at')::timestamptz,now()),(data->>'until')::timestamptz,'regular','test',reason);
  else raise exception 'marketing_input'; end if;
  perform app_private.admin_audit_event('marketing_'||operation,coalesce(result::text,target::text,'marketing'),
    jsonb_build_object('reason',reason));
  return jsonb_build_object('ok',true,'id',result);
end
$$;

revoke all on function app_private.marketing_deletion_requested(),public.marketing_public(text,text),
  app_private.marketing_report(),public.marketing_admin_read(text,integer,uuid),public.marketing_admin_write(text,jsonb)
  from public,anon,authenticated;
grant execute on function public.marketing_public(text,text) to anon,authenticated;
grant execute on function public.marketing_admin_read(text,integer,uuid),public.marketing_admin_write(text,jsonb) to authenticated;
