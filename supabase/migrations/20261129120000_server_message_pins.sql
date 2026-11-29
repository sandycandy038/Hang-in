alter table public.messages
  add column if not exists is_pinned boolean not null default false,
  add column if not exists pinned_at timestamptz,
  add column if not exists pinned_by uuid;

create index if not exists messages_hang_pinned_created_idx
  on public.messages (hang_id, is_pinned, created_at desc)
  where is_pinned = true;
