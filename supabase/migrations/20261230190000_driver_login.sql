create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.admin_users where user_id = (select auth.uid()) and is_active = true and role in ('owner','manager')); $$;

create or replace function private.is_driver()
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.admin_users where user_id = (select auth.uid()) and is_active = true and role = 'technician'); $$;

drop policy if exists admin_users_select_own on public.admin_users;
create policy admin_users_select_own on public.admin_users for select to authenticated
using (user_id = (select auth.uid()));

drop policy if exists guest_enquiries_driver_read_confirmed on public.guest_order_enquiries;
create policy guest_enquiries_driver_read_confirmed on public.guest_order_enquiries for select to authenticated
using (private.is_driver() and status = 'confirmed');

create or replace function public.complete_driver_delivery(p_enquiry_id uuid, p_payment text, p_empty_can text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare updated_count integer;
begin
  if not private.is_driver() then raise exception 'Driver access required'; end if;
  if p_payment not in ('Cash','UPI') or p_empty_can not in ('Taken','Not taken') then raise exception 'Invalid delivery details'; end if;
  update public.guest_order_enquiries
  set status = 'converted',
      customer_note = left(coalesce(customer_note,'') || ' | Delivered:' || now()::text || ' | Collected:' || p_payment || ' | EmptyCan:' || p_empty_can, 500),
      updated_at = now()
  where id = p_enquiry_id and status = 'confirmed';
  get diagnostics updated_count = row_count;
  return updated_count = 1;
end;
$$;
revoke all on function public.complete_driver_delivery(uuid,text,text) from public, anon;
grant execute on function public.complete_driver_delivery(uuid,text,text) to authenticated;
