-- BitsFlow Public Visitor Counter Schema & Atomic Increment RPC
-- Run this script once in your Supabase SQL Editor.

create table if not exists public.site_metrics (
  id text primary key,
  visits bigint not null default 0 check (visits >= 0),
  updated_at timestamptz not null default now()
);

-- Seed the homepage visitor counter row
insert into public.site_metrics (id, visits)
values ('bitsflow_home', 0)
on conflict (id) do nothing;

-- Lock down direct mutations with Row Level Security
alter table public.site_metrics enable row level security;

grant usage on schema public to anon, authenticated;
grant select on table public.site_metrics to anon, authenticated;

drop policy if exists "Allow public read of bitsflow_home metric" on public.site_metrics;
create policy "Allow public read of bitsflow_home metric"
  on public.site_metrics
  for select
  to anon, authenticated
  using (id = 'bitsflow_home');

-- Atomic increment RPC callable safely from the browser with the anon key
create or replace function public.increment_site_visits(counter_key text default 'bitsflow_home')
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  next_count bigint;
begin
  if counter_key <> 'bitsflow_home' then
    raise exception 'Unsupported metric key';
  end if;

  insert into public.site_metrics (id, visits, updated_at)
  values ('bitsflow_home', 1, now())
  on conflict (id)
  do update set
    visits = public.site_metrics.visits + 1,
    updated_at = now()
  returning visits into next_count;

  return next_count;
end;
$$;

revoke all on function public.increment_site_visits(text) from public;
grant execute on function public.increment_site_visits(text) to anon, authenticated;

-- Refresh PostgREST schema cache immediately so REST/RPC endpoints return 200 right away
notify pgrst, 'reload schema';
