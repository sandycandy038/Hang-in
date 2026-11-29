alter table public.channels
  add column if not exists category text,
  add column if not exists topic text,
  add column if not exists slowmode_seconds integer not null default 0,
  add column if not exists position integer not null default 0;

alter table public.hangs
  add column if not exists settings jsonb not null default '{}'::jsonb;

alter table public.hang_invites
  add column if not exists max_uses integer,
  add column if not exists expires_at timestamptz,
  add column if not exists use_count integer not null default 0;

create table if not exists public.hang_bans (
  hang_id text not null references public.hangs(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  banned_by uuid references public.profiles(id) on delete set null,
  reason text,
  created_at timestamptz not null default now(),
  primary key (hang_id, user_id)
);

create table if not exists public.hang_audit_logs (
  id uuid primary key default gen_random_uuid(),
  hang_id text not null references public.hangs(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  target_type text,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists hang_audit_logs_hang_created_idx
  on public.hang_audit_logs (hang_id, created_at desc);

create index if not exists channels_hang_category_position_idx
  on public.channels (hang_id, category, position);

create or replace function public.can_manage_hang(p_hang_id text, p_permission text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('Admin', 'Owner'))
    or exists (select 1 from public.hangs h where h.id = p_hang_id and h.owner_id = auth.uid())
    or exists (
      select 1
      from public.hang_members hm
      left join public.hang_roles hr on hr.hang_id = hm.hang_id and hr.name = hm.role
      where hm.hang_id = p_hang_id and hm.user_id = auth.uid()
        and (hm.role = 'Admin' or coalesce((hr.permissions ->> 'ADMINISTRATOR')::boolean, false)
          or coalesce((hr.permissions ->> p_permission)::boolean, false))
    )
  );
$$;

grant execute on function public.can_manage_hang(text, text) to authenticated;

alter table public.hang_bans enable row level security;
alter table public.hang_audit_logs enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'hang_bans' and policyname = 'hang_bans_manager_read') then
    create policy hang_bans_manager_read on public.hang_bans for select to authenticated using (public.can_manage_hang(hang_id, 'BAN_MEMBERS'));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'hang_bans' and policyname = 'hang_bans_manager_insert') then
    create policy hang_bans_manager_insert on public.hang_bans for insert to authenticated with check (public.can_manage_hang(hang_id, 'BAN_MEMBERS'));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'hang_bans' and policyname = 'hang_bans_manager_delete') then
    create policy hang_bans_manager_delete on public.hang_bans for delete to authenticated using (public.can_manage_hang(hang_id, 'BAN_MEMBERS'));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'hang_audit_logs' and policyname = 'hang_audit_manager_read') then
    create policy hang_audit_manager_read on public.hang_audit_logs for select to authenticated using (public.can_manage_hang(hang_id, 'VIEW_AUDIT_LOG') or public.can_manage_hang(hang_id, 'MANAGE_SERVER'));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'hang_audit_logs' and policyname = 'hang_audit_manager_insert') then
    create policy hang_audit_manager_insert on public.hang_audit_logs for insert to authenticated with check (actor_id = auth.uid() and (
      public.can_manage_hang(hang_id, 'MANAGE_SERVER') or public.can_manage_hang(hang_id, 'MANAGE_CHANNELS')
      or public.can_manage_hang(hang_id, 'MANAGE_ROLES') or public.can_manage_hang(hang_id, 'KICK_MEMBERS')
      or public.can_manage_hang(hang_id, 'BAN_MEMBERS') or public.can_manage_hang(hang_id, 'CREATE_INVITE')
    ));
  end if;
end $$;

notify pgrst, 'reload schema';
