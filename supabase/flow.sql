-- NEXUS Flow: settings and reminders, private to each user. Safe to run again.
create table if not exists public.nexus_flow_settings (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  low_stock integer not null default 5 check (low_stock between 0 and 100000),
  daily_summary boolean not null default true);
create table if not exists public.nexus_reminders (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  due_at timestamptz not null,
  repeat text not null default 'none' check (repeat in ('none','daily','weekly')),
  done boolean not null default false);
alter table public.nexus_flow_settings enable row level security;
alter table public.nexus_reminders enable row level security;
revoke all on public.nexus_flow_settings, public.nexus_reminders from anon;
grant select, insert, update, delete on public.nexus_flow_settings, public.nexus_reminders to authenticated;
drop policy if exists "kx flow own" on public.nexus_flow_settings;
create policy "kx flow own" on public.nexus_flow_settings for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "kx reminders own" on public.nexus_reminders;
create policy "kx reminders own" on public.nexus_reminders for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
