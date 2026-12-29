-- AquaDoor admin panel policies. Admin access is controlled by public.admin_users via private.is_admin().
do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='guest_order_enquiries' and policyname='guest_enquiries_admin_only') then
    create policy guest_enquiries_admin_only on public.guest_order_enquiries
      for all to authenticated
      using (private.is_admin())
      with check (private.is_admin());
  end if;

  if not exists (select 1 from pg_policies where schemaname='public' and tablename='service_areas' and policyname='service_areas_admin_write') then
    create policy service_areas_admin_write on public.service_areas
      for all to authenticated
      using (private.is_admin())
      with check (private.is_admin());
  end if;

  if not exists (select 1 from pg_policies where schemaname='public' and tablename='products' and policyname='products_admin_write') then
    create policy products_admin_write on public.products
      for all to authenticated
      using (private.is_admin())
      with check (private.is_admin());
  end if;

  if not exists (select 1 from pg_policies where schemaname='public' and tablename='orders' and policyname='orders_admin_write') then
    create policy orders_admin_write on public.orders
      for all to authenticated
      using (private.is_admin())
      with check (private.is_admin());
  end if;
end $$;

grant select, insert, update, delete on public.guest_order_enquiries to authenticated;
grant select, insert, update, delete on public.service_areas to authenticated;
grant select, insert, update, delete on public.products to authenticated;
grant select, insert, update, delete on public.orders to authenticated;
grant select on public.admin_users to authenticated;

insert into public.products (name, description, can_size_litres, can_sale_price, refill_price, is_active)
select '20L Drinking Water Can', 'New can purchase plus refill. Can price is purchase price, not a refundable deposit.', 20, 200, 30, true
where not exists (select 1 from public.products);

insert into public.service_areas (name, city, postal_codes, is_active)
select v.name, 'Chittoor', array[]::text[], true
from (values ('Chittoor Town'),('Dwarakanagar'),('Greamspet'),('Mittoor'),('Murakambattu')) as v(name)
where not exists (select 1 from public.service_areas sa where lower(sa.name)=lower(v.name));
