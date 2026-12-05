create function app_private.marketing_blocks_valid(content jsonb) returns boolean
language sql immutable set search_path='' as $$
  select case when jsonb_typeof(content)='array' and jsonb_array_length(content) between 1 and 24 then
    not exists(select 1 from jsonb_array_elements(content) item where jsonb_typeof(item)<>'object'
      or coalesce(item->>'type','') not in ('logo','heading','text','image','button','course','bundle','premium','divider','benefits','footer','legal','unsubscribe')
      or coalesce(length(item->>'text'),0)>1600 or coalesce(length(item->>'alt'),0)>180
      or (item->>'type' in ('heading','text','button','benefits','legal') and length(coalesce(btrim(item->>'text'),''))<2)
      or (item->>'type'='button' and coalesce(item->>'href','') !~ '^/[a-zA-Z0-9][a-zA-Z0-9/_-]{0,150}$')
      or (item->>'type'='image' and (not coalesce(app_private.safe_public_image(item->>'src'),false) or item->>'src' is null))
      or (item->>'type' in ('course','bundle','premium') and coalesce(item->>'href','') !~ '^(/premium|/(kursy|pakiety|sciezki)/[a-z0-9-]{2,100})$')
      or (item->>'href')~'(^|/)\.\.?(/|$)')
  else false end
$$;

create function app_private.marketing_recipients(c app_private.marketing_campaigns)
returns table(contact_id uuid,consent_id uuid)
language sql stable set search_path='' as $$
  select m.id,a.id from app_private.marketing_consents a join app_private.marketing_contacts m on m.id=a.contact_id
  left join public.courses release on release.id=a.scope
  where a.purpose=c.purpose and a.scope=c.scope and a.confirmed_at is not null and a.withdrawn_at is null and m.status='active'
    and (c.segment in ('all','interest') or
      (c.segment in ('excel','ai','grafika') and exists(
        select 1 from app_private.marketing_consents interest join public.courses course on course.id=interest.scope
        where interest.contact_id=m.id and interest.purpose='interest' and interest.confirmed_at is not null
          and interest.withdrawn_at is null and course.category_id=c.segment))
      or (c.segment in ('course','bundle','premium') and exists(
        select 1 from app_private.orders o join app_private.order_items i on i.order_id=o.id
        where o.buyer_id=m.user_id and o.environment='test' and o.status='paid'
          and (i.product_kind=c.segment or (c.segment='premium' and i.product_kind in ('premium30','premium365')))
          and not app_private.finance_item_revoked(o.id,i.id)))
      or (c.segment='expired' and exists(
        select 1 from app_private.premium_periods p where p.user_id=m.user_id and p.revoked_at is null and p.ends_at<=now())
        and not exists(select 1 from app_private.premium_periods p where p.user_id=m.user_id and p.revoked_at is null
          and p.starts_at<=now() and p.ends_at>now())))
    and (c.purpose<>'interest' or (release.status='published' and app_private.offer_course_ready(release.id)))
$$;

create function app_private.marketing_allowed(j app_private.marketing_jobs) returns boolean
language sql stable set search_path='' as $$
  select exists(
    select 1 from app_private.marketing_contacts m
    left join app_private.marketing_consents a on a.id=j.consent_id and a.contact_id=m.id
    left join app_private.marketing_campaigns c on c.id=j.campaign_id
    where m.id=j.contact_id and m.status not in ('blocked','undeliverable')
    and (j.kind='preview' or (j.kind='confirm' and a.confirmed_at is null and a.expires_at>statement_timestamp()
        and a.confirmation_hash is not null and a.withdrawn_at is null)
      or (m.status='active' and a.confirmed_at is not null and a.withdrawn_at is null
        and not (select paused from app_private.marketing_settings)
        and (j.campaign_id is null or (c.state='queued' and exists(
          select 1 from app_private.marketing_recipients(c) r where r.consent_id=a.id)))
        and (j.kind in ('welcome','campaign') or exists(
          select 1 from app_private.marketing_rules r where r.kind=j.kind and r.enabled))
        and (j.kind<>'cart' or exists(select 1 from app_private.carts cart where cart.user_id=m.user_id
          and cart.revision::text=j.context->>'revision' and app_private.commerce_cart_base(cart.user_id)->'ready'='true'))
        and (j.kind<>'course_release' or app_private.offer_course_ready(a.scope))
        and (j.kind<>'return_learning' or not exists(select 1 from public.learning_progress lp
          where lp.user_id=m.user_id and lp.updated_at>=statement_timestamp()-interval '30 days'))
        and (j.kind<>'premium_next' or (exists(select 1 from app_private.premium_periods p where p.user_id=m.user_id
          and p.revoked_at is null and p.starts_at<=statement_timestamp()
          and p.ends_at between statement_timestamp() and statement_timestamp()+interval '168 hours')
          and not exists(select 1 from app_private.premium_periods p where p.user_id=m.user_id and p.revoked_at is null
            and p.starts_at>statement_timestamp())))
        and (m.user_id is null or not exists(select 1 from app_private.account_suspensions s where s.user_id=m.user_id))
        and (select count(*) from app_private.marketing_jobs recent where recent.contact_id=m.id
          and recent.kind not in ('confirm','preview') and recent.sent_at>statement_timestamp()-interval '168 hours')
          < (select weekly_limit from app_private.marketing_settings)))
  )
$$;

create function app_private.marketing_tick() returns void
language plpgsql set search_path='' as $$
declare campaign app_private.marketing_campaigns;
begin
  perform app_private.referral_tick();
  if (select paused from app_private.marketing_settings) then return; end if;
  for campaign in select * from app_private.marketing_campaigns c where c.state='scheduled' and c.planned_at<=now()
    order by c.planned_at,c.id limit 6 for update skip locked loop
    insert into app_private.marketing_jobs(contact_id,consent_id,campaign_id,key,kind)
      select r.contact_id,r.consent_id,campaign.id,'campaign:'||campaign.id||':'||r.contact_id,'campaign'
      from app_private.marketing_recipients(campaign) r order by r.contact_id limit campaign.max_recipients
      on conflict do nothing;
    update app_private.marketing_campaigns set state='queued' where id=campaign.id;
  end loop;
  update app_private.marketing_campaigns c set state='completed' where c.state='queued'
    and not exists(select 1 from app_private.marketing_jobs j where j.campaign_id=c.id and j.kind='campaign'
      and j.sent_at is null and j.cancelled_at is null and j.exhausted_at is null);
  update app_private.marketing_jobs j set cancelled_at=now(),lease=null,leased_until=null
    where j.kind='cart' and j.sent_at is null and j.cancelled_at is null and not exists(
      select 1 from app_private.marketing_contacts c join app_private.carts x on x.user_id=c.user_id
      where c.id=j.contact_id and x.revision::text=j.context->>'revision'
        and app_private.commerce_cart_base(x.user_id)->'ready'='true');
  if exists(select 1 from app_private.marketing_rules where kind='cart' and enabled) then
    insert into app_private.marketing_jobs(contact_id,consent_id,key,kind,context,due_at)
    select c.id,a.id,'cart:'||c.id||':'||x.revision||':'||hours,'cart',
      jsonb_build_object('revision',x.revision,'hours',hours),x.updated_at+make_interval(hours=>hours)
    from app_private.marketing_consents a join app_private.marketing_contacts c on c.id=a.contact_id and c.status='active'
    join app_private.carts x on x.user_id=c.user_id cross join (values(2),(24)) h(hours)
    where a.purpose='cart' and a.confirmed_at is not null and a.withdrawn_at is null
      and x.updated_at between now()-interval '7 days' and now()-interval '2 hours'
      and app_private.commerce_cart_base(x.user_id)->'ready'='true'
      and not exists(select 1 from app_private.marketing_jobs j where j.key='cart:'||c.id||':'||x.revision||':'||hours)
    order by x.updated_at,c.id,hours limit 100 on conflict do nothing;
  end if;
  insert into app_private.marketing_jobs(contact_id,consent_id,key,kind,context)
    select c.id,a.id,'auto:'||c.id||':'||rule.kind||':'||case when rule.kind='course_release' then e.key
        else to_char(date_trunc('month',e.recorded_at at time zone 'UTC'),'YYYY-MM') end,
      rule.kind,jsonb_build_object('course',e.course_id)
    from app_private.marketing_events e
    join app_private.marketing_rules rule on rule.enabled and (rule.kind=e.kind or
      (e.kind='course_next' and rule.kind in ('bundle_next','path_next')))
    join app_private.marketing_contacts c on c.status='active' and (e.user_id=c.user_id or e.kind='course_release')
    join app_private.marketing_consents a on a.contact_id=c.id and a.confirmed_at is not null and a.withdrawn_at is null
      and ((e.kind='course_release' and (a.purpose,a.scope)=('interest',e.course_id)) or (e.kind<>'course_release' and a.purpose='offers'))
    where e.recorded_at>now()-interval '30 days'
      and (e.kind<>'course_release' or app_private.offer_course_ready(e.course_id))
      and not exists(select 1 from app_private.marketing_jobs j where j.key='auto:'||c.id||':'||rule.kind||':'||
        case when rule.kind='course_release' then e.key else to_char(date_trunc('month',e.recorded_at at time zone 'UTC'),'YYYY-MM') end)
    order by e.recorded_at,c.id,rule.kind limit 100 on conflict do nothing;
  insert into app_private.marketing_jobs(contact_id,consent_id,key,kind)
    select c.id,a.id,'scheduled:'||r.kind||':'||c.id||':'||to_char(now() at time zone 'UTC','YYYY-MM'),r.kind
    from app_private.marketing_rules r cross join app_private.marketing_contacts c
    join app_private.marketing_consents a on a.contact_id=c.id and a.confirmed_at is not null and a.withdrawn_at is null
    where c.status='active' and r.enabled and (
      (r.kind='monthly' and a.purpose='newsletter' and extract(day from now() at time zone 'UTC')=1)
      or (r.kind='return_learning' and a.purpose='offers' and exists(
        select 1 from public.learning_progress lp where lp.user_id=c.user_id and lp.updated_at<now()-interval '30 days')
        and not exists(select 1 from public.learning_progress lp where lp.user_id=c.user_id and lp.updated_at>=now()-interval '30 days'))
      or (r.kind='premium_next' and a.purpose='offers' and exists(
        select 1 from app_private.premium_periods p where p.user_id=c.user_id and p.revoked_at is null
          and p.ends_at between now() and now()+interval '168 hours')
        and not exists(select 1 from app_private.premium_periods p where p.user_id=c.user_id and p.revoked_at is null and p.starts_at>now())))
      and not exists(select 1 from app_private.marketing_jobs j where j.key='scheduled:'||r.kind||':'||c.id||':'||to_char(now() at time zone 'UTC','YYYY-MM'))
    order by c.id,r.kind limit 100 on conflict do nothing;
end
$$;

create function public.marketing_machine(operation text, raw text, issued bigint, signature text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  private_key text; payload jsonb; contact uuid; message jsonb; job app_private.marketing_jobs;
  epoch_now bigint:=floor(extract(epoch from statement_timestamp()));
begin
  select machine_key into private_key from app_private.commerce_test_config where singleton;
  if private_key is null or issued is null or issued not between epoch_now-60 and epoch_now+10 or raw is null
    or octet_length(raw)>16000 or operation is null or length(operation)>16
    or signature is null or signature !~ '^[0-9a-f]{64}$' or
    app_private.commerce_digest(signature)<>app_private.commerce_digest(encode(extensions.hmac(
      convert_to(concat_ws(E'\n','kursavio-marketing-v1',operation,issued,raw),'UTF8'),decode(private_key,'hex'),'sha256'),'hex'))
      then raise exception 'marketing_forbidden' using errcode='42501'; end if;
  payload:=raw::jsonb;
  if operation='subscribe' then
    perform app_private.marketing_subscribe(payload);
    return jsonb_build_object('ok',true);
  elsif operation='confirm' then return jsonb_build_object('ok',app_private.marketing_confirm(payload->>'token'));
  elsif operation in ('withdraw','preferences','preference_add') then
    contact:=app_private.marketing_contact_for_key(payload->>'token');
    if operation='withdraw' then
      perform app_private.marketing_withdraw(contact,(payload->>'id')::uuid);
      return jsonb_build_object('ok',true);
    elsif operation='preference_add' then
      perform app_private.marketing_subscribe(payload||jsonb_build_object('email',(
        select m.email from app_private.marketing_contacts m where m.id=contact),'source','preferences'));
      return jsonb_build_object('ok',true);
    end if;
    return (select jsonb_agg(jsonb_build_object('id',a.id,'purpose',a.purpose,'scope',a.scope,
      'confirmed',a.confirmed_at,'withdrawn',a.withdrawn_at) order by a.requested_at desc)
      from (select * from app_private.marketing_consents where contact_id=contact order by requested_at desc limit 50)a);
  elsif operation='tick' then
    perform app_private.marketing_tick();
    return '{}'::jsonb;
  elsif operation='claim' then
    with candidate as (
      select j.id from app_private.marketing_jobs j join app_private.marketing_contacts c on c.id=j.contact_id
      where j.due_at<=statement_timestamp() and j.sent_at is null and j.cancelled_at is null and j.exhausted_at is null
        and (j.leased_until is null or j.leased_until<=statement_timestamp()) and app_private.marketing_allowed(j)
        and not exists(select 1 from app_private.marketing_jobs leased where leased.contact_id=j.contact_id
          and leased.leased_until>statement_timestamp())
      order by j.due_at,j.id limit 1 for update of j,c skip locked
    ), reserved as (
      update app_private.marketing_jobs j set lease=gen_random_uuid(),leased_until=now()+interval '45 seconds',attempts=j.attempts+1
        from candidate picked where j.id=picked.id returning j.*
    )
    select jsonb_build_object('id',j.id,'lease',j.lease,'email',c.email,'kind',j.kind,'context',j.context,
      'preference',app_private.marketing_key('preferences',c.id),'confirmation',case when j.kind='confirm' then
        app_private.marketing_key('confirm',j.consent_id) end,'purpose',a.purpose,
      'subject',m.subject,'preheader',m.preheader,'blocks',m.blocks)
    into message from reserved j join app_private.marketing_contacts c on c.id=j.contact_id
    left join app_private.marketing_consents a on a.id=j.consent_id
    left join app_private.marketing_campaigns m on m.id=j.campaign_id;
    return message;
  elsif operation in ('send_check','ack') then
    select * into job from app_private.marketing_jobs j where (j.id,j.lease)=((payload->>'id')::uuid,(payload->>'lease')::uuid)
      and j.sent_at is null and j.cancelled_at is null for update;
    if not found then return jsonb_build_object('ok',false); end if;
    if operation='send_check' then
      return jsonb_build_object('ok',job.leased_until>statement_timestamp() and app_private.marketing_allowed(job));
    end if;
    update app_private.marketing_jobs j set lease=null,leased_until=null,
      sent_at=case when payload->'sent'='true' then now() end,
      exhausted_at=case when job.attempts>=5 and payload->'sent' is distinct from 'true'::jsonb then now() end,
      due_at=now()+make_interval(secs=>least(900,5*(1<<least(job.attempts,8)))) where j.id=job.id;
    return jsonb_build_object('ok',true);
  end if;
  return null;
exception when invalid_text_representation or numeric_value_out_of_range then return null;
end
$$;

revoke all on function app_private.marketing_blocks_valid(jsonb),app_private.marketing_recipients(app_private.marketing_campaigns),
  app_private.marketing_allowed(app_private.marketing_jobs),app_private.marketing_tick(),public.marketing_machine(text,text,bigint,text)
  from public,anon,authenticated;
grant execute on function public.marketing_machine(text,text,bigint,text) to anon,authenticated;
