-- Public signup counter without exposing auth.users or profile data.
create or replace function public.get_signup_user_count()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::bigint from auth.users;
$$;

revoke all on function public.get_signup_user_count() from public;
grant execute on function public.get_signup_user_count() to anon, authenticated;

-- Supabase Free includes a 500 MiB database quota. Check at 90% so messages
-- can be cleared before the project reaches its configured database limit.
-- Change max_database_bytes to match the project's actual plan/quota.
create table if not exists public.site_message_storage_limit (
  singleton boolean primary key default true check (singleton),
  max_database_bytes bigint not null default 500000000 check (max_database_bytes > 0),
  cleanup_ratio numeric not null default 0.90 check (cleanup_ratio > 0 and cleanup_ratio <= 1)
);
alter table public.site_message_storage_limit enable row level security;
revoke all on public.site_message_storage_limit from public, anon, authenticated;

insert into public.site_message_storage_limit (singleton, max_database_bytes, cleanup_ratio)
values (true, 500000000, 0.90)
on conflict (singleton) do nothing;

create or replace function public.clear_chat_when_database_near_limit()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  max_bytes bigint;
  cleanup_ratio numeric;
begin
  select max_database_bytes, site_message_storage_limit.cleanup_ratio
    into max_bytes, cleanup_ratio
    from public.site_message_storage_limit
   where singleton = true;

  if max_bytes is not null
     and pg_database_size(current_database()) >= ceil(max_bytes * cleanup_ratio) then
    begin
      -- TRUNCATE releases the message tables' allocated files immediately.
      truncate table public.messages, public.direct_messages, public.dm_group_messages;
    exception when dependent_objects_still_exist then
      -- Keep message sending available if another table has an FK to chat rows.
      delete from public.messages;
      delete from public.direct_messages;
      delete from public.dm_group_messages;
    end;
  end if;
  return null;
end;
$$;

drop trigger if exists clear_chat_when_database_near_limit on public.messages;
create trigger clear_chat_when_database_near_limit
before insert on public.messages
for each statement execute function public.clear_chat_when_database_near_limit();

drop trigger if exists clear_dm_when_database_near_limit on public.direct_messages;
create trigger clear_dm_when_database_near_limit
before insert on public.direct_messages
for each statement execute function public.clear_chat_when_database_near_limit();

drop trigger if exists clear_group_chat_when_database_near_limit on public.dm_group_messages;
create trigger clear_group_chat_when_database_near_limit
before insert on public.dm_group_messages
for each statement execute function public.clear_chat_when_database_near_limit();

revoke all on function public.clear_chat_when_database_near_limit() from public, anon, authenticated;

notify pgrst, 'reload schema';
