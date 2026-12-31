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

-- Leaves a "Missed call" message in the room when a call ends unanswered
-- (no answer, declined, or cancelled by the caller).
create or replace function public.nexus_note_missed_call()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_offer public.nexus_call_signals%rowtype;
begin
  select * into v_offer from public.nexus_call_signals
   where call_id = new.call_id and kind = 'offer' and thread_id = new.thread_id;
  if not found then return new; end if;
  -- Nothing to add if it was answered, or this call was already closed.
  if exists (select 1 from public.nexus_call_signals
              where call_id = new.call_id and id <> new.id and kind in ('answer','end')) then
    return new;
  end if;
  insert into public.nexus_chat_messages (thread_id, role, content, sender_id)
  values (v_offer.thread_id, 'user',
          case when v_offer.video then '📹 Missed video call' else '📞 Missed voice call' end,
          v_offer.sender_id);
  return new;
end $$;
revoke all on function public.nexus_note_missed_call() from public, anon, authenticated;
drop trigger if exists kx_missed_call on public.nexus_call_signals;
create trigger kx_missed_call after insert on public.nexus_call_signals
  for each row when (new.kind = 'end') execute function public.nexus_note_missed_call();
