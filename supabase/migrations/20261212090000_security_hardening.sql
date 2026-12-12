-- Security hardening for account roles, server ownership, chat messages and reports.

-- Remove legacy permissive policies on the security-critical tables before installing
-- explicit authenticated policies. RLS is additive, so leaving one permissive policy
-- behind would keep the vulnerability open.
do $$
declare p record;
begin
  for p in select schemaname, tablename, policyname from pg_policies
    where schemaname='public' and tablename in ('profiles','messages','hangs','classified_reports','hang_invites')
  loop
    execute format('drop policy if exists %I on %I.%I',p.policyname,p.schemaname,p.tablename);
  end loop;
end $$;

alter table public.profiles enable row level security;
alter table public.messages enable row level security;
alter table public.hangs enable row level security;
alter table public.classified_reports enable row level security;
alter table public.hang_invites enable row level security;

create or replace function public.is_website_admin()
returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.profiles p where p.id=auth.uid() and lower(btrim(coalesce(p.role::text,''))) in ('admin','owner'))
$$;
revoke all on function public.is_website_admin() from public,anon;
grant execute on function public.is_website_admin() to authenticated;

create policy profiles_authenticated_read on public.profiles for select to authenticated using (true);
create policy profiles_insert_self on public.profiles for insert to authenticated with check (id=auth.uid());
create policy profiles_update_self on public.profiles for update to authenticated using (id=auth.uid()) with check (id=auth.uid());
create policy profiles_admin_penalty_update on public.profiles for update to authenticated
  using (public.is_website_admin()) with check (public.is_website_admin());

create or replace function public.guard_profile_privileged_columns()
returns trigger language plpgsql security definer set search_path=public as $$
declare actor_role text; trusted boolean := coalesce(current_setting('app.profile_privileged_write',true),'')='on';
begin
  if trusted then return new; end if;
  if tg_op='INSERT' then
    -- Neither signup metadata nor a direct PostgREST insert can create a privileged account.
    new.role := 'Member';
    new.is_verified := false;
    new.is_permanently_banned := false;
    new.banned_until := null;
    new.chat_muted_until := null;
    new.media_muted_until := null;
    new.violations := '[]'::jsonb;
    new.hangin_points := 0;
    new.stars_count := 10;
    return new;
  end if;
  select lower(btrim(coalesce(p.role::text,''))) into actor_role from public.profiles p where p.id=auth.uid();
  if old.role is distinct from new.role or old.is_verified is distinct from new.is_verified
    or old.verification_badge_color is distinct from new.verification_badge_color then
    if coalesce(actor_role,'') <> 'owner' then raise exception 'Only the website owner may change account roles or verification'; end if;
  end if;
  if old.banned_until is distinct from new.banned_until or old.chat_muted_until is distinct from new.chat_muted_until
    or old.media_muted_until is distinct from new.media_muted_until or old.is_permanently_banned is distinct from new.is_permanently_banned
    or old.violations is distinct from new.violations then
    if coalesce(actor_role,'') not in ('admin','owner') then raise exception 'Only website moderators may change account penalties'; end if;
  end if;
  if new.hangin_points > old.hangin_points and coalesce(actor_role,'') <> 'owner' then
    raise exception 'Points may only be granted by trusted server operations';
  end if;
  if old.stars_count is distinct from new.stars_count and coalesce(actor_role,'') <> 'owner' then
    raise exception 'Stars may only be changed by the website owner';
  end if;
  return new;
end $$;
drop trigger if exists guard_profile_privileged_columns on public.profiles;
create trigger guard_profile_privileged_columns before insert or update on public.profiles
for each row execute function public.guard_profile_privileged_columns();

-- Create a normal Member profile even when email confirmation means the client has no session yet.
create or replace function public.create_member_profile_for_auth_user()
returns trigger language plpgsql security definer set search_path=public,auth as $$
declare base_name text; safe_name text;
begin
  base_name:=nullif(btrim(coalesce(new.raw_user_meta_data->>'username','')),'');
  if base_name is null then base_name:=coalesce(nullif(split_part(coalesce(new.email,''),'@',1),''),'user'); end if;
  safe_name:=left(base_name,40);
  if exists(select 1 from public.profiles p where lower(p.username)=lower(safe_name)) then
    safe_name:=left(base_name,31)||'_'||substr(replace(new.id::text,'-',''),1,8);
  end if;
  insert into public.profiles(id,username,full_name,role,avatar_url,stars_count)
  values(
    new.id,
    safe_name,
    safe_name,
    'Member',
    coalesce(nullif(new.raw_user_meta_data->>'avatar_url',''),'hangin-icon.png'),
    10
  )
  on conflict(id) do nothing;
  return new;
end $$;
drop trigger if exists create_member_profile_after_signup on auth.users;
create trigger create_member_profile_after_signup after insert on auth.users
for each row execute function public.create_member_profile_for_auth_user();
revoke all on function public.create_member_profile_for_auth_user() from public,anon,authenticated;
update public.profiles set full_name=username
where (full_name is null or btrim(full_name)='') and username is not null;

-- Existing server message rewards are trusted and mark their protected point increment.
create or replace function public.award_hang_message_points()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.user_id is null then return new; end if;
  perform set_config('app.profile_privileged_write','on',true);
  update public.profiles set hangin_message_count=coalesce(hangin_message_count,0)+1,
    hangin_points=coalesce(hangin_points,0)+case when mod(coalesce(hangin_message_count,0)+1,100)=0 then 10 else 0 end
  where id=new.user_id;
  perform set_config('app.profile_privileged_write','off',true);
  return new;
end $$;

create policy hangs_authenticated_read on public.hangs for select to authenticated using (true);
create policy hangs_owner_insert on public.hangs for insert to authenticated with check (owner_id=auth.uid());
create policy hangs_manager_update on public.hangs for update to authenticated
  using (owner_id=auth.uid() or public.can_manage_hang(id,'MANAGE_SERVER'))
  with check (owner_id=auth.uid() or public.can_manage_hang(id,'MANAGE_SERVER'));
create policy hangs_owner_delete on public.hangs for delete to authenticated using (owner_id=auth.uid());

create or replace function public.guard_hang_ownership_and_badges()
returns trigger language plpgsql security definer set search_path=public as $$
declare site_role text;
begin
  if tg_op='INSERT' then
    if new.owner_id is distinct from auth.uid() then raise exception 'A server must be created by its owner'; end if;
    select lower(btrim(coalesce(p.role::text,''))) into site_role from public.profiles p where p.id=auth.uid();
    if coalesce(site_role,'') <> 'owner' then
      new.is_verified := false;
      new.is_official := false;
    end if;
    return new;
  end if;
  if old.owner_id is distinct from new.owner_id and old.owner_id is distinct from auth.uid() then
    raise exception 'Only the current server owner can transfer ownership';
  end if;
  if old.is_verified is distinct from new.is_verified or old.is_official is distinct from new.is_official then
    select lower(btrim(coalesce(p.role::text,''))) into site_role from public.profiles p where p.id=auth.uid();
    if coalesce(site_role,'') <> 'owner' then raise exception 'Only the website owner may set official or verified server badges'; end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_hang_ownership_and_badges on public.hangs;
create trigger guard_hang_ownership_and_badges before insert or update on public.hangs
for each row execute function public.guard_hang_ownership_and_badges();

create policy messages_member_read on public.messages for select to authenticated using (
  exists(select 1 from public.hangs h where h.id=messages.hang_id and h.owner_id=auth.uid())
  or exists(select 1 from public.hang_members hm where hm.hang_id=messages.hang_id and hm.user_id=auth.uid()
    and exists(select 1 from public.channels c where c.id=messages.channel_id and c.hang_id=messages.hang_id
      and (coalesce(jsonb_array_length(c.allowed_roles),0)=0 or c.allowed_roles ? hm.role
        or public.can_manage_hang(messages.hang_id,'MANAGE_CHANNELS'))))
);
create policy messages_member_insert on public.messages for insert to authenticated with check (
  user_id=auth.uid() and bot_id is null and public.can_manage_hang(hang_id,'SEND_MESSAGES')
  and (exists(select 1 from public.hangs h where h.id=messages.hang_id and h.owner_id=auth.uid())
    or exists(select 1 from public.hang_members hm where hm.hang_id=messages.hang_id and hm.user_id=auth.uid()
      and exists(select 1 from public.channels c where c.id=messages.channel_id and c.hang_id=messages.hang_id
        and (coalesce(jsonb_array_length(c.allowed_roles),0)=0 or c.allowed_roles ? hm.role
          or public.can_manage_hang(messages.hang_id,'MANAGE_CHANNELS')))))
);
create policy messages_author_or_moderator_update on public.messages for update to authenticated
  using (user_id=auth.uid() or public.can_manage_hang(hang_id,'MANAGE_MESSAGES'))
  with check (user_id=auth.uid() or public.can_manage_hang(hang_id,'MANAGE_MESSAGES'));
create policy messages_author_or_moderator_delete on public.messages for delete to authenticated
  using (user_id=auth.uid() or public.can_manage_hang(hang_id,'MANAGE_MESSAGES'));

create or replace function public.guard_hang_message_identity()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if tg_op='INSERT' then
    -- Bot messages are only inserted by existing privileged database routines; the
    -- messages_member_insert policy rejects direct client inserts with a bot_id.
    if new.bot_id is not null then new.created_at:=now(); new.is_pinned:=false; return new; end if;
    if new.user_id is distinct from auth.uid() then raise exception 'Messages must be sent by the signed-in user'; end if;
    new.created_at:=now();
    new.is_pinned:=false;
    return new;
  end if;
  if old.id is distinct from new.id or old.user_id is distinct from new.user_id
    or old.hang_id is distinct from new.hang_id or old.channel_id is distinct from new.channel_id
    or old.bot_id is distinct from new.bot_id then raise exception 'A message cannot be moved or reassigned'; end if;
  if old.is_pinned is distinct from new.is_pinned and not public.can_manage_hang(old.hang_id,'MANAGE_MESSAGES') then
    raise exception 'You cannot pin or unpin messages';
  end if;
  return new;
end $$;
drop trigger if exists a_guard_hang_message_identity on public.messages;
create trigger a_guard_hang_message_identity before insert or update on public.messages
for each row execute function public.guard_hang_message_identity();

-- Reactions use a narrow RPC so a reaction cannot be abused to edit message content.
create or replace function public.toggle_hang_message_reaction(p_message_id uuid,p_emoji text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare message_row public.messages; old_reactions jsonb; users jsonb; next_users jsonb;
begin
  if auth.uid() is null or p_emoji is null or length(p_emoji)>128 then raise exception 'Invalid reaction'; end if;
  select * into message_row from public.messages where id=p_message_id for update;
  if not found then raise exception 'Message not found'; end if;
  if not public.can_manage_hang(message_row.hang_id,'ADD_REACTIONS') then raise exception 'You cannot react in this server'; end if;
  if not exists(select 1 from public.hang_members hm where hm.hang_id=message_row.hang_id and hm.user_id=auth.uid())
    and not exists(select 1 from public.hangs h where h.id=message_row.hang_id and h.owner_id=auth.uid()) then raise exception 'Server membership required'; end if;
  old_reactions:=coalesce(message_row.reactions,'{}'::jsonb);
  users:=coalesce(old_reactions->p_emoji,'[]'::jsonb);
  if users ? auth.uid()::text then
    select coalesce(jsonb_agg(value),'[]'::jsonb) into next_users from jsonb_array_elements(users) item(value) where value<>to_jsonb(auth.uid()::text);
  else
    next_users:=users||jsonb_build_array(auth.uid()::text);
  end if;
  if jsonb_array_length(next_users)=0 then old_reactions:=old_reactions-p_emoji;
  else old_reactions:=jsonb_set(old_reactions,array[p_emoji],next_users,true); end if;
  update public.messages set reactions=old_reactions where id=p_message_id;
  return old_reactions;
end $$;
revoke all on function public.toggle_hang_message_reaction(uuid,text) from public,anon;
grant execute on function public.toggle_hang_message_reaction(uuid,text) to authenticated;

alter table public.messages add column if not exists edited_at timestamptz;
create or replace function public.set_hang_message_edited_at()
returns trigger language plpgsql set search_path=public as $$
begin
  if old.content is distinct from new.content then new.edited_at:=now(); end if;
  return new;
end $$;
drop trigger if exists set_hang_message_edited_at on public.messages;
create trigger set_hang_message_edited_at before update of content on public.messages
for each row execute function public.set_hang_message_edited_at();

-- Slow mode is enforced on every database insert, not just in the React client.
create or replace function public.enforce_hang_slowmode()
returns trigger language plpgsql security definer set search_path=public as $$
declare delay_seconds integer; previous_at timestamptz;
begin
  if new.bot_id is not null or auth.uid() is null then return new; end if;
  new.created_at:=now();
  select coalesce(c.slowmode_seconds,0) into delay_seconds from public.channels c where c.id=new.channel_id and c.hang_id=new.hang_id;
  if delay_seconds is null or delay_seconds<=0 or public.can_manage_hang(new.hang_id,'MANAGE_MESSAGES') then return new; end if;
  select m.created_at into previous_at from public.messages m where m.hang_id=new.hang_id and m.channel_id=new.channel_id and m.user_id=auth.uid() order by m.created_at desc limit 1;
  if previous_at is not null and previous_at+make_interval(secs=>delay_seconds)>now() then
    raise exception 'Slow mode is active. Wait % seconds.',ceil(extract(epoch from (previous_at+make_interval(secs=>delay_seconds)-now())))::integer;
  end if;
  return new;
end $$;
drop trigger if exists enforce_hang_slowmode on public.messages;
create trigger enforce_hang_slowmode before insert on public.messages for each row execute function public.enforce_hang_slowmode();

create policy classified_reports_admin_read on public.classified_reports for select to authenticated
  using (public.is_website_admin());
create policy classified_reports_user_insert on public.classified_reports for insert to authenticated with check (reporter_id=auth.uid());
create policy classified_reports_admin_update on public.classified_reports for update to authenticated
  using (public.is_website_admin()) with check (public.is_website_admin());
create policy classified_reports_admin_delete on public.classified_reports for delete to authenticated
  using (public.is_website_admin());

-- Invite codes are looked up via a narrow resolver instead of exposing the full invite table.
create policy hang_invites_manager_read on public.hang_invites for select to authenticated
  using (public.can_manage_hang(hang_id,'CREATE_INVITE'));
create policy hang_invites_manager_insert on public.hang_invites for insert to authenticated
  with check (created_by=auth.uid() and public.can_manage_hang(hang_id,'CREATE_INVITE'));
create policy hang_invites_manager_delete on public.hang_invites for delete to authenticated
  using (public.can_manage_hang(hang_id,'CREATE_INVITE'));

create or replace function public.resolve_hang_invite(p_code text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare hang_row public.hangs; invite_row public.hang_invites; code_value text:=lower(trim(p_code));
begin
  if code_value is null or length(code_value)>128 then raise exception 'Invalid invite'; end if;
  select * into invite_row from public.hang_invites i where lower(i.code)=code_value limit 1;
  if found then
    if invite_row.expires_at is not null and invite_row.expires_at<=now() then raise exception 'This invite has expired'; end if;
    if invite_row.max_uses is not null and invite_row.use_count>=invite_row.max_uses then raise exception 'This invite has reached its use limit'; end if;
    select * into hang_row from public.hangs h where h.id=invite_row.hang_id;
  else
    select * into hang_row from public.hangs h where lower(h.invite_code)=code_value or lower(h.custom_invite_code)=code_value limit 1;
  end if;
  if hang_row.id is null then raise exception 'Invalid invite'; end if;
  return jsonb_build_object('id',hang_row.id,'name',hang_row.name,'icon',hang_row.icon,'icon_url',hang_row.icon_url,
    'banner_url',hang_row.banner_url,'description',hang_row.description,'is_private',hang_row.is_private,
    'is_verified',hang_row.is_verified,'settings',hang_row.settings,'member_count',(select count(*) from public.hang_members hm where hm.hang_id=hang_row.id),
    'rules_text',(select string_agg(rule_messages.content,E'\n\n' order by rule_messages.created_at) from (
      select m.content,m.created_at from public.channels c join public.messages m on m.channel_id=c.id and m.hang_id=c.hang_id
      where c.hang_id=hang_row.id and c.type='rules' order by m.created_at asc limit 8
    ) rule_messages),
    'invite_id',invite_row.id);
end $$;

create or replace function public.redeem_hang_invite(p_code text,p_rules_acknowledged boolean default false)
returns text language plpgsql security definer set search_path=public,auth as $$
declare actor uuid:=auth.uid(); hang_row public.hangs; invite_row public.hang_invites; code_value text:=lower(trim(p_code));
  rules_required boolean; already_member boolean;
begin
  if actor is null then raise exception 'Sign in to join this server'; end if;
  select * into invite_row from public.hang_invites i where lower(i.code)=code_value for update;
  if found then
    if invite_row.expires_at is not null and invite_row.expires_at<=now() then raise exception 'This invite has expired'; end if;
    if invite_row.max_uses is not null and invite_row.use_count>=invite_row.max_uses then raise exception 'This invite has reached its use limit'; end if;
    select * into hang_row from public.hangs h where h.id=invite_row.hang_id for update;
  else
    select * into hang_row from public.hangs h where lower(h.invite_code)=code_value or lower(h.custom_invite_code)=code_value limit 1 for update;
  end if;
  if hang_row.id is null then raise exception 'Invalid invite'; end if;
  if exists(select 1 from public.hang_bans b where b.hang_id=hang_row.id and b.user_id=actor) then raise exception 'You are banned from this server'; end if;
  if hang_row.settings->>'verification_level'='verified' and not exists(select 1 from auth.users u where u.id=actor and u.email_confirmed_at is not null) then raise exception 'Verify your email before joining'; end if;
  if hang_row.settings->>'verification_level'='established' and exists(select 1 from auth.users u where u.id=actor and u.created_at>now()-interval '7 days') then raise exception 'Your account must be at least 7 days old'; end if;
  rules_required:=coalesce((hang_row.settings->>'require_rules_acknowledgement')::boolean,false);
  if rules_required and not coalesce(p_rules_acknowledged,false) then raise exception 'Acknowledge the server rules to join'; end if;
  select exists(select 1 from public.hang_members hm where hm.hang_id=hang_row.id and hm.user_id=actor) into already_member;
  if not already_member then
    insert into public.hang_members(hang_id,user_id,role) values(hang_row.id,actor,'Member') on conflict do nothing;
    if invite_row.id is not null then update public.hang_invites set use_count=use_count+1 where id=invite_row.id; end if;
  end if;
  return hang_row.id;
end $$;
revoke all on function public.resolve_hang_invite(text) from public;
revoke all on function public.redeem_hang_invite(text,boolean) from public,anon;
grant execute on function public.resolve_hang_invite(text) to anon,authenticated;
grant execute on function public.redeem_hang_invite(text,boolean) to authenticated;

-- Keep Telegram as a media transport, not an unlimited anonymous file host.
create table if not exists public.telegram_media_daily_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_day date not null default (now() at time zone 'utc')::date,
  upload_count integer not null default 0,
  uploaded_bytes bigint not null default 0,
  primary key(user_id,usage_day)
);
alter table public.telegram_media_daily_usage enable row level security;
revoke all on public.telegram_media_daily_usage from public,anon,authenticated;
create or replace function public.telegram_media_reserve_upload(p_bytes bigint)
returns void language plpgsql security definer set search_path=public,auth as $$
declare actor uuid:=auth.uid(); day_value date:=(now() at time zone 'utc')::date;
begin
  if actor is null then raise exception 'Sign in before uploading media'; end if;
  if p_bytes is null or p_bytes<1 or p_bytes>20971520 then raise exception 'Media must be 1 byte to 20 MB'; end if;
  insert into public.telegram_media_daily_usage(user_id,usage_day,upload_count,uploaded_bytes)
    values(actor,day_value,1,p_bytes)
  on conflict(user_id,usage_day) do update
    set upload_count=public.telegram_media_daily_usage.upload_count+1,
        uploaded_bytes=public.telegram_media_daily_usage.uploaded_bytes+excluded.uploaded_bytes
    where public.telegram_media_daily_usage.upload_count<30
      and public.telegram_media_daily_usage.uploaded_bytes+excluded.uploaded_bytes<=104857600;
  if not found then raise exception 'Daily upload limit reached (30 files or 100 MB)'; end if;
end $$;
revoke all on function public.telegram_media_reserve_upload(bigint) from public,anon;
grant execute on function public.telegram_media_reserve_upload(bigint) to authenticated;

notify pgrst,'reload schema';
