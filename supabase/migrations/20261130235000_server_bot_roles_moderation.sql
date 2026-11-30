-- Enforce server permissions in the database and make bot moderation/ticket panels actionable.

create or replace function public.can_manage_hang(p_hang_id text, p_permission text)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    exists (select 1 from public.profiles p where p.id = auth.uid() and lower(btrim(coalesce(p.role::text,''))) in ('admin','owner'))
    or exists (select 1 from public.hangs h where h.id = p_hang_id and h.owner_id = auth.uid())
    or exists (
      select 1 from public.hang_members hm
      left join public.hang_roles hr on hr.hang_id = hm.hang_id and hr.name = hm.role
      where hm.hang_id = p_hang_id and hm.user_id = auth.uid() and (
        hm.role = 'Admin' or coalesce((hr.permissions->>'ADMINISTRATOR')::boolean,false)
        or coalesce((hr.permissions->>p_permission)::boolean,
          case p_permission
            when 'VIEW_CHANNELS' then true when 'CREATE_INVITE' then true when 'CHANGE_NICKNAME' then true
            when 'SEND_MESSAGES' then true when 'SEND_MESSAGES_IN_THREADS' then true
            when 'CREATE_PUBLIC_THREADS' then true when 'EMBED_LINKS' then true when 'ATTACH_FILES' then true
            when 'ADD_REACTIONS' then true when 'USE_EXTERNAL_EMOJIS' then true when 'USE_EXTERNAL_STICKERS' then true
            when 'READ_MESSAGE_HISTORY' then true when 'USE_APPLICATION_COMMANDS' then true
            when 'CONNECT' then true when 'SPEAK' then true when 'VIDEO' then true when 'USE_SOUNDBOARD' then true
            when 'USE_VOICE_ACTIVITY' then true when 'REQUEST_TO_SPEAK' then true when 'USE_EMBEDDED_ACTIVITIES' then true
            else false end)
      )
    )
  );
$$;
grant execute on function public.can_manage_hang(text,text) to authenticated;

create or replace function public.moderate_hang_member(p_hang_id text, p_target_user_id uuid, p_action text, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare actor uuid := auth.uid(); owner_id uuid;
begin
  if actor is null then raise exception 'Sign in required'; end if;
  if p_action not in ('kick','ban') then raise exception 'Invalid moderation action'; end if;
  if not public.can_manage_hang(p_hang_id, case when p_action='ban' then 'BAN_MEMBERS' else 'KICK_MEMBERS' end) then raise exception 'Missing server permission'; end if;
  select h.owner_id into owner_id from public.hangs h where h.id=p_hang_id;
  if owner_id is null then raise exception 'Server not found'; end if;
  if p_target_user_id=actor or p_target_user_id=owner_id then raise exception 'Cannot remove yourself or the server owner'; end if;
  if not exists(select 1 from public.hang_members where hang_id=p_hang_id and user_id=p_target_user_id) then raise exception 'Member not found'; end if;
  if p_action='ban' then
    insert into public.hang_bans(hang_id,user_id,banned_by,reason) values(p_hang_id,p_target_user_id,actor,nullif(trim(p_reason),''))
    on conflict(hang_id,user_id) do update set banned_by=excluded.banned_by, reason=excluded.reason, created_at=now();
  end if;
  delete from public.hang_members where hang_id=p_hang_id and user_id=p_target_user_id;
  insert into public.hang_audit_logs(hang_id,actor_id,action,target_type,target_id,details)
  values(p_hang_id,actor,'member_'||case when p_action='ban' then 'banned' else 'kicked' end,'member',p_target_user_id::text,jsonb_build_object('reason',p_reason));
end $$;

create or replace function public.unban_hang_member(p_hang_id text,p_target_user_id uuid)
returns void language plpgsql security definer set search_path=public as $$
begin
  if not public.can_manage_hang(p_hang_id,'BAN_MEMBERS') then raise exception 'Missing server permission'; end if;
  delete from public.hang_bans where hang_id=p_hang_id and user_id=p_target_user_id;
end $$;
revoke all on function public.moderate_hang_member(text,uuid,text,text) from public,anon;
revoke all on function public.unban_hang_member(text,uuid) from public,anon;
grant execute on function public.moderate_hang_member(text,uuid,text,text),public.unban_hang_member(text,uuid) to authenticated;

-- Role and channel writes go through permission-checked functions (table writes are not trusted to the UI).
create or replace function public.manage_hang_role(p_action text,p_hang_id text,p_role_id uuid default null,p_name text default null,p_color text default null,p_emoji text default null,p_permissions jsonb default null,p_target_user_id uuid default null,p_role_name text default null,p_channel_id text default null,p_allowed_roles jsonb default null)
returns uuid language plpgsql security definer set search_path=public as $$
declare new_id uuid; permission_name text; old_name text;
begin
  if not public.can_manage_hang(p_hang_id,'MANAGE_ROLES') then raise exception 'Missing MANAGE_ROLES permission'; end if;
  if p_action in ('create','update') then
    if p_name is null or trim(p_name)='' or lower(trim(p_name)) in ('owner','admin','moderator','member') then raise exception 'Invalid or reserved role name'; end if;
    if exists(select 1 from public.hang_roles where hang_id=p_hang_id and lower(name)=lower(trim(p_name)) and id is distinct from p_role_id) then raise exception 'Role name already exists'; end if;
    for permission_name in select key from jsonb_each(coalesce(p_permissions,'{}'::jsonb)) where value='true'::jsonb loop
      if not public.can_manage_hang(p_hang_id,permission_name) then raise exception 'Cannot grant permission %',permission_name; end if;
    end loop;
    if p_action='create' then
      insert into public.hang_roles(hang_id,name,color,emoji,permissions) values(p_hang_id,trim(p_name),coalesce(p_color,'#5865f2'),coalesce(p_emoji,'🎭'),coalesce(p_permissions,'{}'::jsonb)) returning id into new_id;
    else
      select name into old_name from public.hang_roles where id=p_role_id and hang_id=p_hang_id for update;
      if old_name is null then raise exception 'Role not found'; end if;
      update public.hang_roles set name=trim(p_name),color=coalesce(p_color,color),emoji=coalesce(p_emoji,emoji),permissions=coalesce(p_permissions,permissions) where id=p_role_id and hang_id=p_hang_id returning id into new_id;
      update public.hang_members set role=trim(p_name) where hang_id=p_hang_id and role=old_name;
    end if;
  elsif p_action='assign' then
    if p_role_name <> 'Member' and not exists(select 1 from public.hang_roles where hang_id=p_hang_id and name=p_role_name) then raise exception 'Role not found'; end if;
    if p_role_name <> 'Member' and exists(select 1 from public.hang_roles hr, lateral jsonb_each(coalesce(hr.permissions,'{}'::jsonb)) perm where hr.hang_id=p_hang_id and hr.name=p_role_name and perm.value='true'::jsonb and not public.can_manage_hang(p_hang_id,perm.key)) then raise exception 'Cannot assign a role with permissions you do not hold'; end if;
    if p_role_name in ('Owner','Admin','Moderator') and not exists(select 1 from public.hangs where id=p_hang_id and owner_id=auth.uid())
      and not exists(select 1 from public.profiles where id=auth.uid() and lower(coalesce(role::text,'')) in ('admin','owner')) then raise exception 'Cannot assign protected role'; end if;
    update public.hang_members set role=p_role_name where hang_id=p_hang_id and user_id=p_target_user_id;
    if not found then raise exception 'Member not found'; end if;
  elsif p_action='delete' then
    update public.hang_members set role='Member' where hang_id=p_hang_id and role=(select name from public.hang_roles where id=p_role_id and hang_id=p_hang_id);
    delete from public.hang_roles where id=p_role_id and hang_id=p_hang_id returning id into new_id;
    if new_id is null then raise exception 'Role not found'; end if;
  else raise exception 'Unsupported role action'; end if;
  return new_id;
end $$;

create or replace function public.set_hang_channel_roles(p_hang_id text,p_channel_id text,p_allowed_roles jsonb)
returns void language plpgsql security definer set search_path=public as $$
begin
  if not public.can_manage_hang(p_hang_id,'MANAGE_CHANNELS') then raise exception 'Missing MANAGE_CHANNELS permission'; end if;
  if exists(select 1 from jsonb_array_elements_text(coalesce(p_allowed_roles,'[]'::jsonb)) n where not exists(select 1 from public.hang_roles r where r.hang_id=p_hang_id and r.name=n.value)) then raise exception 'Unknown role'; end if;
  update public.channels set allowed_roles=nullif(coalesce(p_allowed_roles,'[]'::jsonb),'[]'::jsonb) where id::text=p_channel_id and hang_id=p_hang_id;
  if not found then raise exception 'Channel not found'; end if;
end $$;
revoke all on function public.manage_hang_role(text,text,uuid,text,text,text,jsonb,uuid,text,text,jsonb),public.set_hang_channel_roles(text,text,jsonb) from public,anon;
grant execute on function public.manage_hang_role(text,text,uuid,text,text,text,jsonb,uuid,text,text,jsonb),public.set_hang_channel_roles(text,text,jsonb) to authenticated;

-- Public ticket panel message is maintained automatically for each enabled bot installation.
create or replace function public.sync_hang_bot_ticket_panel()
returns trigger language plpgsql security definer set search_path=public as $$
declare ticket_block jsonb; target_channel public.channels.id%type; marker text;
begin
  marker := '[[HANGIN_TICKET_PANEL:'||new.id::text||']]';
  delete from public.messages where bot_id=new.bot_id and content like marker||'%';
  if not new.enabled then return new; end if;
  select value into ticket_block from jsonb_array_elements(coalesce(new.config->'blocks','[]'::jsonb)) b(value)
    where coalesce((value->>'enabled')::boolean,true) and (value->>'type'='ticket' or (value->>'type'='commands' and coalesce((value->>'ticket')::boolean,false))) limit 1;
  if ticket_block is null or nullif(ticket_block->>'channel_id','') is null then return new; end if;
  select id into target_channel from public.channels where id::text=ticket_block->>'channel_id' and hang_id=new.hang_id and type not in ('voice','stage');
  if target_channel is null then return new; end if;
  insert into public.messages(hang_id,channel_id,user_id,content,bot_id)
    values(new.hang_id,target_channel,new.installed_by,marker||E'\n'||coalesce(ticket_block->>'ticket_message','Need help? Open a private support ticket below.'),new.bot_id);
  return new;
end $$;
drop trigger if exists hang_bot_ticket_panel_sync on public.hang_bot_installs;
create trigger hang_bot_ticket_panel_sync after insert or update of enabled,config on public.hang_bot_installs for each row execute function public.sync_hang_bot_ticket_panel();
update public.hang_bot_installs set config=config;

create or replace function public.open_hang_ticket(p_hang_id text,p_bot_id uuid)
returns text language plpgsql security definer set search_path=public as $$
declare install_row public.hang_bot_installs; block jsonb; opener_role text; allowed_roles jsonb; ticket_name text; channel_id public.channels.id%type; uname text;
begin
  if auth.uid() is null or not exists(select 1 from public.hang_members where hang_id=p_hang_id and user_id=auth.uid()) then raise exception 'Server membership required'; end if;
  select * into install_row from public.hang_bot_installs where hang_id=p_hang_id and bot_id=p_bot_id and enabled;
  if install_row.id is null then raise exception 'Ticket bot is not active'; end if;
  select value into block from jsonb_array_elements(coalesce(install_row.config->'blocks','[]'::jsonb)) b(value)
    where coalesce((value->>'enabled')::boolean,true) and (value->>'type'='ticket' or (value->>'type'='commands' and coalesce((value->>'ticket')::boolean,false))) limit 1;
  if block is null then raise exception 'Tickets are not configured'; end if;
  select role into opener_role from public.hang_members where hang_id=p_hang_id and user_id=auth.uid();
  select coalesce(jsonb_agg(distinct role_name),'[]'::jsonb) into allowed_roles from (
    select jsonb_array_elements_text(coalesce(block->'ticket_roles','[]'::jsonb)) role_name union select opener_role
  ) r where role_name is not null and (role_name=opener_role or exists(select 1 from public.hang_roles hr where hr.hang_id=p_hang_id and hr.name=role_name));
  ticket_name := 'ticket-'||left(replace(auth.uid()::text,'-',''),12);
  select id into channel_id from public.channels where hang_id=p_hang_id and category=coalesce(nullif(block->>'ticket_category',''),'Tickets') and name=ticket_name limit 1;
  if channel_id is not null then return channel_id::text; end if;
  insert into public.channels(hang_id,name,type,category,allowed_roles) values(p_hang_id,ticket_name,'text',coalesce(nullif(block->>'ticket_category',''),'Tickets'),allowed_roles) returning id into channel_id;
  select coalesce(full_name,username,'Member') into uname from public.profiles where id=auth.uid();
  insert into public.messages(hang_id,channel_id,user_id,content,bot_id) values(p_hang_id,channel_id,auth.uid(),'Ticket opened by '||uname||'. A support member will be with you shortly. Use !close-ticket to close it.',p_bot_id);
  return channel_id::text;
end $$;
revoke all on function public.open_hang_ticket(text,uuid) from public,anon;
grant execute on function public.open_hang_ticket(text,uuid) to authenticated;

-- Bot !kick is processed on the inserted command after the existing trigger's command checks.
create or replace function public.hang_bot_process_kick()
returns trigger language plpgsql security definer set search_path=public as $$
declare i public.hang_bot_installs; b jsonb; target_name text; target_id uuid; reply_text text;
begin
  if new.bot_id is not null or lower(split_part(coalesce(new.content,''),' ',1))<>'!kick' then return new; end if;
  target_name:=regexp_replace(split_part(coalesce(new.content,''),' ',2),'^@','');
  if target_name='' then return new; end if;
  select p.id into target_id from public.profiles p where lower(p.username)=lower(target_name) or lower(p.full_name)=lower(target_name) limit 1;
  if target_id is null or target_id=new.user_id or not exists(select 1 from public.hang_members hm where hm.hang_id=new.hang_id and hm.user_id=target_id)
     or exists(select 1 from public.hangs h where h.id=new.hang_id and h.owner_id=target_id) then return new; end if;
  for i in select * from public.hang_bot_installs where hang_id=new.hang_id and enabled loop
    select value into b from jsonb_array_elements(coalesce(i.config->'blocks','[]'::jsonb)) x(value)
      where value->>'type'='commands' and coalesce((value->>'enabled')::boolean,true) and coalesce((value->>'kick')::boolean,true) and value->>'channel_id'=new.channel_id::text limit 1;
    if b is null then continue; end if;
    if public.can_manage_hang(new.hang_id,'KICK_MEMBERS') then
      delete from public.hang_members where hang_id=new.hang_id and user_id=target_id;
      reply_text:='Kicked @'||target_name||' from the server.';
    else reply_text:='You need the Kick Members permission to use this command.'; end if;
    insert into public.messages(hang_id,channel_id,user_id,content,bot_id) values(new.hang_id,new.channel_id,new.user_id,reply_text,i.bot_id);
  end loop;
  return new;
end $$;
drop trigger if exists hang_bot_kick_command on public.messages;
create trigger hang_bot_kick_command after insert on public.messages for each row execute function public.hang_bot_process_kick();

create or replace function public.hang_bot_command_response()
returns trigger language plpgsql security definer set search_path=public as $$
declare i public.hang_bot_installs; b jsonb; cmd text; target_name text; target_id uuid; needed_permission text; response_text text; requested_role text;
begin
  if new.bot_id is not null then return new; end if;
  cmd:=lower(split_part(coalesce(new.content,''),' ',1));
  if cmd not in ('!ban','!mute','!role') then return new; end if;
  target_name:=regexp_replace(split_part(coalesce(new.content,''),' ',2),'^@','');
  select p.id into target_id from public.profiles p where lower(p.username)=lower(target_name) or lower(p.full_name)=lower(target_name) limit 1;
  if target_id is null then return new; end if;
  for i in select * from public.hang_bot_installs where hang_id=new.hang_id and enabled loop
    select value into b from jsonb_array_elements(coalesce(i.config->'blocks','[]'::jsonb)) x(value)
      where value->>'type'='commands' and coalesce((value->>'enabled')::boolean,true) and coalesce((value->>substring(cmd from 2))::boolean,true) and value->>'channel_id'=new.channel_id::text limit 1;
    if b is null then continue; end if;
    needed_permission:=case cmd when '!ban' then 'BAN_MEMBERS' when '!mute' then 'TIMEOUT_MEMBERS' else 'MANAGE_ROLES' end;
    if not public.can_manage_hang(new.hang_id,needed_permission) then response_text:='Command failed: you need the '||replace(needed_permission,'_',' ')||' permission.';
    elsif cmd='!ban' and exists(select 1 from public.hang_bans where hang_id=new.hang_id and user_id=target_id) then response_text:='Banned @'||target_name||' from this server.';
    elsif cmd='!mute' and exists(select 1 from public.hang_mutes where hang_id=new.hang_id and user_id=target_id and muted_until>now()) then response_text:='Muted @'||target_name||' for '||coalesce(nullif(split_part(coalesce(new.content,''),' ',3),''),'1')||' hour(s).';
    elsif cmd='!role' then
      requested_role:=trim(regexp_replace(coalesce(new.content,''),'^\S+\s+\S+\s*',''));
      if exists(select 1 from public.hang_members where hang_id=new.hang_id and user_id=target_id and role=requested_role) then response_text:='Assigned the '||requested_role||' role to @'||target_name||'.'; end if;
    end if;
    if response_text is not null then
      insert into public.messages(hang_id,channel_id,user_id,content,bot_id) values(new.hang_id,new.channel_id,new.user_id,response_text,i.bot_id);
      response_text:=null;
    end if;
  end loop;
  return new;
end $$;
drop trigger if exists hang_bot_command_response on public.messages;
create trigger hang_bot_command_response after insert on public.messages for each row execute function public.hang_bot_command_response();

-- Protect message creation using the effective server role and channel role restrictions.
create or replace function public.enforce_hang_message_permissions()
returns trigger language plpgsql security definer set search_path=public as $$
declare channel_row public.channels; member_role text;
begin
  if new.bot_id is not null then return new; end if;
  if auth.uid() is null or new.user_id is distinct from auth.uid() then raise exception 'Message sender does not match the signed-in user'; end if;
  select * into channel_row from public.channels where id=new.channel_id and hang_id=new.hang_id;
  if channel_row.id is null then raise exception 'Channel does not belong to this server'; end if;
  select role into member_role from public.hang_members where hang_id=new.hang_id and user_id=auth.uid();
  if member_role is null and not exists(select 1 from public.hangs where id=new.hang_id and owner_id=auth.uid()) then raise exception 'Server membership required'; end if;
  if not public.can_manage_hang(new.hang_id,'SEND_MESSAGES') then raise exception 'Your role cannot send messages'; end if;
  if coalesce(jsonb_array_length(coalesce(channel_row.allowed_roles,'[]'::jsonb)),0)>0
    and not (channel_row.allowed_roles ? member_role)
    and not public.can_manage_hang(new.hang_id,'MANAGE_CHANNELS') then raise exception 'Your role cannot view this channel'; end if;
  return new;
end $$;
drop trigger if exists enforce_hang_message_permissions on public.messages;
create trigger enforce_hang_message_permissions before insert on public.messages for each row execute function public.enforce_hang_message_permissions();

notify pgrst,'reload schema';
