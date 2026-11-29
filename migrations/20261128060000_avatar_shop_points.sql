-- Avatar decoration shop and server-message rewards.
-- Apply once in Supabase SQL Editor, or via the Supabase migrations workflow.

alter table public.profiles
  add column if not exists hangin_points bigint not null default 0,
  add column if not exists hangin_message_count bigint not null default 0;

create table if not exists public.avatar_decoration_catalog (
  id text primary key,
  name text not null,
  category text not null,
  price integer not null check (price >= 0),
  active boolean not null default true
);

insert into public.avatar_decoration_catalog (id, name, category, price) values
  ('bunny', 'Sweet Bunny', 'Animals', 2140),
  ('kitty', 'Lovely Kitty', 'Animals', 1850),
  ('black-kitty', 'Midnight Kitty', 'Animals', 2480),
  ('panda', 'Panda Garden', 'Animals', 2750),
  ('little-chick', 'Tiny Chick', 'Animals', 1650),
  ('burger', 'Burger Bite', 'Food', 1420),
  ('cookie', 'Cookie Crumb', 'Food', 1280),
  ('cherry-pie', 'Cherry Pie', 'Food', 1760),
  ('pumpkin-pie', 'Pumpkin Pie', 'Food', 1940),
  ('starpurpel', 'Starlight', 'Fantasy', 0),
  ('medic', 'Helper', 'Collectibles', 3200),
  ('nerd', 'Little Genius', 'Collectibles', 2300)
on conflict (id) do update set
  name = excluded.name,
  category = excluded.category,
  price = excluded.price,
  active = true;

-- Keep each user's currently equipped legacy frame available in their inventory.
update public.profiles
set social_links = jsonb_set(
  coalesce(social_links, '{}'::jsonb),
  '{profile_inventory}',
  jsonb_build_array(coalesce(social_links->>'avatar_decoration', 'starpurpel')),
  true
)
where social_links is null or not (social_links ? 'profile_inventory');

alter table public.avatar_decoration_catalog enable row level security;
drop policy if exists "Anyone can view active avatar decorations" on public.avatar_decoration_catalog;
create policy "Anyone can view active avatar decorations"
  on public.avatar_decoration_catalog for select
  using (active = true);

grant select on public.avatar_decoration_catalog to anon, authenticated;

create or replace function public.award_hang_message_points()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.user_id is null then
    return new;
  end if;

  update public.profiles
  set hangin_message_count = coalesce(hangin_message_count, 0) + 1,
      hangin_points = coalesce(hangin_points, 0)
        + case when mod(coalesce(hangin_message_count, 0) + 1, 100) = 0 then 10 else 0 end
  where id = new.user_id;

  return new;
end;
$$;

drop trigger if exists award_hang_message_points_after_insert on public.messages;
create trigger award_hang_message_points_after_insert
after insert on public.messages
for each row execute function public.award_hang_message_points();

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

  select p.hangin_points, coalesce(p.social_links, '{}'::jsonb)
    into v_points, v_social_links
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
  if coalesce(v_points, 0) < v_price then
    raise exception 'insufficient points';
  end if;

  v_inventory := v_inventory || jsonb_build_array(p_decoration_id);
  v_social_links := jsonb_set(v_social_links, '{profile_inventory}', v_inventory, true);

  update public.profiles p
  set hangin_points = p.hangin_points - v_price,
      social_links = v_social_links
  where p.id = v_user_id
  returning p.hangin_points into v_points;

  return query select v_points, v_inventory;
end;
$$;

revoke all on function public.purchase_avatar_decoration(text) from public;
grant execute on function public.purchase_avatar_decoration(text) to authenticated;
