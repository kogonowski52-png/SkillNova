create or replace function app_private.commerce_product(target text, buyer uuid) returns jsonb
language sql stable set search_path='' as $$
  select jsonb_build_object('id',p.id,'title',coalesce(v.title,off.title),
    'slug',coalesce(c.slug,o.slug,'premium-'||p.premium_days),'category',coalesce(cat.name,'Biblioteka Premium'),
    'cover',coalesce(v.catalog_fields#>>'{cover,asset}', members.cover),
    'kind',case when p.course_id is not null then 'course' when p.offer_kind='pakiety' then 'bundle'
      when p.offer_kind='sciezki' then 'path' else 'premium'||p.premium_days end,
    'priceId',price.id::text,'amount',price.amount_grosze,'accessDays',coalesce(p.premium_days,t.access_days),
    'updatePolicy','current_release','courses',members.items,'owned',members.permanent and p.course_id is not null,
    'allOwned',members.permanent,
    'plannedStart',case when p.premium_days is not null then (
      select max(period.ends_at) from app_private.premium_periods period
      where period.user_id=buyer and period.revoked_at is null and period.ends_at>statement_timestamp()) end,
    'snapshot',case when off.id is not null then jsonb_build_object(
      'editionId',off.id,'edition',off.edition,'title',off.title,'description',off.description,'audience',off.audience,
      'goals',off.goals,'requirements',off.requirements,'accessTerms',off.access_terms,'completionTerms',off.completion_terms,
      'updatePolicy',off.update_policy,'certificate',off.certificate_program,'project',off.project_required,
      'approvedAt',off.approved_at,'priceId',price.id::text) end)
  from app_private.commerce_test_products t
  join public.products p on p.id=t.product_id and p.enabled
  left join public.courses c on c.id=p.course_id
  left join public.course_versions v on (v.course_id,v.version)=(c.id,c.current_version)
  left join public.offers o on (o.kind,o.slug)=(p.offer_kind,p.offer_slug)
  left join public.categories cat on cat.id=coalesce(c.category_id,o.category_id)
  left join app_private.offer_versions off on off.product_id=p.id and off.status='approved'
  join lateral (
    select min(x.id) as id,min(x.amount_grosze) as amount_grosze
    from public.prices x where x.product_id=p.id and x.currency='PLN'
      and x.starts_at<=statement_timestamp() and (x.ends_at is null or x.ends_at>statement_timestamp())
    having count(*)=1 and min(x.amount_grosze)>0
  ) price on true
  join lateral (
    select jsonb_agg(jsonb_build_object('id',member.id,'slug',member.slug,'version',edition.version,
        'title',edition.title,'materials',files.items,'access',coalesce(access.entries,'[]'::jsonb),
        'position',coalesce(m.position,1),'requiredAssessment',m.assessment_id,
        'requiredQuizzes',array(select a.id from app_private.assessments a
          where off.certificate_program and (a.course_id,a.course_version)=(member.id,edition.version)
            and a.current and a.required_quiz order by a.id)) order by m.position,member.id) as items,
      min(edition.catalog_fields#>>'{cover,asset}') as cover,
      bool_and(coalesce(access.permanent,false)) as permanent
    from (
      select p.course_id as course_id,1 as position,null::uuid as assessment_id where p.course_id is not null
      union all
      select x.course_id,x.position,x.assessment_id from app_private.offer_version_courses x where x.edition_id=off.id
    ) m
    join public.courses member on member.id=m.course_id
    join public.course_versions edition on (edition.course_id,edition.version)=(member.id,member.current_version)
    cross join lateral (
      select coalesce(jsonb_agg(jsonb_build_object('name',f.display_name,'kind',f.kind) order by f.id),'[]'::jsonb) as items
      from public.materials f join public.lessons l on (l.course_id,l.version,l.module_position,l.position)=(f.course_id,f.version,f.module_position,f.lesson_position)
      join storage.objects stored on stored.bucket_id='kursavio-private-materials' and stored.name=f.object_key
      where (f.course_id,f.version)=(member.id,edition.version) and f.published and l.lms_published
    ) files
    cross join lateral (
      select bool_or(g.expires_at is null) as permanent,
        jsonb_agg(distinct jsonb_build_object('source',coalesce(i.kind,g.source::text),'expiresAt',g.expires_at)) as entries
      from public.course_entitlements g
      left join lateral (
        select case ic_product.product_kind when 'course' then 'purchase' else ic_product.product_kind end as kind
        from app_private.order_item_courses ic join app_private.order_items ic_product on ic_product.id=ic.item_id
        where ic.order_id=case when g.source='purchase' and g.source_reference ~ '^commerce:test:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
          then substring(g.source_reference from 15)::uuid end and ic.course_id=member.id limit 1
      ) i on true
      where (g.user_id,g.course_id)=(buyer,member.id) and app_private.entitlement_active(g)
    ) access
    having count(*)>0 and bool_and(app_private.commerce_fixture(member.id,member.slug)
      and app_private.offer_course_ready(member.id) and
      (m.assessment_id is null or exists(select 1 from app_private.assessments a
        where a.id=m.assessment_id and (a.course_id,a.course_version)=(member.id,edition.version) and a.current and a.kind='final')))
  ) members on true
  where t.product_id=target and app_private.commerce_enabled()
    and (p.premium_days is not null or cat.visible)
    and (p.course_id is not null or (off.price_id=price.id and
      (p.premium_days is not null or (o.visible and o.slug like 'test-sprzedazy-%'))))
    and (p.premium_days is null or t.access_days=p.premium_days)
$$;

create or replace function public.commerce_catalog(entries jsonb default '[]', course_slug text default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare buyer uuid:=app_private.assessment_user();
begin
  if not app_private.commerce_enabled() then return null; end if;
  if course_slug is not null then
    return (select app_private.commerce_product(p.id,buyer) from app_private.commerce_test_products t
      join public.products p on p.id=t.product_id left join public.courses c on c.id=p.course_id
      where c.slug=course_slug or p.offer_slug=course_slug or 'premium-'||p.premium_days=course_slug
      order by p.id limit 1);
  end if;
  if jsonb_typeof(entries) is distinct from 'array' or jsonb_array_length(entries)>12 or octet_length(entries::text)>4096 then return null; end if;
  return app_private.commerce_products(entries,buyer);
end
$$;

create or replace function app_private.commerce_pending_for(buyer uuid, courses jsonb) returns boolean
language sql stable set search_path='' as $$
  select exists(select 1 from app_private.orders o join app_private.order_item_courses i on i.order_id=o.id
    where o.buyer_id=buyer and o.environment='test' and ((o.status in ('pending','failed') and o.expires_at>statement_timestamp())
      or (o.status='paid' and o.fulfillment='pending'))
    and exists(select 1 from app_private.order_items line where line.id=i.item_id
      and line.product_kind not in ('premium30','premium365'))
    and i.course_id in (select c->>'id' from jsonb_array_elements(courses) c))
$$;

create or replace function app_private.commerce_cart_view(buyer uuid) returns jsonb
language sql stable set search_path='' as $$
  with items as (
    select app_private.commerce_products(coalesce(jsonb_agg(jsonb_build_object('id',i.product_id,'seenPrice',i.seen_price)
      order by i.added_at,i.product_id),'[]'::jsonb),buyer) as items
    from app_private.cart_items i where i.user_id=buyer
  ), documents as (
    select coalesce(jsonb_agg(jsonb_build_object('kind',kind,'version',version,'title',title,'body',body) order by array_position(array['terms','delivery','commencement','withdrawal','marketing'],kind)),'[]'::jsonb) as docs,
      count(*) filter(where kind<>'marketing')=4 as ready
    from app_private.commerce_documents where environment='test' and active
  ), course_rows as (
    select c as item,i->>'kind' as kind from items cross join lateral jsonb_array_elements(items.items) i
    cross join lateral jsonb_array_elements(i->'courses') c
  ), checks as (
    select ((select count(*)>count(distinct item->>'id') from course_rows)
      or (select count(*)>1 from jsonb_array_elements(items.items) i where i->>'kind' in ('premium30','premium365'))) as overlap,
      app_private.commerce_pending_for(buyer,(select coalesce(jsonb_agg(item),'[]'::jsonb) from course_rows where kind not in ('premium30','premium365'))) as pending,
      coalesce((select sum((i->>'amount')::bigint) from jsonb_array_elements(items.items) i
        where i->>'owned'='false'),0) as subtotal,
      (select coalesce(bool_and(i->>'available'='true' and i->>'owned'='false'),false) from jsonb_array_elements(items.items) i) as available
    from items
  )
  select jsonb_build_object('items',items.items,'documents',docs,'subtotal',subtotal,'overlap',overlap,'pending',pending,
    'ready',ready and available and not overlap and not pending, 'quote',
    app_private.commerce_digest(jsonb_build_array(buyer,coalesce((select revision from app_private.carts where user_id=buyer),0),items.items,docs)::text))
  from items,documents,checks
$$;

create or replace function public.commerce_cart(operation text, payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  buyer uuid:=app_private.assessment_user();
  ref text:=payload->>'productId';
  cart jsonb;
  product jsonb;
  included jsonb;
  entry jsonb;
  placed app_private.orders;
  item_id uuid;
  request_hash text;
  request_key uuid;
  quote text:=payload->>'quote';
  changed boolean:=false;
begin
  if buyer is null or not app_private.commerce_enabled() then raise exception 'commerce_forbidden' using errcode='42501'; end if;
  if operation='read' then return app_private.commerce_cart_view(buyer); end if;
  if octet_length(payload::text)>8192 or operation not in ('add','remove','merge','checkout') then return jsonb_build_object('error','input'); end if;
  if not app_private.commerce_rate_limit(buyer,'cart',45) then return jsonb_build_object('error','rate'); end if;
  perform pg_advisory_xact_lock(hashtextextended('commerce-cart:'||buyer::text,0));
  insert into app_private.carts(user_id) values(buyer) on conflict do nothing;

  if operation='checkout' then
    if not exists(select 1 from auth.users u where u.id=buyer and u.email ~* '^[a-z0-9._+%-]+@(example|kursavio)\.test$') then
      return jsonb_build_object('error','test_account');
    end if;
    if coalesce(payload->>'key','') !~ '^[0-9a-fA-F-]{36}$' or coalesce(quote,'') !~ '^[0-9a-f]{64}$'
      or payload->'terms' is distinct from 'true'::jsonb or payload->'delivery' is distinct from 'true'::jsonb
      or payload->'commencement' is distinct from 'true'::jsonb or payload->'withdrawal' is distinct from 'true'::jsonb
      or jsonb_typeof(payload->'marketing') is distinct from 'boolean' then return jsonb_build_object('error','acceptances'); end if;
    request_key:=(payload->>'key')::uuid;
    request_hash:=app_private.commerce_digest(jsonb_build_array(quote,payload->'marketing')::text);
    select * into placed from app_private.orders o where (o.buyer_id,o.idempotency_key)=(buyer,request_key);
    if found then
      if placed.request_hash<>request_hash then return jsonb_build_object('error','idempotency'); end if;
      return jsonb_build_object('id',placed.id,'duplicate',true);
    end if;
    -- Snapshot one authoritative read after taking the per-cart lock. Historical
    -- foreign keys keep purchased versions and prices available after this read.
    cart:=app_private.commerce_cart_view(buyer);
    if cart->>'quote'<>quote then return jsonb_build_object('error','changed'); end if;
    if cart->'ready' is distinct from 'true'::jsonb then return jsonb_build_object('error','unavailable'); end if;

    insert into app_private.orders(number,buyer_id,buyer_email,idempotency_key,request_hash,quote_hash,environment,subtotal_grosze)
    select 'TEST-KV-'||to_char(statement_timestamp() at time zone 'Europe/Warsaw','YYYY')||'-'||n::text,
      buyer,u.email,request_key,request_hash,quote,'test',(cart->>'subtotal')::bigint
      from auth.users u cross join nextval('app_private.commerce_order_number') n where u.id=buyer
    returning * into placed;
    for product in select value from jsonb_array_elements(cart->'items') loop
      insert into app_private.order_items(order_id,product_id,price_id,title,category,amount_grosze,access_days,update_policy,product_kind,offer_snapshot)
      values(placed.id,product->>'id',(product->>'priceId')::bigint,product->>'title',product->>'category',
        (product->>'amount')::integer,(product->>'accessDays')::integer,product->>'updatePolicy',product->>'kind',nullif(product->'snapshot','null'::jsonb)) returning id into item_id;
      for included in select value from jsonb_array_elements(product->'courses') loop
        insert into app_private.order_item_courses(order_id,item_id,course_id,course_version,slug,title,materials,position,required_assessment,required_quizzes)
        values(placed.id,item_id,included->>'id',included->>'version',included->>'slug',included->>'title',included->'materials',(included->>'position')::integer,(included->>'requiredAssessment')::uuid,
          array(select value::uuid from jsonb_array_elements_text(included->'requiredQuizzes')));
      end loop;
    end loop;
    insert into app_private.order_legal_acceptances(order_id,kind,version,title,body,accepted)
    select placed.id,d->>'kind',d->>'version',d->>'title',d->>'body',(d->>'kind'<>'marketing' or (payload->>'marketing')::boolean)
    from jsonb_array_elements(cart->'documents') d;
    insert into app_private.notification_outbox(order_id,kind) values(placed.id,'received');
    delete from app_private.cart_items where user_id=buyer;
    update app_private.carts set revision=revision+1,updated_at=now() where user_id=buyer;
    return jsonb_build_object('id',placed.id);
  end if;

  if operation='remove' then
    delete from app_private.cart_items where (user_id,product_id)=(buyer,ref);
    changed:=found;
  else
    if operation='merge' and (jsonb_typeof(payload->'entries') is distinct from 'array' or jsonb_array_length(payload->'entries')>12) then
      return jsonb_build_object('error','input');
    end if;
    for entry in select value from jsonb_array_elements(case when operation='add' then jsonb_build_array(jsonb_build_object('id',ref)) else payload->'entries' end) loop
      ref:=entry->>'id';
      if coalesce(ref,'') !~ '^test-commerce-[a-z0-9-]{1,60}$' then continue; end if;
      product:=app_private.commerce_product(ref,buyer);
      if product is null and operation='add' then return jsonb_build_object('error','unavailable'); end if;
      if product->'owned'='true'::jsonb and operation='add' then return jsonb_build_object('error','owned'); end if;
      if (select count(*) from app_private.cart_items where user_id=buyer)>=12 then
        if operation='add' then return jsonb_build_object('error','full'); end if;
        exit;
      end if;
      -- Preserve a guest line when the offer became unavailable. Its last price is display-only.
      insert into app_private.cart_items(user_id,product_id,seen_price)
      select buyer,t.product_id,coalesce(case when entry->>'seenPrice' ~ '^[1-9][0-9]{0,8}$' then (entry->>'seenPrice')::integer end,
        (product->>'amount')::integer,1)
      from app_private.commerce_test_products t where t.product_id=ref
      on conflict do nothing;
      changed:=changed or found;
    end loop;
  end if;
  if changed then update app_private.carts set revision=revision+1,updated_at=now() where user_id=buyer; end if;
  return app_private.commerce_cart_view(buyer);
exception when invalid_text_representation then return jsonb_build_object('error','input');
end
$$;
