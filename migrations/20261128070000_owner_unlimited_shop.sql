-- Owner accounts can equip every avatar decoration without spending points.
alter table public.avatar_decoration_catalog
  drop constraint if exists avatar_decoration_catalog_price_check;
alter table public.avatar_decoration_catalog
  add constraint avatar_decoration_catalog_price_check check (price >= 0);
update public.avatar_decoration_catalog set price = 0 where id = 'starpurpel';

create or replace function public.purchase_avatar_decoration(p_decoration_id text)
returns table(points bigint, inventory jsonb)
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_user_id uuid := auth.uid();
  v_price integer;
  v_points bigint;
  v_role text;
  v_social_links jsonb;
  v_inventory jsonb;
begin
  if v_user_id is null then
    raise exception 'authentication required';
  end if;

  select c.price into v_price
  from public.avatar_decoration_catalog c
  where c.id = p_decoration_id and c.active = true;
  if v_price is null then
    raise exception 'decoration is unavailable';
  end if;

  select p.hangin_points, p.role, coalesce(p.social_links, '{}'::jsonb)
    into v_points, v_role, v_social_links
  from public.profiles p
  where p.id = v_user_id
  for update;
  if not found then
    raise exception 'profile not found';
  end if;

  v_inventory := coalesce(v_social_links->'profile_inventory', '[]'::jsonb);
  if jsonb_typeof(v_inventory) <> 'array' then
    v_inventory := '[]'::jsonb;
  end if;
  if v_inventory ? p_decoration_id then
    raise exception 'decoration already owned';
  end if;
  if v_role <> 'Owner' and coalesce(v_points, 0) < v_price then
    raise exception 'insufficient points';
  end if;

  v_inventory := v_inventory || jsonb_build_array(p_decoration_id);
  v_social_links := jsonb_set(v_social_links, '{profile_inventory}', v_inventory, true);
  update public.profiles p
  set hangin_points = case when v_role = 'Owner' then p.hangin_points else p.hangin_points - v_price end,
      social_links = v_social_links
  where p.id = v_user_id
  returning p.hangin_points into v_points;

  return query select v_points, v_inventory;
end;
$$;

revoke all on function public.purchase_avatar_decoration(text) from public;
grant execute on function public.purchase_avatar_decoration(text) to authenticated;
