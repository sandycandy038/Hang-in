-- Keep bot publishing restricted to the website Owner while accepting harmless
-- casing or whitespace differences in profiles.role.

drop policy if exists hang_bots_app_owner_insert on public.hang_bots;
create policy hang_bots_app_owner_insert on public.hang_bots for insert to authenticated
  with check (
    created_by = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and lower(btrim(coalesce(p.role::text, ''))) = 'owner'
    )
  );

drop policy if exists hang_bots_app_owner_update on public.hang_bots;
create policy hang_bots_app_owner_update on public.hang_bots for update to authenticated
  using (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and lower(btrim(coalesce(p.role::text, ''))) = 'owner'
  ))
  with check (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and lower(btrim(coalesce(p.role::text, ''))) = 'owner'
  ));

drop policy if exists hang_bots_app_owner_delete on public.hang_bots;
create policy hang_bots_app_owner_delete on public.hang_bots for delete to authenticated
  using (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and lower(btrim(coalesce(p.role::text, ''))) = 'owner'
  ));

drop policy if exists hang_bot_installs_server_read on public.hang_bot_installs;
create policy hang_bot_installs_server_read on public.hang_bot_installs for select to authenticated
  using (
    exists (select 1 from public.hang_members hm where hm.hang_id = hang_bot_installs.hang_id and hm.user_id = auth.uid())
    or exists (select 1 from public.hangs h where h.id = hang_bot_installs.hang_id and h.owner_id = auth.uid())
    or exists (select 1 from public.profiles p where p.id = auth.uid() and lower(btrim(coalesce(p.role::text, ''))) = 'owner')
  );
