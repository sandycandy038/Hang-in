alter table public.messages
  add column if not exists reply_to jsonb;

comment on column public.messages.reply_to is
  'Snapshot of the message being replied to: id, user_id, username, and content.';

notify pgrst, 'reload schema';
