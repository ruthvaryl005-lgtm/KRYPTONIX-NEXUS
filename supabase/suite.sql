-- NEXUS Vault and Pictures. Safe to run again.
insert into storage.buckets (id, name, public, file_size_limit)
values ('nexus-vault', 'nexus-vault', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

-- Stops new uploads once a user holds 100 files or about 200 MB.
create or replace function public.nexus_vault_has_room()
returns boolean language sql stable security definer set search_path = '' as $$
  select count(*) < 100 and coalesce(sum((metadata->>'size')::bigint), 0) < 209715200
    from storage.objects
   where bucket_id = 'nexus-vault' and (storage.foldername(name))[1] = auth.uid()::text
$$;
revoke all on function public.nexus_vault_has_room() from public, anon;
grant execute on function public.nexus_vault_has_room() to authenticated;

drop policy if exists "kx vault add" on storage.objects;
create policy "kx vault add" on storage.objects for insert to authenticated
with check (bucket_id = 'nexus-vault' and (storage.foldername(name))[1] = auth.uid()::text
  and public.nexus_vault_has_room());
drop policy if exists "kx vault read" on storage.objects;
create policy "kx vault read" on storage.objects for select to authenticated
using (bucket_id = 'nexus-vault' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "kx vault delete" on storage.objects;
create policy "kx vault delete" on storage.objects for delete to authenticated
using (bucket_id = 'nexus-vault' and (storage.foldername(name))[1] = auth.uid()::text);

-- Daily picture limit. Only the function below can read or change the counts.
create table if not exists public.nexus_image_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  used integer not null,
  primary key (user_id, day));
alter table public.nexus_image_usage enable row level security;
revoke all on public.nexus_image_usage from anon, authenticated;

-- Counts one picture and returns how many are left today, or -1 if none were.
create or replace function public.nexus_use_image_quota()
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if auth.uid() is null then raise exception 'sign in required'; end if;
  insert into public.nexus_image_usage as u (user_id, day, used)
  values (auth.uid(), (now() at time zone 'Africa/Nairobi')::date, 1)
  on conflict (user_id, day) do update set used = u.used + 1 where u.used < 10
  returning used into n;
  return coalesce(10 - n, -1);
end $$;
revoke all on function public.nexus_use_image_quota() from public, anon;
grant execute on function public.nexus_use_image_quota() to authenticated;
