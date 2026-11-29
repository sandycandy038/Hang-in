create table if not exists public.user_stories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  media_url text not null,
  media_type text not null check (media_type in ('image', 'video')),
  caption text not null default '',
  audience text not null default 'everyone' check (audience in ('everyone', 'friends', 'servers', 'private')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);

create index if not exists user_stories_expiry_created_idx
  on public.user_stories (expires_at desc, created_at desc);
create index if not exists user_stories_user_created_idx
  on public.user_stories (user_id, created_at desc);

create table if not exists public.story_reactions (
  story_id uuid not null references public.user_stories(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null default '❤️',
  created_at timestamptz not null default now(),
  primary key (story_id, user_id)
);

create or replace function public.can_view_user_story(p_owner uuid, p_audience text, p_expires_at timestamptz)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and p_expires_at > now() and (
    p_owner = auth.uid()
    or p_audience = 'everyone'
    or (p_audience = 'friends' and exists (
      select 1 from public.friendships f
      where f.status = 'accepted'
        and ((f.user_id = auth.uid() and f.friend_id = p_owner)
          or (f.friend_id = auth.uid() and f.user_id = p_owner))
    ))
    or (p_audience = 'servers' and exists (
      select 1 from public.hang_members viewer
      join public.hang_members author on author.hang_id = viewer.hang_id
      where viewer.user_id = auth.uid() and author.user_id = p_owner
    ))
  );
$$;

revoke all on function public.can_view_user_story(uuid, text, timestamptz) from public;
grant execute on function public.can_view_user_story(uuid, text, timestamptz) to authenticated;

alter table public.user_stories enable row level security;
alter table public.story_reactions enable row level security;

drop policy if exists user_stories_visible_read on public.user_stories;
create policy user_stories_visible_read on public.user_stories
  for select to authenticated
  using (public.can_view_user_story(user_id, audience, expires_at));

drop policy if exists user_stories_owner_insert on public.user_stories;
create policy user_stories_owner_insert on public.user_stories
  for insert to authenticated
  with check (user_id = auth.uid() and expires_at <= now() + interval '25 hours');

drop policy if exists user_stories_owner_delete on public.user_stories;
create policy user_stories_owner_delete on public.user_stories
  for delete to authenticated
  using (user_id = auth.uid());

drop policy if exists story_reactions_visible_read on public.story_reactions;
create policy story_reactions_visible_read on public.story_reactions
  for select to authenticated
  using (exists (select 1 from public.user_stories s where s.id = story_id));

drop policy if exists story_reactions_visible_insert on public.story_reactions;
create policy story_reactions_visible_insert on public.story_reactions
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.user_stories s
      where s.id = story_id and s.user_id <> auth.uid()
    )
  );

drop policy if exists story_reactions_owner_delete on public.story_reactions;
create policy story_reactions_owner_delete on public.story_reactions
  for delete to authenticated
  using (user_id = auth.uid());

grant select, insert, delete on public.user_stories to authenticated;
grant select, insert, delete on public.story_reactions to authenticated;

notify pgrst, 'reload schema';
