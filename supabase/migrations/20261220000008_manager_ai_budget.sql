-- Daily circuit breaker for the private beta. Store counts only, never message or audio data.
create table if not exists public.manager_ai_usage (
  day date not null,
  kind text not null check (kind in ('chat','voice')),
  requests integer not null default 0,
  primary key(day,kind)
);
alter table public.manager_ai_usage enable row level security;
revoke all on public.manager_ai_usage from public, anon, authenticated;
grant select, insert, update on public.manager_ai_usage to service_role;

create or replace function public.reserve_manager_ai(kind_in text) returns boolean
language sql security invoker set search_path = '' as $$
  with claimed as (
    insert into public.manager_ai_usage as u (day,kind,requests)
    values ((now() at time zone 'UTC')::date,kind_in,1)
    on conflict (day,kind) do update set requests = u.requests + 1
    where u.requests < case when kind_in = 'chat' then 60 else 10 end
    returning 1
  ) select exists(select from claimed);
$$;
revoke all on function public.reserve_manager_ai(text) from public, anon, authenticated;
grant execute on function public.reserve_manager_ai(text) to service_role;
