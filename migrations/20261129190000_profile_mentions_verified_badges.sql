alter table public.profiles
  add column if not exists is_verified boolean not null default false,
  add column if not exists verification_badge_color text not null default '#60A5FA';

alter table public.profiles
  drop constraint if exists profiles_verification_badge_color_check;
alter table public.profiles
  add constraint profiles_verification_badge_color_check
  check (verification_badge_color ~ '^#[0-9A-Fa-f]{6}$');

create or replace function public.protect_profile_verified_badge()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'Owner'
  ) then
    if tg_op = 'INSERT' and new.is_verified then
      raise exception 'Only the website owner may verify accounts';
    elsif tg_op = 'UPDATE' and (
      old.is_verified is distinct from new.is_verified
      or old.verification_badge_color is distinct from new.verification_badge_color
    ) then
      raise exception 'Only the website owner may change verified badges';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists protect_profile_verified_badge on public.profiles;
create trigger protect_profile_verified_badge
before insert or update of is_verified, verification_badge_color on public.profiles
for each row execute function public.protect_profile_verified_badge();

update public.profiles
set is_verified = true, verification_badge_color = '#F6C453'
where lower(coalesce(username, '')) = 'sandycandy';

create or replace function public.site_admin_set_user_verified(
  p_username text,
  p_is_verified boolean,
  p_badge_color text default null
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  actor_role text;
  target_profile public.profiles;
  badge_color text;
begin
  select role into actor_role from public.profiles where id = auth.uid();
  if actor_role is distinct from 'Owner' then
    raise exception 'Only the website owner may manage verified account badges';
  end if;

  select * into target_profile
  from public.profiles
  where lower(username) = lower(regexp_replace(trim(p_username), '^@', ''))
  limit 1;
  if not found then raise exception 'User not found: %', p_username; end if;

  badge_color := coalesce(nullif(trim(p_badge_color), ''), target_profile.verification_badge_color, '#60A5FA');
  if badge_color !~ '^#[0-9A-Fa-f]{6}$' then
    raise exception 'Badge color must be a hex value such as #60A5FA';
  end if;

  update public.profiles
  set is_verified = p_is_verified,
      verification_badge_color = badge_color
  where id = target_profile.id;

  return jsonb_build_object(
    'username', target_profile.username,
    'is_verified', p_is_verified,
    'verification_badge_color', badge_color,
    'message', case when p_is_verified then 'Verified badge enabled for ' || target_profile.username else 'Verified badge removed from ' || target_profile.username end
  );
end $$;

revoke all on function public.protect_profile_verified_badge() from public;
revoke all on function public.site_admin_set_user_verified(text, boolean, text) from public;
grant execute on function public.site_admin_set_user_verified(text, boolean, text) to authenticated;

notify pgrst, 'reload schema';
