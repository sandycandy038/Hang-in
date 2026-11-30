-- Enforce each invitee's group-DM privacy at the database boundary.
-- The setting lives in profiles.social_links.group_invite_privacy:
-- everyone (default), friends, or no_one.

create or replace function public.can_invite_dm_group_member(p_group_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null
    and exists (
      select 1
      from public.dm_groups g
      join public.profiles recipient on recipient.id = p_user_id
      where g.id = p_group_id
        and g.owner_id = auth.uid()
        and case coalesce(recipient.social_links ->> 'group_invite_privacy', 'everyone')
          when 'no_one' then false
          when 'friends' then exists (
            select 1
            from public.friendships f
            where f.status = 'accepted'
              and ((f.user_id = p_user_id and f.friend_id = auth.uid())
                or (f.friend_id = p_user_id and f.user_id = auth.uid()))
          )
          else true
        end
    );
$$;

revoke all on function public.can_invite_dm_group_member(uuid, uuid) from public, anon;
grant execute on function public.can_invite_dm_group_member(uuid, uuid) to authenticated;

drop policy if exists dm_group_members_owner_add on public.dm_group_members;
create policy dm_group_members_owner_add on public.dm_group_members for insert to authenticated
  with check (
    (user_id = auth.uid() and role = 'owner' and exists (
      select 1 from public.dm_groups g where g.id = group_id and g.owner_id = auth.uid()
    ))
    or (role = 'member' and public.can_invite_dm_group_member(group_id, user_id))
  );
