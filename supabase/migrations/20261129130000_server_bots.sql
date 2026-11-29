create table if not exists public.hang_bots (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  display_name text not null,
  avatar_url text,
  banner_url text,
  program jsonb not null default '{"blocks": []}'::jsonb,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.hang_bot_installs (
  id uuid primary key default gen_random_uuid(),
  hang_id text not null references public.hangs(id) on delete cascade,
  bot_id uuid not null references public.hang_bots(id) on delete cascade,
  installed_by uuid not null references public.profiles(id) on delete restrict,
  enabled boolean not null default true,
  config jsonb not null default '{"blocks": []}'::jsonb,
  created_at timestamptz not null default now(),
  unique (hang_id, bot_id)
);

create index if not exists hang_bot_installs_hang_enabled_idx
  on public.hang_bot_installs (hang_id, enabled);

create table if not exists public.hang_mutes (
  hang_id text not null references public.hangs(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  muted_by uuid references public.profiles(id) on delete set null,
  reason text,
  muted_until timestamptz not null,
  created_at timestamptz not null default now(),
  primary key (hang_id, user_id)
);

alter table public.messages
  add column if not exists is_pinned boolean not null default false,
  add column if not exists pinned_at timestamptz,
  add column if not exists pinned_by uuid,
  add column if not exists bot_id uuid references public.hang_bots(id) on delete set null;

create index if not exists messages_bot_id_idx on public.messages (bot_id) where bot_id is not null;
create index if not exists messages_hang_pinned_created_idx
  on public.messages (hang_id, is_pinned, created_at desc)
  where is_pinned = true;

alter table public.hang_bots enable row level security;
alter table public.hang_bot_installs enable row level security;
alter table public.hang_mutes enable row level security;

drop policy if exists hang_bots_authenticated_read on public.hang_bots;
create policy hang_bots_authenticated_read on public.hang_bots for select to authenticated using (true);
drop policy if exists hang_bots_app_owner_insert on public.hang_bots;
create policy hang_bots_app_owner_insert on public.hang_bots for insert to authenticated
  with check (created_by = auth.uid() and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'Owner'));
drop policy if exists hang_bots_app_owner_update on public.hang_bots;
create policy hang_bots_app_owner_update on public.hang_bots for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'Owner'))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'Owner'));
drop policy if exists hang_bots_app_owner_delete on public.hang_bots;
create policy hang_bots_app_owner_delete on public.hang_bots for delete to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'Owner'));

drop policy if exists hang_bot_installs_server_read on public.hang_bot_installs;
create policy hang_bot_installs_server_read on public.hang_bot_installs for select to authenticated
  using (exists (select 1 from public.hang_members hm where hm.hang_id = hang_bot_installs.hang_id and hm.user_id = auth.uid())
    or exists (select 1 from public.hangs h where h.id = hang_bot_installs.hang_id and h.owner_id = auth.uid())
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'Owner'));
drop policy if exists hang_bot_installs_manage_insert on public.hang_bot_installs;
create policy hang_bot_installs_manage_insert on public.hang_bot_installs for insert to authenticated
  with check (installed_by = auth.uid() and public.can_manage_hang(hang_id, 'ADD_BOTS'));
drop policy if exists hang_bot_installs_manage_update on public.hang_bot_installs;
create policy hang_bot_installs_manage_update on public.hang_bot_installs for update to authenticated
  using (public.can_manage_hang(hang_id, 'ADD_BOTS')) with check (public.can_manage_hang(hang_id, 'ADD_BOTS'));
drop policy if exists hang_bot_installs_manage_delete on public.hang_bot_installs;
create policy hang_bot_installs_manage_delete on public.hang_bot_installs for delete to authenticated
  using (public.can_manage_hang(hang_id, 'ADD_BOTS'));

create or replace function public.hang_bot_send_event_message(p_install public.hang_bot_installs, p_block jsonb, p_member_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  target_channel public.channels.id%type;
  template text := coalesce(p_block->>'text', '');
  member_name text;
  server_name text;
begin
  target_channel := nullif(p_block->>'channel_id', '');
  if coalesce((p_block->>'enabled')::boolean, true) is false or target_channel is null then return; end if;
  if not exists (select 1 from public.channels c where c.id = target_channel and c.hang_id = p_install.hang_id and c.type <> 'voice') then return; end if;
  select coalesce(p.full_name, p.username, 'Member') into member_name from public.profiles p where p.id = p_member_id;
  select h.name into server_name from public.hangs h where h.id = p_install.hang_id;
  template := replace(replace(template, '{user}', coalesce(member_name, 'Member')), '{server}', coalesce(server_name, 'Server'));
  insert into public.messages (hang_id, channel_id, user_id, content, bot_id)
  values (p_install.hang_id, target_channel, p_install.installed_by, template, p_install.bot_id);
end $$;

create or replace function public.hang_bot_on_member_join()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  install_row public.hang_bot_installs;
  block jsonb;
  role_name text;
begin
  for install_row in select * from public.hang_bot_installs where hang_id = new.hang_id and enabled loop
    select blocks.value into block from jsonb_array_elements(coalesce(install_row.config->'blocks', '[]'::jsonb)) as blocks(value)
      where blocks.value->>'type' = 'auto_role' and coalesce((blocks.value->>'enabled')::boolean, true) limit 1;
    role_name := block->>'role_name';
    if role_name is not null and exists (select 1 from public.hang_roles r where r.hang_id = new.hang_id and r.name = role_name) then
      update public.hang_members set role = role_name where hang_id = new.hang_id and user_id = new.user_id;
    end if;
    select blocks.value into block from jsonb_array_elements(coalesce(install_row.config->'blocks', '[]'::jsonb)) as blocks(value)
      where blocks.value->>'type' = 'welcome' limit 1;
    if block is not null then perform public.hang_bot_send_event_message(install_row, block, new.user_id); end if;
  end loop;
  return new;
end $$;

create or replace function public.hang_bot_on_member_leave()
returns trigger language plpgsql security definer set search_path = public as $$
declare install_row public.hang_bot_installs; block jsonb;
begin
  for install_row in select * from public.hang_bot_installs where hang_id = old.hang_id and enabled loop
    select blocks.value into block from jsonb_array_elements(coalesce(install_row.config->'blocks', '[]'::jsonb)) as blocks(value)
      where blocks.value->>'type' = 'goodbye' limit 1;
    if block is not null then perform public.hang_bot_send_event_message(install_row, block, old.user_id); end if;
  end loop;
  delete from public.hang_mutes where hang_id = old.hang_id and user_id = old.user_id;
  return old;
end $$;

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
begin
  if new.bot_id is not null then return new; end if;
  if exists (select 1 from public.hang_mutes m where m.hang_id = new.hang_id and m.user_id = new.user_id and m.muted_until > now()) then
    raise exception 'You are muted in this server until %', (select m.muted_until from public.hang_mutes m where m.hang_id = new.hang_id and m.user_id = new.user_id);
  end if;

  for install_row in select * from public.hang_bot_installs where hang_id = new.hang_id and enabled loop
    for block in select blocks.value from jsonb_array_elements(coalesce(install_row.config->'blocks', '[]'::jsonb)) as blocks(value)
      where blocks.value->>'type' = 'blocked_words' and coalesce((blocks.value->>'enabled')::boolean, true) loop
      for word in select jsonb_array_elements_text(coalesce(block->'words', '[]'::jsonb)) loop
        if length(trim(word)) > 0 and position(lower(trim(word)) in lower(coalesce(new.content, ''))) > 0 then
          raise exception 'This message contains a word blocked by a server bot.';
        end if;
      end loop;
    end loop;

    select blocks.value into block from jsonb_array_elements(coalesce(install_row.config->'blocks', '[]'::jsonb)) as blocks(value)
      where blocks.value->>'type' = 'commands' and coalesce((blocks.value->>'enabled')::boolean, true) limit 1;
    if block is null then continue; end if;
    command_name := lower(split_part(coalesce(new.content, ''), ' ', 1));
    target_name := regexp_replace(split_part(coalesce(new.content, ''), ' ', 2), '^@', '');
    if target_name = '' then continue; end if;
    select p.id into target_id from public.profiles p where lower(p.username) = lower(target_name) or lower(p.full_name) = lower(target_name) limit 1;
    if target_id is null or target_id = new.user_id or exists (select 1 from public.hangs h where h.id = new.hang_id and h.owner_id = target_id) then continue; end if;

    if command_name = '!ban' and coalesce((block->>'ban')::boolean, true) and public.can_manage_hang(new.hang_id, 'BAN_MEMBERS') then
      insert into public.hang_bans (hang_id, user_id, banned_by, reason) values (new.hang_id, target_id, new.user_id, 'Banned by server bot command') on conflict (hang_id, user_id) do nothing;
      delete from public.hang_members where hang_id = new.hang_id and user_id = target_id;
    elsif command_name = '!mute' and coalesce((block->>'mute')::boolean, true) and public.can_manage_hang(new.hang_id, 'TIMEOUT_MEMBERS') then
      begin hours := greatest(1, least(720, split_part(coalesce(new.content, ''), ' ', 3)::integer)); exception when others then hours := 1; end;
      insert into public.hang_mutes (hang_id, user_id, muted_by, reason, muted_until) values (new.hang_id, target_id, new.user_id, 'Muted by server bot command', now() + make_interval(hours => hours))
      on conflict (hang_id, user_id) do update set muted_by = excluded.muted_by, reason = excluded.reason, muted_until = excluded.muted_until, created_at = now();
    elsif command_name = '!role' and coalesce((block->>'role')::boolean, true) and public.can_manage_hang(new.hang_id, 'MANAGE_ROLES') then
      assigned_role := trim(regexp_replace(coalesce(new.content, ''), '^\S+\s+\S+\s*', ''));
      if exists (select 1 from public.hang_roles r where r.hang_id = new.hang_id and r.name = assigned_role) then
        update public.hang_members set role = assigned_role where hang_id = new.hang_id and user_id = target_id;
      end if;
    end if;
  end loop;
  return new;
end $$;

drop trigger if exists hang_bot_member_join on public.hang_members;
create trigger hang_bot_member_join after insert on public.hang_members for each row execute function public.hang_bot_on_member_join();
drop trigger if exists hang_bot_member_leave on public.hang_members;
create trigger hang_bot_member_leave after delete on public.hang_members for each row execute function public.hang_bot_on_member_leave();
drop trigger if exists hang_bot_message_processing on public.messages;
create trigger hang_bot_message_processing before insert on public.messages for each row execute function public.hang_bot_process_message();
