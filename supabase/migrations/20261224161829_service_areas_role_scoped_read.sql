begin;

-- Keep anonymous access limited to reading active service areas.
revoke all privileges on table public.service_areas from anon;
grant select on table public.service_areas to anon;

-- Replace the shared policy: anon cannot execute private.is_admin(), while
-- authenticated admins must retain access to inactive service areas.
drop policy if exists service_areas_public_read_active on public.service_areas;
drop policy if exists service_areas_anon_read_active on public.service_areas;
drop policy if exists service_areas_authenticated_read_active_or_admin on public.service_areas;

create policy service_areas_anon_read_active
  on public.service_areas
  for select
  to anon
  using (is_active = true);

create policy service_areas_authenticated_read_active_or_admin
  on public.service_areas
  for select
  to authenticated
  using (is_active = true or private.is_admin());

commit;
