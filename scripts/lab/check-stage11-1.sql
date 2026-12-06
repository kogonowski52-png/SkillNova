\set ON_ERROR_STOP on
begin;
do $$
declare
  owner_id uuid;
  visit uuid := gen_random_uuid();
  unordered uuid := gen_random_uuid();
  settings jsonb;
  funnel jsonb;
  previous_funnel jsonb;
begin
  if not app_private.commerce_enabled() or exists(select 1 from app_private.orders where environment<>'test') then
    raise exception 'Expected an enabled synthetic commerce lab';
  end if;
  select r.user_id into owner_id from public.user_roles r join auth.users u on u.id=r.user_id
    where r.role='superadmin' and u.email like 'qa-owner-%@example.test' limit 1;
  if owner_id is null then raise exception 'Missing synthetic owner'; end if;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated','aal','aal2')::text,true);
  settings := '{"reason":"Regresja operacji singleton","paused":true,"limit":2,"google":100,"meta":200}';
  perform public.marketing_admin_write('settings',settings);
  if (select count(*) from app_private.marketing_settings where singleton and paused and weekly_limit=2
        and google_budget=100 and meta_budget=200) <> 1 then
    raise exception 'Expected exactly one updated row';
  end if;
  delete from app_private.marketing_settings where singleton=true;
  begin
    perform public.marketing_admin_write('settings',settings);
    raise exception 'Unexpected success without settings';
  exception when raise_exception then
    if sqlerrm<>'marketing_input' then raise; end if;
  end;

  previous_funnel := public.analytics_local_funnel(7);
  insert into app_private.analytics_local_events(nonce,event,path,visit_id,recorded_at)
  values (gen_random_uuid(),'page_view','/',visit,now()-interval '10 seconds'),
    (gen_random_uuid(),'view_item_list','/kursy',visit,now()-interval '9 seconds'),
    (gen_random_uuid(),'view_item','/kursy/example',visit,now()-interval '8 seconds'),
    (gen_random_uuid(),'view_cart','/koszyk',visit,now()-interval '7 seconds'),
    (gen_random_uuid(),'begin_checkout','/zamowienie',visit,now()-interval '6 seconds'),
    (gen_random_uuid(),'add_payment_info','/zamowienie',visit,now()-interval '5 seconds'),
    (gen_random_uuid(),'view_cart','/koszyk',unordered,now()-interval '4 seconds'),
    (gen_random_uuid(),'page_view','/',unordered,now()-interval '3 seconds'),
    (gen_random_uuid(),'page_view','/',gen_random_uuid(),now()-interval '500 days');
  funnel := public.analytics_local_funnel(7);
  if (funnel->>'visits')::int - (previous_funnel->>'visits')::int <> 2
     or exists (select 1 from unnest(array['catalog','item','cart','checkout','payment']) as name
        where (funnel->>name)::int - (previous_funnel->>name)::int <> 1) then
    raise exception 'Invalid visit funnel';
  end if;
  if app_private.analytics_prune_local(365,1)<>1 then
    raise exception 'Retention failed to delete the bounded old row';
  end if;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated','aal','aal1')::text,true);
  begin
    perform public.analytics_local_funnel(7);
    raise exception 'Unexpected funnel access without MFA';
  exception when insufficient_privilege then
    null;
  end;
end
$$;
rollback;
