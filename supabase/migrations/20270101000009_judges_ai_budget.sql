-- Only counters and short-lived pseudonymous buckets. No prompts, names or raw addresses.
create table public.judges_ai_usage (
  day date not null,
  bucket text not null,
  requests integer not null check (requests > 0),
  primary key (day, bucket)
);
alter table public.judges_ai_usage enable row level security;
revoke all on public.judges_ai_usage from public, anon, authenticated;
grant select, insert, update, delete on public.judges_ai_usage to service_role;

create function public.reserve_judges_ai(client_bucket text) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare
  today date := (now() at time zone 'UTC')::date;
  minute_key text := client_bucket || ':' || floor(extract(epoch from now()) / 60)::text;
begin
  if client_bucket is null or client_bucket !~ '^[0-9a-f]{32}$' then return false; end if;
  -- Serialize the checks and both increments so rejected attempts cannot drain the shared pool.
  perform pg_catalog.pg_advisory_xact_lock(2027010109);
  delete from public.judges_ai_usage where day < today;
  if exists (select 1 from public.judges_ai_usage where day = today and
    ((bucket = 'all' and requests >= 120) or (bucket = minute_key and requests >= 12)))
  then return false; end if;
  insert into public.judges_ai_usage as u (day,bucket,requests) values
    (today, 'all', 1), (today, minute_key, 1)
    on conflict (day, bucket) do update set requests = u.requests + 1;
  return true;
end;
$$;
revoke all on function public.reserve_judges_ai(text) from public, anon, authenticated;
grant execute on function public.reserve_judges_ai(text) to service_role;
