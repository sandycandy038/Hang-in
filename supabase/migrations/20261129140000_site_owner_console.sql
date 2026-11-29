-- Server IDs already exist as hangs.id (text). Keep IDs stable and create one
-- for legacy inserts that omit it.
alter table public.hangs alter column id set default gen_random_uuid()::text;
create unique index if not exists hangs_id_site_admin_lookup_idx on public.hangs (id);

-- The owner command console awards points, so guarantee the profile balance column.
alter table public.profiles
  add column if not exists hangin_points bigint not null default 0;

create table if not exists public.site_username_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  username text not null,
  changed_at timestamptz not null default now(),
  changed_by uuid references public.profiles(id) on delete set null
);
create index if not exists site_username_history_user_changed_idx
  on public.site_username_history (user_id, changed_at desc);
alter table public.site_username_history enable row level security;

create table if not exists public.site_voice_kicks (
  id uuid primary key default gen_random_uuid(),
  target_user_id uuid not null references public.profiles(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.site_voice_kicks enable row level security;
drop policy if exists site_voice_kicks_target_read on public.site_voice_kicks;
create policy site_voice_kicks_target_read on public.site_voice_kicks for select to authenticated
  using (target_user_id = auth.uid());
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'site_voice_kicks') then
    alter publication supabase_realtime add table public.site_voice_kicks;
  end if;
end $$;

create or replace function public.record_site_username_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.username is distinct from new.username and nullif(trim(old.username), '') is not null then
    insert into public.site_username_history (user_id, username, changed_by)
    values (old.id, old.username, auth.uid());
  end if;
  return new;
end $$;

drop trigger if exists profiles_record_username_history on public.profiles;
create trigger profiles_record_username_history before update of username on public.profiles
for each row execute function public.record_site_username_change();

create or replace function public.enforce_site_user_limits_on_dm()
returns trigger language plpgsql security definer set search_path = public as $$
declare user_profile public.profiles;
begin
  select * into user_profile from public.profiles where id = new.sender_id;
  if not found then raise exception 'Sender profile not found'; end if;
  if user_profile.is_permanently_banned or (user_profile.banned_until is not null and user_profile.banned_until > now()) then
    raise exception 'This account is banned from HangIn';
  end if;
  if user_profile.chat_muted_until is not null and user_profile.chat_muted_until > now() then
    raise exception 'This account is muted until %', user_profile.chat_muted_until;
  end if;
  return new;
end $$;

drop trigger if exists enforce_site_user_limits_on_dm on public.direct_messages;
create trigger enforce_site_user_limits_on_dm before insert on public.direct_messages
for each row execute function public.enforce_site_user_limits_on_dm();

create or replace function public.site_admin_list_servers()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare result jsonb;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('Admin', 'Owner')) then
    raise exception 'Only website administrators can view the server registry';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', h.id, 'name', h.name, 'owner_id', h.owner_id,
    'owner_username', owner_profile.username, 'created_at', h.created_at,
    'member_count', (select count(*) from public.hang_members hm where hm.hang_id = h.id),
    'voice_channel_ids', coalesce((select jsonb_agg(c.id) from public.channels c where c.hang_id = h.id and c.type = 'voice'), '[]'::jsonb)
  ) order by h.created_at desc), '[]'::jsonb)
    into result
  from public.hangs h left join public.profiles owner_profile on owner_profile.id = h.owner_id;
  return result;
end $$;

create or replace function public.site_admin_execute_command(
  p_action text,
  p_target text default null,
  p_value text default null,
  p_duration integer default null,
  p_unit text default null,
  p_server_id text default null
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  actor_role text;
  target_profile public.profiles;
  result jsonb;
  until_at timestamptz;
  interval_value interval;
begin
  select role into actor_role from public.profiles where id = auth.uid();
  if actor_role <> 'Owner' then raise exception 'Only the website owner may run commands'; end if;
  if p_target is not null then p_target := regexp_replace(trim(p_target), '^@', ''); end if;

  if p_action in ('ban_user', 'give_points', 'mute_user', 'previous_usernames', 'whois', 'change_avatar', 'change_nickname', 'kick_voice') then
    select * into target_profile from public.profiles
    where lower(username) = lower(trim(p_target))
    order by case when role = 'Owner' then 0 else 1 end limit 1;
    if not found then raise exception 'User not found: %', p_target; end if;
  end if;

  if p_action = 'ban_user' then
    if p_unit = 'forever' then
      update public.profiles set is_permanently_banned = true, banned_until = null where id = target_profile.id;
      update auth.users set banned_until = now() + interval '100 years' where id = target_profile.id;
    elsif p_unit in ('month', 'year') and p_duration between 1 and 120 then
      interval_value := case when p_unit = 'month' then make_interval(months => p_duration) else make_interval(years => p_duration) end;
      until_at := now() + interval_value;
      update public.profiles set is_permanently_banned = false, banned_until = until_at where id = target_profile.id;
      update auth.users set banned_until = until_at where id = target_profile.id;
    else raise exception 'Ban duration must be month, year, or forever'; end if;
    return jsonb_build_object('message', 'Banned ' || target_profile.username || ' ' || coalesce(p_duration::text || ' ' || p_unit, 'forever'));
  elsif p_action = 'give_points' then
    if p_duration is null or p_duration < 1 or p_duration > 1000000000 then raise exception 'Points must be between 1 and 1000000000'; end if;
    update public.profiles set hangin_points = coalesce(hangin_points, 0) + p_duration where id = target_profile.id;
    return jsonb_build_object('message', 'Added ' || p_duration || ' points to ' || target_profile.username);
  elsif p_action = 'mute_user' then
    if p_unit not in ('minute', 'week', 'month') or p_duration is null or p_duration < 1 or p_duration > 525600 then raise exception 'Choose minute, week, or month and enter a valid duration'; end if;
    interval_value := case when p_unit = 'minute' then make_interval(mins => p_duration) when p_unit = 'week' then make_interval(days => p_duration * 7) else make_interval(months => p_duration) end;
    until_at := now() + interval_value;
    update public.profiles set chat_muted_until = until_at where id = target_profile.id;
    return jsonb_build_object('message', 'Muted ' || target_profile.username || ' until ' || until_at::text);
  elsif p_action = 'mute_all' then
    if p_unit not in ('minute', 'week', 'month') or p_duration is null or p_duration < 1 or p_duration > 525600 then raise exception 'Choose minute, week, or month and enter a valid duration'; end if;
    interval_value := case when p_unit = 'minute' then make_interval(mins => p_duration) when p_unit = 'week' then make_interval(days => p_duration * 7) else make_interval(months => p_duration) end;
    until_at := now() + interval_value;
    update public.profiles set chat_muted_until = until_at where role not in ('Admin', 'Owner') or role is null;
    return jsonb_build_object('message', 'Muted all non-site-admin accounts until ' || until_at::text);
  elsif p_action = 'make_admin' then
    update public.profiles set role = 'Admin' where id = target_profile.id and role <> 'Owner';
    if not found then raise exception 'Cannot change the website owner account'; end if;
    return jsonb_build_object('message', target_profile.username || ' is now a website admin');
  elsif p_action = 'remove_admin' then
    update public.profiles set role = 'Member' where id = target_profile.id and role = 'Admin';
    if not found then raise exception 'That user is not a website admin'; end if;
    return jsonb_build_object('message', 'Removed website admin access from ' || target_profile.username);
  elsif p_action = 'previous_usernames' then
    select coalesce(jsonb_agg(jsonb_build_object('username', username, 'changed_at', changed_at) order by changed_at desc), '[]'::jsonb)
      into result from public.site_username_history where user_id = target_profile.id;
    return jsonb_build_object('username', target_profile.username, 'history', result);
  elsif p_action = 'whois' then
    select jsonb_build_object(
      'id', target_profile.id, 'username', target_profile.username, 'display_name', target_profile.full_name,
      'role', target_profile.role, 'avatar_url', target_profile.avatar_url, 'created_at', target_profile.created_at,
      'servers', coalesce((select jsonb_agg(jsonb_build_object('id', h.id, 'name', h.name, 'role', hm.role)) from public.hang_members hm join public.hangs h on h.id = hm.hang_id where hm.user_id = target_profile.id), '[]'::jsonb),
      'previous_usernames', coalesce((select jsonb_agg(jsonb_build_object('username', uh.username, 'changed_at', uh.changed_at) order by uh.changed_at desc) from public.site_username_history uh where uh.user_id = target_profile.id), '[]'::jsonb)
    ) into result;
    return result;
  elsif p_action = 'change_avatar' then
    if nullif(trim(p_value), '') is null or p_value !~ '^https?://' then raise exception 'Enter a valid avatar image URL'; end if;
    update public.profiles set avatar_url = trim(p_value) where id = target_profile.id;
    return jsonb_build_object('message', 'Changed avatar for ' || target_profile.username);
  elsif p_action = 'change_nickname' then
    if nullif(trim(p_value), '') is null or length(trim(p_value)) > 64 then raise exception 'Display name must contain 1 to 64 characters'; end if;
    update public.profiles set full_name = trim(p_value) where id = target_profile.id;
    return jsonb_build_object('message', 'Changed display name for ' || target_profile.username);
  elsif p_action = 'kick_voice' then
    delete from public.site_voice_kicks where created_at < now() - interval '2 days';
    insert into public.site_voice_kicks (target_user_id, created_by) values (target_profile.id, auth.uid());
    return jsonb_build_object('message', 'Voice disconnect sent for ' || target_profile.username);
  elsif p_action = 'delete_bot' then
    delete from public.hang_bots where lower(username) = lower(trim(p_target));
    if not found then raise exception 'Bot not found: %', p_target; end if;
    return jsonb_build_object('message', 'Deleted bot @' || p_target);
  elsif p_action = 'delete_server' then
    delete from public.hangs where id = trim(p_server_id);
    if not found then raise exception 'Server ID not found: %', p_server_id; end if;
    return jsonb_build_object('message', 'Deleted server ' || p_server_id);
  else
    raise exception 'Unsupported site admin command';
  end if;
end $$;

revoke all on function public.site_admin_list_servers() from public;
revoke all on function public.site_admin_execute_command(text, text, text, integer, text, text) from public;
grant execute on function public.site_admin_list_servers() to authenticated;
grant execute on function public.site_admin_execute_command(text, text, text, integer, text, text) to authenticated;
notify pgrst, 'reload schema';
