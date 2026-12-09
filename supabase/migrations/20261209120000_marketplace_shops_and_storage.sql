-- =========================================================
-- Marketplace: shops beside materials, and storage a seller can write to
-- Migration: 20261209120000_marketplace_shops_and_storage.sql
--
-- Two defects this closes.
--
-- 1. Photographs could not be uploaded. The app uploads to the
--    'marketplace-products' bucket, which exists in the project but was created
--    outside the migration chain, so no policy was ever attached to it. Row
--    level security on storage.objects therefore denied every insert and the
--    seller saw "Upload failed". The old code then quietly stored a base64 data
--    URL in the images column, which bloats the row and breaks the image
--    pipeline. Policies here match the ones the older 'marketplace' bucket
--    already carries: public read, authenticated insert, owner update/delete.
--
-- 2. Every listing was a material with a price. A shop sells across a counter
--    and has no single price, so the marketplace could not carry one. Shops
--    join as a listing kind with the fields a customer needs (business name,
--    opening hours, a phone number to call, an address), and price becomes
--    optional for them.
-- =========================================================

select set_config(
  'app.governance_rationale',
  'Marketplace: shops as a listing kind with storage policies so listing photographs can be uploaded',
  true
);

-- ---------------------------------------------------------
-- 1. The bucket, and the policies that let a seller write to it
-- ---------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('marketplace-products', 'marketplace-products', true)
on conflict (id) do update set public = true;

drop policy if exists "marketplace_products_public_read" on storage.objects;
create policy "marketplace_products_public_read"
  on storage.objects for select
  using (bucket_id = 'marketplace-products');

drop policy if exists "marketplace_products_auth_insert" on storage.objects;
create policy "marketplace_products_auth_insert"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'marketplace-products');

drop policy if exists "marketplace_products_owner_update" on storage.objects;
create policy "marketplace_products_owner_update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'marketplace-products'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "marketplace_products_owner_delete" on storage.objects;
create policy "marketplace_products_owner_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'marketplace-products'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ---------------------------------------------------------
-- 2. Shops as a listing kind
-- ---------------------------------------------------------
alter table public.marketplace_products
  add column if not exists listing_kind text not null default 'material',
  add column if not exists business_name text,
  add column if not exists opening_hours text,
  add column if not exists contact_phone text,
  add column if not exists address text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'marketplace_products_listing_kind_check'
  ) then
    alter table public.marketplace_products
      add constraint marketplace_products_listing_kind_check
      check (listing_kind in ('material', 'shop'));
  end if;

  -- A shop is a business, so it must say which business it is. Materials keep
  -- the old rules untouched.
  if not exists (
    select 1 from pg_constraint
    where conname = 'marketplace_products_shop_needs_a_name'
  ) then
    alter table public.marketplace_products
      add constraint marketplace_products_shop_needs_a_name
      check (
        listing_kind <> 'shop'
        or (business_name is not null and length(trim(business_name)) > 0)
      );
  end if;
end $$;

-- A shop has no single price, so the column stops being required. Every
-- existing row is a material and already carries one.
alter table public.marketplace_products
  alter column price drop not null;

create index if not exists idx_products_kind
  on public.marketplace_products (listing_kind, created_at desc)
  where status = 'active' and admin_removed = false;

comment on column public.marketplace_products.listing_kind is
  'material = goods with a price; shop = a business a customer visits, price may be blank';
