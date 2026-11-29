create table if not exists public.site_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  kind text not null check (kind in ('mention', 'direct_message', 'friend_request', 'friend_accepted', 'best_friend')),
  title text not null,
  body text not null default '',
  href text not null default '/',
  metadata jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists site_notifications_user_created_idx
  on public.site_notifications (user_id, created_at desc);

alter table public.site_notifications enable row level security;
drop policy if exists site_notifications_read_own on public.site_notifications;
create policy site_notifications_read_own on public.site_notifications
  for select to authenticated using (user_id = auth.uid());
drop policy if exists site_notifications_update_own on public.site_notifications;
create policy site_notifications_update_own on public.site_notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists site_notifications_delete_own on public.site_notifications;
create policy site_notifications_delete_own on public.site_notifications
  for delete to authenticated using (user_id = auth.uid());
revoke insert on public.site_notifications from anon, authenticated;
grant select, update, delete on public.site_notifications to authenticated;

create or replace function public.notify_on_server_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  mention record;
  sender_name text;
begin
  select coalesce(nullif(full_name, ''), username, 'Someone') into sender_name
  from public.profiles where id = new.user_id;

  for mention in
    select distinct p.id, p.username
    from regexp_matches(coalesce(new.content, ''), '@([A-Za-z0-9_.-]{2,32})', 'g') as matched(parts)
    join public.profiles p on lower(p.username) = lower(matched.parts[1])
    where p.id <> new.user_id
      and exists (select 1 from public.hang_members hm where hm.hang_id = new.hang_id and hm.user_id = p.id)
  loop
    insert into public.site_notifications (user_id, actor_id, kind, title, body, href, metadata)
    values (mention.id, new.user_id, 'mention', sender_name || ' mentioned you', 'Open the server to view the mention.', '/hang/' || new.hang_id, jsonb_build_object('hang_id', new.hang_id, 'channel_id', new.channel_id, 'message_id', new.id));
  end loop;
  return new;
end $$;

drop trigger if exists notify_on_server_message on public.messages;
create trigger notify_on_server_message after insert on public.messages
for each row execute function public.notify_on_server_message();

create or replace function public.notify_on_profile_bio_mention()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  mention record;
  actor_name text;
  new_profile_text text;
  old_profile_text text;
begin
  select coalesce(string_agg(profile_override.value->>'bio', ' '), '') into new_profile_text
  from jsonb_each(coalesce(new.social_links->'server_profiles', '{}'::jsonb)) as profile_override(key, value);
  select coalesce(string_agg(profile_override.value->>'bio', ' '), '') into old_profile_text
  from jsonb_each(coalesce(old.social_links->'server_profiles', '{}'::jsonb)) as profile_override(key, value);
  new_profile_text := coalesce(new.bio, '') || ' ' || new_profile_text;
  old_profile_text := coalesce(old.bio, '') || ' ' || old_profile_text;
  if new_profile_text = old_profile_text then return new; end if;
  select coalesce(nullif(full_name, ''), username, 'Someone') into actor_name
  from public.profiles where id = new.id;

  for mention in
    select distinct p.id, p.username
    from regexp_matches(new_profile_text, '@([A-Za-z0-9_.-]{2,32})', 'g') as matched(parts)
    join public.profiles p on lower(p.username) = lower(matched.parts[1])
    where p.id <> new.id
      and position('@' || lower(p.username) in lower(old_profile_text)) = 0
  loop
    insert into public.site_notifications (user_id, actor_id, kind, title, body, href, metadata)
    values (mention.id, new.id, 'mention', actor_name || ' mentioned you in their profile', 'Open their profile to see the mention.', '/user/' || new.id, jsonb_build_object('profile_id', new.id));
  end loop;
  return new;
end $$;

drop trigger if exists notify_on_profile_bio_mention on public.profiles;
create trigger notify_on_profile_bio_mention after update of bio, social_links on public.profiles
for each row execute function public.notify_on_profile_bio_mention();

create or replace function public.notify_on_direct_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  mention record;
  sender_name text;
begin
  select coalesce(nullif(full_name, ''), username, 'Someone') into sender_name
  from public.profiles where id = new.sender_id;

  if new.receiver_id <> new.sender_id then
    insert into public.site_notifications (user_id, actor_id, kind, title, body, href, metadata)
    values (new.receiver_id, new.sender_id, 'direct_message', sender_name || ' sent you a message', left(coalesce(new.text, ''), 220), '/dms', jsonb_build_object('message_id', new.id, 'sender_id', new.sender_id));
  end if;

  for mention in
    select distinct p.id, p.username
    from regexp_matches(coalesce(new.text, ''), '@([A-Za-z0-9_.-]{2,32})', 'g') as matched(parts)
    join public.profiles p on lower(p.username) = lower(matched.parts[1])
    where p.id <> new.sender_id
  loop
    insert into public.site_notifications (user_id, actor_id, kind, title, body, href, metadata)
    values (mention.id, new.sender_id, 'mention', sender_name || ' mentioned you in a message', 'Open the conversation to view the mention.', '/dms', jsonb_build_object('message_id', new.id, 'sender_id', new.sender_id));
  end loop;
  return new;
end $$;

drop trigger if exists notify_on_direct_message on public.direct_messages;
create trigger notify_on_direct_message after insert on public.direct_messages
for each row execute function public.notify_on_direct_message();

create or replace function public.notify_on_friendship_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  actor_id uuid;
  recipient_id uuid;
  actor_name text;
begin
  if tg_op = 'INSERT' and new.status = 'pending' then
    actor_id := new.user_id;
    recipient_id := new.friend_id;
    select coalesce(nullif(full_name, ''), username, 'Someone') into actor_name from public.profiles where id = actor_id;
    insert into public.site_notifications (user_id, actor_id, kind, title, body, href, metadata)
    values (recipient_id, actor_id, 'friend_request', actor_name || ' sent you a friend request', 'Open your messages to respond.', '/dms', jsonb_build_object('friendship_id', new.id));
  elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status = 'accepted' then
    actor_id := new.friend_id;
    recipient_id := new.user_id;
    select coalesce(nullif(full_name, ''), username, 'Someone') into actor_name from public.profiles where id = actor_id;
    insert into public.site_notifications (user_id, actor_id, kind, title, body, href, metadata)
    values (recipient_id, actor_id, 'friend_accepted', actor_name || ' accepted your friend request', 'You are now friends.', '/dms', jsonb_build_object('friendship_id', new.id));
  end if;
  return new;
end $$;

drop trigger if exists notify_on_friendship_insert on public.friendships;
create trigger notify_on_friendship_insert after insert on public.friendships
for each row execute function public.notify_on_friendship_change();
drop trigger if exists notify_on_friendship_update on public.friendships;
create trigger notify_on_friendship_update after update of status on public.friendships
for each row execute function public.notify_on_friendship_change();

create or replace function public.notify_on_best_friend_added()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  added_friend uuid;
  actor_name text;
begin
  if tg_op = 'UPDATE' then
    select coalesce(nullif(full_name, ''), username, 'Someone') into actor_name from public.profiles where id = new.id;
    for added_friend in
      select new_list.value::uuid from jsonb_array_elements_text(coalesce(new.social_links->'best_friends', '[]'::jsonb)) as new_list(value)
      where new_list.value ~* '^[0-9a-f-]{36}$'
        and not exists (select 1 from jsonb_array_elements_text(coalesce(old.social_links->'best_friends', '[]'::jsonb)) as old_list(value) where old_list.value = new_list.value)
    loop
      if added_friend <> new.id then
        insert into public.site_notifications (user_id, actor_id, kind, title, body, href, metadata)
        values (added_friend, new.id, 'best_friend', actor_name || ' marked you as a best friend', 'You were added to their best friends list.', '/dms', '{}'::jsonb);
      end if;
    end loop;
  end if;
  return new;
end $$;

drop trigger if exists notify_on_best_friend_added on public.profiles;
create trigger notify_on_best_friend_added after update of social_links on public.profiles
for each row execute function public.notify_on_best_friend_added();

revoke all on function public.notify_on_server_message() from public;
revoke all on function public.notify_on_profile_bio_mention() from public;
revoke all on function public.notify_on_direct_message() from public;
revoke all on function public.notify_on_friendship_change() from public;
revoke all on function public.notify_on_best_friend_added() from public;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'site_notifications') then
    alter publication supabase_realtime add table public.site_notifications;
  end if;
end $$;

notify pgrst, 'reload schema';
