-- Person-to-person chat. Run once in the Supabase SQL Editor. Safe to run again.
create table if not exists public.nexus_chat_members (
  thread_id bigint not null references public.nexus_chat_threads(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (thread_id, user_id)
);
-- No policies on purpose: only the functions below read or change this table.
alter table public.nexus_chat_members enable row level security;

alter table public.nexus_chat_messages add column if not exists sender_id uuid;
update public.nexus_chat_messages m set sender_id = t.owner_id
  from public.nexus_chat_threads t
  where t.id = m.thread_id and m.role = 'user' and m.sender_id is null;
alter table public.nexus_chat_messages alter column sender_id set default auth.uid();

create or replace function public.nexus_can_access(p_thread bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.nexus_chat_threads t
                 where t.id = p_thread and t.owner_id = auth.uid())
      or exists (select 1 from public.nexus_chat_members m
                 where m.thread_id = p_thread and m.user_id = auth.uid());
$$;

-- Only the room owner can add someone, by the email of an existing account.
create or replace function public.nexus_add_member(p_thread bigint, p_email text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  if not exists (select 1 from public.nexus_chat_threads t
                 where t.id = p_thread and t.owner_id = auth.uid()) then
    raise exception 'not the owner';
  end if;
  select u.id into v_user from auth.users u
   where lower(u.email) = lower(trim(p_email)) and u.email_confirmed_at is not null;
  if v_user is null or v_user = auth.uid() then
    return false;
  end if;
  insert into public.nexus_chat_members values (p_thread, v_user) on conflict do nothing;
  return true;
end $$;

create or replace function public.nexus_thread_people(p_thread bigint)
returns table (user_id uuid, email text, is_owner boolean)
language sql stable security definer set search_path = '' as $$
  select u.id, u.email::text, u.id = t.owner_id
    from public.nexus_chat_threads t
    join auth.users u on u.id = t.owner_id
      or u.id in (select m.user_id from public.nexus_chat_members m where m.thread_id = t.id)
   where t.id = p_thread and public.nexus_can_access(p_thread);
$$;

revoke all on function public.nexus_can_access(bigint), public.nexus_add_member(bigint, text),
  public.nexus_thread_people(bigint) from public, anon;
grant execute on function public.nexus_can_access(bigint), public.nexus_add_member(bigint, text),
  public.nexus_thread_people(bigint) to authenticated;

drop policy if exists "kx member read threads" on public.nexus_chat_threads;
create policy "kx member read threads" on public.nexus_chat_threads
  for select to authenticated using (public.nexus_can_access(id));

drop policy if exists "kx member read messages" on public.nexus_chat_messages;
create policy "kx member read messages" on public.nexus_chat_messages
  for select to authenticated using (public.nexus_can_access(thread_id));

drop policy if exists "kx member send messages" on public.nexus_chat_messages;
create policy "kx member send messages" on public.nexus_chat_messages
  for insert to authenticated
  with check (role = 'user' and sender_id = auth.uid() and public.nexus_can_access(thread_id));

-- Nobody can send a message under another person's name.
drop policy if exists "kx own sender only" on public.nexus_chat_messages;
create policy "kx own sender only" on public.nexus_chat_messages
  as restrictive for insert to authenticated with check (sender_id = auth.uid());

drop policy if exists "kx member read media" on storage.objects;
create policy "kx member read media" on storage.objects
  for select to authenticated
  using (bucket_id = 'nexus-chat-media' and exists (
    select 1 from public.nexus_chat_messages m
     where m.media_path = storage.objects.name and public.nexus_can_access(m.thread_id)));

-- Allow chat files up to 50 MB.
update storage.buckets set file_size_limit = 52428800 where id = 'nexus-chat-media';

-- Allow voice and video messages.
alter table public.nexus_chat_messages
  drop constraint if exists nexus_chat_media_pair,
  add constraint nexus_chat_media_pair check (
    (media_path is null and media_type is null)
    or (role = 'user' and media_path is not null and media_type in (
      'image/jpeg','image/png','image/webp','application/pdf',
      'audio/webm','audio/ogg','audio/mp4',
      'video/webm','video/mp4','video/quicktime')));
