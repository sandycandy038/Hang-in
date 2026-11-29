-- Repair old messages whose server id does not match their channel.
update public.messages as message
set hang_id = channel.hang_id
from public.channels as channel
where message.channel_id = channel.id
  and message.hang_id is distinct from channel.hang_id;

create index if not exists messages_hang_channel_created_idx
  on public.messages (hang_id, channel_id, created_at);

create or replace function public.validate_hang_message_channel()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  expected_hang_id public.channels.hang_id%type;
begin
  select hang_id into expected_hang_id
  from public.channels
  where id = new.channel_id;

  if not found then
    raise exception 'Message channel does not exist';
  end if;

  if new.hang_id is null then
    new.hang_id := expected_hang_id;
  elsif new.hang_id is distinct from expected_hang_id then
    raise exception 'Message server must match its channel server';
  end if;

  return new;
end;
$$;

drop trigger if exists validate_hang_message_channel on public.messages;
create trigger validate_hang_message_channel
before insert or update of hang_id, channel_id on public.messages
for each row execute function public.validate_hang_message_channel();
