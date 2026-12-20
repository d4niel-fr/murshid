-- Murshid production only. Apply the durable_state migration first. No synthetic seed.
alter table public.murshid_state enable row level security;
revoke all on public.murshid_state from public, anon, authenticated;
grant select, insert, update, delete on public.murshid_state to service_role;
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
create extension if not exists pgcrypto with schema extensions;

create schema if not exists murshid_jobs;
revoke all on schema murshid_jobs from public, anon, authenticated;
create or replace function murshid_jobs.dispatch(job text) returns bigint
language plpgsql security invoker set search_path = ''
as $$
declare
  gateway text;
  credential text;
  ts text := floor(extract(epoch from clock_timestamp()))::text;
begin
  if job is null or job not in ('teams-sync', 'daily-reminders') then
    raise exception 'Unknown Murshid job';
  end if;
  select decrypted_secret into strict gateway from vault.decrypted_secrets where name='murshid_anon_jwt';
  select decrypted_secret into strict credential from vault.decrypted_secrets where name='murshid_cron_secret';
  return net.http_post(
    url := 'https://npunoxlmsdmrvdqtonjp.supabase.co/functions/v1/' || job,
    headers := jsonb_build_object('content-type','application/json','authorization','Bearer ' || gateway,
                                  'x-murshid-time',ts,
                                  'x-murshid-signature',encode(extensions.hmac(job || ':' || ts, credential, 'sha256'), 'hex')),
    body := '{}'::jsonb, timeout_milliseconds := 90000
  );
end;
$$;
revoke all on function murshid_jobs.dispatch(text) from public, anon, authenticated;
