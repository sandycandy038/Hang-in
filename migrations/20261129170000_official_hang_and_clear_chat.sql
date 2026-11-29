alter table public.hangs
  add column if not exists is_official boolean not null default false;

create unique index if not exists hangs_single_official_server_idx
  on public.hangs (is_official) where is_official = true;

create or replace function public.prepare_official_hang()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if lower(trim(coalesce(new.name, ''))) = 'sandycandy hang in' then
    if auth.uid() is not null and not exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.role = 'Owner'
    ) then
      raise exception 'Only the website owner may use the official HangIn server name';
    end if;
    new.is_official := true;
    new.is_verified := true;
  end if;
  return new;
end $$;

drop trigger if exists prepare_official_hang on public.hangs;
create trigger prepare_official_hang
before insert or update of name on public.hangs
for each row execute function public.prepare_official_hang();

create or replace function public.enforce_official_hang_flag()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.is_official is distinct from coalesce(old.is_official, false)
     and auth.uid() is not null
     and not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'Owner') then
    raise exception 'Only the website owner may change the official server designation';
  end if;
  return new;
end $$;

drop trigger if exists enforce_official_hang_flag on public.hangs;
create trigger enforce_official_hang_flag
before update of is_official on public.hangs
for each row execute function public.enforce_official_hang_flag();

create or replace function public.seed_official_hang_members(p_hang_id text, p_owner_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.hang_members (hang_id, user_id, role)
  select p_hang_id, p.id, case when p.id = p_owner_id then 'Owner' else 'Member' end
  from public.profiles p
  where not exists (
    select 1 from public.hang_members hm where hm.hang_id = p_hang_id and hm.user_id = p.id
  );
end $$;

create or replace function public.seed_new_profile_into_official_hang()
returns trigger language plpgsql security definer set search_path = public as $$
declare official_hang record;
begin
  select h.id, h.owner_id into official_hang from public.hangs h where h.is_official limit 1;
  if found then
    insert into public.hang_members (hang_id, user_id, role)
    values (official_hang.id, new.id, case when new.id = official_hang.owner_id then 'Owner' else 'Member' end);
  end if;
  return new;
end $$;

drop trigger if exists seed_new_profile_into_official_hang on public.profiles;
create trigger seed_new_profile_into_official_hang
after insert on public.profiles
for each row execute function public.seed_new_profile_into_official_hang();

create or replace function public.seed_members_when_official_hang_created()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.is_official then
    perform public.seed_official_hang_members(new.id, new.owner_id);
  end if;
  return new;
end $$;

drop trigger if exists seed_members_when_official_hang_created on public.hangs;
create trigger seed_members_when_official_hang_created
after insert or update of name on public.hangs
for each row execute function public.seed_members_when_official_hang_created();

create or replace function public.prevent_official_hang_self_leave()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() = old.user_id and exists (
    select 1 from public.hangs h where h.id = old.hang_id and h.is_official
  ) then
    raise exception 'The official HangIn server is required and cannot be left';
  end if;
  return old;
end $$;

drop trigger if exists prevent_official_hang_self_leave on public.hang_members;
create trigger prevent_official_hang_self_leave
before delete on public.hang_members
for each row execute function public.prevent_official_hang_self_leave();

create or replace function public.prevent_official_hang_deletion()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.is_official then
    raise exception 'The official HangIn server cannot be deleted';
  end if;
  return old;
end $$;

drop trigger if exists prevent_official_hang_deletion on public.hangs;
create trigger prevent_official_hang_deletion
before delete on public.hangs
for each row execute function public.prevent_official_hang_deletion();

do $$
declare official_hang record;
begin
  select h.id, h.owner_id into official_hang
  from public.hangs h
  where lower(trim(coalesce(h.name, ''))) = 'sandycandy hang in'
  order by h.created_at asc nulls last
  limit 1;

  if found then
    update public.hangs set is_official = true, is_verified = true where id = official_hang.id;
    perform public.seed_official_hang_members(official_hang.id, official_hang.owner_id);
  else
    raise notice 'SandyCandy Hang In was not found. It will become official and auto-join all profiles when created with that exact name.';
  end if;
end $$;

create or replace function public.site_admin_clear_all_chat()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  actor_role text;
  server_message_count bigint;
  direct_message_count bigint;
begin
  select role into actor_role from public.profiles where id = auth.uid();
  if actor_role is distinct from 'Owner' then
    raise exception 'Only the website owner may clear all chat messages';
  end if;

  delete from public.messages;
  get diagnostics server_message_count = row_count;
  delete from public.direct_messages;
  get diagnostics direct_message_count = row_count;

  return jsonb_build_object(
    'message', 'All server and direct messages have been deleted',
    'server_messages_deleted', server_message_count,
    'direct_messages_deleted', direct_message_count
  );
end $$;

revoke all on function public.seed_official_hang_members(text, uuid) from public;
revoke all on function public.seed_new_profile_into_official_hang() from public;
revoke all on function public.seed_members_when_official_hang_created() from public;
revoke all on function public.prevent_official_hang_self_leave() from public;
revoke all on function public.prevent_official_hang_deletion() from public;
revoke all on function public.site_admin_clear_all_chat() from public;
grant execute on function public.site_admin_clear_all_chat() to authenticated;

notify pgrst, 'reload schema';
