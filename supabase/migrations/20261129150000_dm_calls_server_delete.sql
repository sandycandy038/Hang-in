-- Private, realtime WebRTC signaling for one-to-one direct message calls.
create table if not exists public.dm_call_signals (
  id uuid primary key default gen_random_uuid(),
  call_id uuid not null,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  signal_type text not null check (signal_type in ('invite', 'accept', 'reject', 'offer', 'answer', 'ice', 'hangup')),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint dm_call_signals_distinct_users check (sender_id <> recipient_id),
  constraint dm_call_signals_payload_size check (octet_length(payload::text) <= 65536)
);

create index if not exists dm_call_signals_participants_created_idx
  on public.dm_call_signals (sender_id, recipient_id, created_at desc);

alter table public.dm_call_signals enable row level security;
drop policy if exists dm_call_signals_participant_read on public.dm_call_signals;
create policy dm_call_signals_participant_read on public.dm_call_signals
  for select to authenticated
  using (auth.uid() = sender_id or auth.uid() = recipient_id);

drop policy if exists dm_call_signals_authenticated_insert on public.dm_call_signals;
create policy dm_call_signals_authenticated_insert on public.dm_call_signals
  for insert to authenticated
  with check (auth.uid() = sender_id and auth.uid() <> recipient_id);

drop policy if exists dm_call_signals_participant_delete on public.dm_call_signals;
create policy dm_call_signals_participant_delete on public.dm_call_signals
  for delete to authenticated
  using (auth.uid() = sender_id or auth.uid() = recipient_id);

grant select, insert, delete on public.dm_call_signals to authenticated;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'dm_call_signals'
     ) then
    alter publication supabase_realtime add table public.dm_call_signals;
  end if;
end $$;

-- Remove old ICE/SDP blobs opportunistically so the signaling table stays small.
create or replace function public.prune_old_dm_call_signals()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.dm_call_signals where created_at < now() - interval '1 day';
  return new;
end;
$$;

revoke all on function public.prune_old_dm_call_signals() from public, anon, authenticated;

drop trigger if exists prune_old_dm_call_signals_after_insert on public.dm_call_signals;
create trigger prune_old_dm_call_signals_after_insert
  after insert on public.dm_call_signals
  for each row execute function public.prune_old_dm_call_signals();

-- Let a server owner permanently remove their own server and dependent rows.
create or replace function public.delete_owned_hang(p_hang_id text)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;

  delete from public.hangs
  where id = p_hang_id and owner_id = auth.uid();

  if not found then
    raise exception 'server not found or you are not its owner';
  end if;
end;
$$;

revoke all on function public.delete_owned_hang(text) from public;
grant execute on function public.delete_owned_hang(text) to authenticated;

notify pgrst, 'reload schema';
