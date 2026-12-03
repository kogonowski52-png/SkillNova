-- Launch in the monitoring process using an operations DB identity with SELECT access
-- to these two private tables. The JSON deliberately omits IDs and job payloads.
select jsonb_build_object(
  'observed_at', statement_timestamp(),
  'enabled_workers', (select count(*) from app_private.studio_workers where enabled),
  'live_workers', (select count(*) from app_private.studio_workers where enabled and last_seen>statement_timestamp()-interval '90 seconds'),
  'latest_heartbeat', (select max(last_seen) from app_private.studio_workers where enabled),
  'queued', (select count(*) from app_private.studio_jobs where state='queued'),
  'oldest_queued_seconds', coalesce((
    select greatest(0,extract(epoch from statement_timestamp()-min(changed_at)))::integer
    from app_private.studio_jobs where state='queued'
  ),0),
  'expired_leases', (select count(*) from app_private.studio_jobs where state='running' and lease_until<=statement_timestamp()),
  'failed_last_hour', (select count(*) from app_private.studio_jobs where state='failed' and changed_at>statement_timestamp()-interval '1 hour')
);
