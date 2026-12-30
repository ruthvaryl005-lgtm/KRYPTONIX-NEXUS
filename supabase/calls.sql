-- Calls and phone contacts. Run after person-chat.sql. Safe to run again.
create table if not exists public.nexus_call_signals (
  id bigint generated always as identity primary key,
  thread_id bigint not null references public.nexus_chat_threads(id) on delete cascade,
  call_id uuid not null,
  sender_id uuid not null default auth.uid(),
  kind text not null check (kind in ('offer','answer','end')),
  video boolean not null default false,
  sdp text check (char_length(sdp) <= 100000),
  created_at timestamptz not null default now());
-- A call has one offer and can be answered only once.
create unique index if not exists nexus_call_once on public.nexus_call_signals (call_id, kind)
  where kind in ('offer','answer');
create index if not exists nexus_call_recent on public.nexus_call_signals (created_at);
alter table public.nexus_call_signals enable row level security;
revoke all on public.nexus_call_signals from anon;
grant select, insert, delete on public.nexus_call_signals to authenticated;
drop policy if exists "kx call read" on public.nexus_call_signals;
create policy "kx call read" on public.nexus_call_signals for select to authenticated
  using (public.nexus_can_access(thread_id));
drop policy if exists "kx call send" on public.nexus_call_signals;
create policy "kx call send" on public.nexus_call_signals for insert to authenticated
  with check (sender_id = auth.uid() and public.nexus_can_access(thread_id));
drop policy if exists "kx call clean" on public.nexus_call_signals;
create policy "kx call clean" on public.nexus_call_signals for delete to authenticated
  using (sender_id = auth.uid());

create table if not exists public.nexus_contacts (
  id bigint generated always as identity primary key,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  phone text not null check (phone ~ '^\+?[0-9]{3,20}$'));
alter table public.nexus_contacts enable row level security;
revoke all on public.nexus_contacts from anon;
grant select, insert, delete on public.nexus_contacts to authenticated;
drop policy if exists "kx contacts own" on public.nexus_contacts;
create policy "kx contacts own" on public.nexus_contacts for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
