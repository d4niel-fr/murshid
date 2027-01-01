-- An account owns one calendar. Passwords and email identifiers belong to
-- Supabase Auth. No classroom data, consent flags or transcripts are stored here.
create table public.planner_accounts (
  owner uuid primary key references auth.users(id) on delete cascade,
  handle text not null unique check (handle ~ '^[a-z][a-z0-9_]{3,23}$'),
  mailbox uuid unique not null,
  revision integer not null default 0 check (revision >= 0),
  events jsonb not null default '[]'::jsonb check
    (jsonb_typeof(events) = 'array' and jsonb_array_length(events) <= 150 and octet_length(events::text) <= 65536)
);
alter table public.planner_accounts enable row level security;
revoke all on public.planner_accounts from public, anon, authenticated;
grant select, insert on public.planner_accounts to service_role;
-- A verified end-user access token can access only its own calendar. No direct
-- client can change the owner, identity fields or calendar revision.
grant select (handle, owner, revision, events) on public.planner_accounts to authenticated;
create policy planner_self_read on public.planner_accounts for select to authenticated
  using (owner = (select auth.uid()));
grant update (revision,events) on public.planner_accounts to service_role;

-- Keep short-lived, keyed counters only. Never store a raw IP or message.
create table public.planner_limits (
  window_start timestamptz not null,
  bucket text not null,
  hits int not null check (hits>0),
  primary key (window_start, bucket)
);
alter table public.planner_limits enable row level security;
revoke all on public.planner_limits from public,anon,authenticated;
grant select,insert,update,delete on public.planner_limits to service_role;
create function public.reserve_planner(client_bucket text, operation text) returns boolean
language plpgsql security invoker set search_path='' as $$
declare
  w timestamptz := date_trunc('minute',now());
  cap integer;
  result integer;
begin
  if client_bucket is null or client_bucket !~ '^[0-9a-f]{32}$' then return false; end if;
  case operation
    when 'register' then cap := 6; w:=date_trunc('hour',now());
    when 'login' then cap := 10;
    when 'save' then cap := 30;
    when 'read' then cap := 90;
    else return false;
  end case;
  delete from public.planner_limits where window_start < now() - interval '2 hours';
  insert into public.planner_limits as b(window_start,bucket,hits)
    values (w, operation||':'||client_bucket,1)
    on conflict(window_start,bucket) do update set hits=b.hits+1 where b.hits<cap
    returning hits into result;
  return result is not null;
end;
$$;
revoke all on function public.reserve_planner(text,text) from public,anon,authenticated;
grant execute on function public.reserve_planner(text,text) to service_role;
