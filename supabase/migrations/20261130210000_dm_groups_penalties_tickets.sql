create table if not exists public.dm_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 80),
  avatar_url text,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.dm_group_members (
  group_id uuid not null references public.dm_groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table if not exists public.dm_group_messages (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.dm_groups(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (length(trim(content)) between 1 and 6000),
  created_at timestamptz not null default now()
);

create index if not exists dm_group_members_user_idx on public.dm_group_members(user_id, group_id);
create index if not exists dm_group_messages_order_idx on public.dm_group_messages(group_id, created_at);

grant select, insert, update, delete on public.dm_groups to authenticated;
grant select, insert, delete on public.dm_group_members to authenticated;
grant select, insert, delete on public.dm_group_messages to authenticated;

create or replace function public.dm_group_is_member(p_group_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.dm_group_members m where m.group_id = p_group_id and m.user_id = auth.uid());
$$;
revoke all on function public.dm_group_is_member(uuid) from public, anon;
grant execute on function public.dm_group_is_member(uuid) to authenticated;

alter table public.dm_groups enable row level security;
alter table public.dm_group_members enable row level security;
alter table public.dm_group_messages enable row level security;

drop policy if exists dm_groups_member_read on public.dm_groups;
create policy dm_groups_member_read on public.dm_groups for select to authenticated
  using (owner_id = auth.uid() or public.dm_group_is_member(id));
drop policy if exists dm_groups_owner_insert on public.dm_groups;
create policy dm_groups_owner_insert on public.dm_groups for insert to authenticated
  with check (owner_id = auth.uid());
drop policy if exists dm_groups_owner_update on public.dm_groups;
create policy dm_groups_owner_update on public.dm_groups for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists dm_groups_owner_delete on public.dm_groups;
create policy dm_groups_owner_delete on public.dm_groups for delete to authenticated using (owner_id = auth.uid());

drop policy if exists dm_group_members_read on public.dm_group_members;
create policy dm_group_members_read on public.dm_group_members for select to authenticated
  using (user_id = auth.uid() or public.dm_group_is_member(group_id));
drop policy if exists dm_group_members_owner_add on public.dm_group_members;
create policy dm_group_members_owner_add on public.dm_group_members for insert to authenticated
  with check (
    (user_id = auth.uid() and role = 'owner' and exists (select 1 from public.dm_groups g where g.id = group_id and g.owner_id = auth.uid()))
    or (role = 'member' and exists (select 1 from public.dm_groups g where g.id = group_id and g.owner_id = auth.uid()))
  );
drop policy if exists dm_group_members_owner_remove on public.dm_group_members;
create policy dm_group_members_owner_remove on public.dm_group_members for delete to authenticated
  using (user_id = auth.uid() or exists (select 1 from public.dm_groups g where g.id = group_id and g.owner_id = auth.uid()));

drop policy if exists dm_group_messages_member_read on public.dm_group_messages;
create policy dm_group_messages_member_read on public.dm_group_messages for select to authenticated
  using (exists (select 1 from public.dm_group_members m where m.group_id = dm_group_messages.group_id and m.user_id = auth.uid()));
drop policy if exists dm_group_messages_member_send on public.dm_group_messages;
create policy dm_group_messages_member_send on public.dm_group_messages for insert to authenticated
  with check (sender_id = auth.uid() and exists (select 1 from public.dm_group_members m where m.group_id = dm_group_messages.group_id and m.user_id = auth.uid()));
drop policy if exists dm_group_messages_sender_delete on public.dm_group_messages;
create policy dm_group_messages_sender_delete on public.dm_group_messages for delete to authenticated
  using (sender_id = auth.uid() or exists (select 1 from public.dm_groups g where g.id = group_id and g.owner_id = auth.uid()));

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'dm_group_messages') then
      alter publication supabase_realtime add table public.dm_group_messages;
    end if;
  end if;
end $$;

-- Permit targeted moderation notices in the existing notification inbox.
alter table public.site_notifications drop constraint if exists site_notifications_kind_check;
alter table public.site_notifications add constraint site_notifications_kind_check
  check (kind in ('mention', 'direct_message', 'friend_request', 'friend_accepted', 'best_friend', 'penalty'));

alter table public.profiles add column if not exists violations jsonb not null default '[]'::jsonb;

drop function if exists public.admin_apply_penalty(uuid, uuid, text, integer);
create or replace function public.admin_apply_penalty(
  p_report_id uuid,
  p_user_id uuid,
  p_penalty_type text,
  p_duration_hours integer default 24,
  p_admin_message text default ''
)
returns void language plpgsql security definer set search_path = public as $$
declare
  report_reason text;
  admin_name text;
  expiry timestamptz;
  penalty_label text;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role in ('Admin', 'Owner')) then
    raise exception 'Only an application admin can apply penalties';
  end if;
  if p_penalty_type not in ('chat_mute', 'media_mute', 'temp_ban', 'perm_ban') then
    raise exception 'Invalid penalty type';
  end if;
  if p_penalty_type <> 'perm_ban' and (p_duration_hours is null or p_duration_hours < 1 or p_duration_hours > 8760) then
    raise exception 'Duration must be between 1 and 8760 hours';
  end if;

  select reason into report_reason from public.classified_reports where id = p_report_id and reported_user_id = p_user_id;
  if not found then raise exception 'Report not found for this user'; end if;
  select coalesce(nullif(full_name, ''), username, 'HangIn moderation') into admin_name from public.profiles where id = auth.uid();
  expiry := case when p_penalty_type = 'perm_ban' then null else now() + make_interval(hours => p_duration_hours) end;
  penalty_label := case p_penalty_type when 'chat_mute' then 'Chat mute' when 'media_mute' then 'Media mute' when 'temp_ban' then 'Temporary ban' else 'Permanent ban' end;

  update public.profiles set
    chat_muted_until = case when p_penalty_type = 'chat_mute' then expiry else chat_muted_until end,
    media_muted_until = case when p_penalty_type = 'media_mute' then expiry else media_muted_until end,
    banned_until = case when p_penalty_type = 'temp_ban' then expiry else banned_until end,
    is_permanently_banned = case when p_penalty_type = 'perm_ban' then true else is_permanently_banned end,
    violations = coalesce(violations, '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
      'type', p_penalty_type, 'reason', coalesce(report_reason, 'Policy violation'),
      'admin_message', coalesce(nullif(trim(p_admin_message), ''), 'No additional message'),
      'admin', admin_name, 'expires_at', expiry, 'created_at', now()
    ))
  where id = p_user_id;

  update public.classified_reports set status = 'resolved' where id = p_report_id;
  insert into public.site_notifications (user_id, actor_id, kind, title, body, href, metadata)
  values (p_user_id, auth.uid(), 'penalty', 'A moderation action was applied to your account',
    penalty_label || case when expiry is null then ' (permanent).' else ' until ' || expiry::text || '.' end,
    '/profile', jsonb_build_object('penalty_type', p_penalty_type, 'reason', coalesce(report_reason, 'Policy violation'),
      'admin_message', coalesce(nullif(trim(p_admin_message), ''), 'No additional message'), 'admin_name', admin_name, 'expires_at', expiry));
end;
$$;
revoke all on function public.admin_apply_penalty(uuid, uuid, text, integer, text) from public, anon;
grant execute on function public.admin_apply_penalty(uuid, uuid, text, integer, text) to authenticated;

-- Ticket commands run in the one configured command channel. !ticket opens a role-restricted room;
-- !close-ticket removes that room and all of its messages.
create or replace function public.hang_bot_process_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  install_row public.hang_bot_installs;
  block jsonb;
  word text;
  command_name text;
  target_name text;
  target_id uuid;
  hours integer;
  assigned_role text;
  ticket_channel_id public.channels.id%type;
  opener_role text;
  allowed_role_names jsonb;
  ticket_name text;
begin
  if new.bot_id is not null then return new; end if;
  if exists (select 1 from public.hang_mutes m where m.hang_id = new.hang_id and m.user_id = new.user_id and m.muted_until > now()) then
    raise exception 'You are muted in this server until %', (select m.muted_until from public.hang_mutes m where m.hang_id = new.hang_id and m.user_id = new.user_id and m.muted_until > now());
  end if;

  for install_row in select * from public.hang_bot_installs where hang_id = new.hang_id and enabled loop
    for block in select value from jsonb_array_elements(coalesce(install_row.config->'blocks', '[]'::jsonb)) as blocks(value)
      where value->>'type' = 'blocked_words' and coalesce((value->>'enabled')::boolean, true) loop
      for word in select jsonb_array_elements_text(coalesce(block->'words', '[]'::jsonb)) loop
        if length(trim(word)) > 0 and position(lower(trim(word)) in lower(coalesce(new.content, ''))) > 0 then raise exception 'This message contains a word blocked by a server bot.'; end if;
      end loop;
    end loop;

    for block in select value from jsonb_array_elements(coalesce(install_row.config->'blocks', '[]'::jsonb)) as blocks(value)
      where value->>'type' in ('commands', 'ticket') and coalesce((value->>'enabled')::boolean, true) loop
      command_name := lower(split_part(coalesce(new.content, ''), ' ', 1));
      if nullif(block->>'channel_id', '') is null then continue; end if;
      if block->>'channel_id' <> new.channel_id::text
        and not (command_name = '!close-ticket' and coalesce((block->>'ticket')::boolean, false)
          and exists (select 1 from public.channels c where c.id = new.channel_id and c.hang_id = new.hang_id and c.category = coalesce(nullif(block->>'ticket_category', ''), 'Tickets'))) then continue; end if;
      target_name := regexp_replace(split_part(coalesce(new.content, ''), ' ', 2), '^@', '');
      if command_name = '!close-ticket' and coalesce((block->>'ticket')::boolean, false) then
        if exists (select 1 from public.channels c
          where c.id = new.channel_id and c.hang_id = new.hang_id
            and c.category = coalesce(nullif(block->>'ticket_category', ''), 'Tickets')
            and (c.name = 'ticket-' || left(replace(new.user_id::text, '-', ''), 12)
              or exists (select 1 from public.hangs h where h.id = new.hang_id and h.owner_id = new.user_id)
              or public.can_manage_hang(new.hang_id, 'MANAGE_CHANNELS'))) then
          delete from public.channels where id = new.channel_id and hang_id = new.hang_id;
          return null;
        end if;
      elsif command_name = '!ticket' and coalesce((block->>'ticket')::boolean, false) then
        select hm.role into opener_role from public.hang_members hm where hm.hang_id = new.hang_id and hm.user_id = new.user_id;
        select coalesce(jsonb_agg(distinct role_name), '[]'::jsonb) into allowed_role_names
          from (select jsonb_array_elements_text(coalesce(block->'ticket_roles', '[]'::jsonb)) as role_name union select opener_role) configured_roles
          where role_name is not null and (role_name = opener_role or exists (select 1 from public.hang_roles r where r.hang_id = new.hang_id and r.name = role_name));
        ticket_name := 'ticket-' || left(replace(new.user_id::text, '-', ''), 12);
        if not exists (select 1 from public.channels c where c.hang_id = new.hang_id and c.name = ticket_name and c.category = coalesce(nullif(block->>'ticket_category', ''), 'Tickets')) then
          insert into public.channels (hang_id, name, type, category, allowed_roles)
          values (new.hang_id, ticket_name, 'text', coalesce(nullif(block->>'ticket_category', ''), 'Tickets'), allowed_role_names)
          returning id into ticket_channel_id;
          if ticket_channel_id is not null then
            insert into public.messages (hang_id, channel_id, user_id, content, bot_id)
            values (new.hang_id, ticket_channel_id, new.user_id, 'Ticket opened. A support member can assist here. Use !close-ticket to close it.', install_row.bot_id);
          end if;
        end if;
      elsif target_name <> '' then
        select p.id into target_id from public.profiles p where lower(p.username) = lower(target_name) or lower(p.full_name) = lower(target_name) limit 1;
        if target_id is null or target_id = new.user_id or exists (select 1 from public.hangs h where h.id = new.hang_id and h.owner_id = target_id) then continue; end if;
        if command_name = '!ban' and block->>'type' = 'commands' and coalesce((block->>'ban')::boolean, true) and public.can_manage_hang(new.hang_id, 'BAN_MEMBERS') then
          insert into public.hang_bans (hang_id, user_id, banned_by, reason) values (new.hang_id, target_id, new.user_id, 'Banned by server bot command') on conflict (hang_id, user_id) do nothing;
          delete from public.hang_members where hang_id = new.hang_id and user_id = target_id;
        elsif command_name = '!mute' and block->>'type' = 'commands' and coalesce((block->>'mute')::boolean, true) and public.can_manage_hang(new.hang_id, 'TIMEOUT_MEMBERS') then
          begin hours := greatest(1, least(720, split_part(coalesce(new.content, ''), ' ', 3)::integer)); exception when others then hours := 1; end;
          insert into public.hang_mutes (hang_id, user_id, muted_by, reason, muted_until) values (new.hang_id, target_id, new.user_id, 'Muted by server bot command', now() + make_interval(hours => hours))
          on conflict (hang_id, user_id) do update set muted_by = excluded.muted_by, reason = excluded.reason, muted_until = excluded.muted_until, created_at = now();
        elsif command_name = '!role' and block->>'type' = 'commands' and coalesce((block->>'role')::boolean, true) and public.can_manage_hang(new.hang_id, 'MANAGE_ROLES') then
          assigned_role := trim(regexp_replace(coalesce(new.content, ''), '^\S+\s+\S+\s*', ''));
          if exists (select 1 from public.hang_roles r where r.hang_id = new.hang_id and r.name = assigned_role) then update public.hang_members set role = assigned_role where hang_id = new.hang_id and user_id = target_id; end if;
        end if;
      end if;
    end loop;
  end loop;
  return new;
end $$;

notify pgrst, 'reload schema';
