alter table public.hang_roles
  add column if not exists emoji text not null default '🎭';

create table if not exists public.hang_expressions (
  id uuid primary key default gen_random_uuid(),
  hang_id text not null references public.hangs(id) on delete cascade,
  name text not null,
  kind text not null check (kind in ('emoji', 'sticker')),
  url text not null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (hang_id, name)
);

create index if not exists hang_expressions_hang_kind_idx
  on public.hang_expressions (hang_id, kind, created_at desc);

alter table public.hang_expressions enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'hang_expressions' and policyname = 'hang_expressions_members_read') then
    create policy hang_expressions_members_read on public.hang_expressions for select to authenticated
      using (exists (select 1 from public.hang_members hm where hm.hang_id = hang_expressions.hang_id and hm.user_id = auth.uid()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'hang_expressions' and policyname = 'hang_expressions_manager_insert') then
    create policy hang_expressions_manager_insert on public.hang_expressions for insert to authenticated
      with check (created_by = auth.uid() and public.can_manage_hang(hang_id, 'MANAGE_EXPRESSIONS'));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'hang_expressions' and policyname = 'hang_expressions_manager_delete') then
    create policy hang_expressions_manager_delete on public.hang_expressions for delete to authenticated
      using (public.can_manage_hang(hang_id, 'MANAGE_EXPRESSIONS'));
  end if;
end $$;

create or replace function public.transfer_hang_ownership(p_hang_id text, p_new_owner_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  current_owner_id uuid;
begin
  select owner_id into current_owner_id
  from public.hangs
  where id = p_hang_id
  for update;

  if current_owner_id is null then raise exception 'Server not found'; end if;
  if current_owner_id <> auth.uid() then raise exception 'Only the current server owner can transfer ownership'; end if;
  if p_new_owner_id = current_owner_id then raise exception 'Choose another member'; end if;
  if not exists (select 1 from public.hang_members where hang_id = p_hang_id and user_id = p_new_owner_id) then
    raise exception 'The new owner must already be a server member';
  end if;

  update public.hang_members set role = 'Member' where hang_id = p_hang_id and user_id = current_owner_id;
  update public.hang_members set role = 'Owner' where hang_id = p_hang_id and user_id = p_new_owner_id;
  update public.hangs set owner_id = p_new_owner_id where id = p_hang_id;
end;
$$;

revoke all on function public.transfer_hang_ownership(text, uuid) from public;
grant execute on function public.transfer_hang_ownership(text, uuid) to authenticated;

notify pgrst, 'reload schema';
