-- Edit and delete products. Run once in the Supabase SQL Editor. Safe to run again.
create or replace function public.nexus_update_product(
  p_id uuid, p_sku text, p_name text, p_price bigint, p_stock integer)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(trim(p_sku), '') = '' or length(p_sku) > 100
     or coalesce(trim(p_name), '') = '' or length(p_name) > 200
     or p_price is null or p_stock is null then
    raise exception 'invalid product';
  end if;
  update public.nexus_pos_products p
     set sku = trim(p_sku), name = trim(p_name), price_cents = p_price, stock = p_stock
   where p.id = p_id and p.active
     and exists (select 1 from public.nexus_pos_stores s
                  where s.id = p.store_id and s.owner_id = auth.uid());
  if not found then raise exception 'product not found'; end if;
end $$;

-- "Delete" hides the product, so past sales stay intact. The SKU is freed for reuse.
create or replace function public.nexus_delete_product(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.nexus_pos_products p
     set active = false, sku = p.sku || ' #deleted-' || p.id
   where p.id = p_id and p.active
     and exists (select 1 from public.nexus_pos_stores s
                  where s.id = p.store_id and s.owner_id = auth.uid());
  if not found then raise exception 'product not found'; end if;
end $$;

revoke all on function public.nexus_update_product(uuid, text, text, bigint, integer),
  public.nexus_delete_product(uuid) from public, anon;
grant execute on function public.nexus_update_product(uuid, text, text, bigint, integer),
  public.nexus_delete_product(uuid) to authenticated;
