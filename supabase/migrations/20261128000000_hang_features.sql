-- Channel visibility and message reactions used by HangView.
alter table public.channels
  add column if not exists allowed_roles jsonb;

alter table public.messages
  add column if not exists reactions jsonb not null default '{}'::jsonb;

create index if not exists messages_hang_channel_created_idx
  on public.messages (hang_id, channel_id, created_at);

alter table public.classified_reports
  add column if not exists admin_message text;

alter table public.profiles
  add column if not exists chat_muted_until timestamptz,
  add column if not exists media_muted_until timestamptz,
  add column if not exists banned_until timestamptz,
  add column if not exists is_permanently_banned boolean not null default false;

comment on column public.channels.allowed_roles is
  'JSON array of hang_roles.name values allowed to view the channel; null/empty means all members.';
comment on column public.messages.reactions is
  'JSON object mapping emoji to arrays of profile user ids.';
comment on column public.classified_reports.admin_message is
  'Private moderation note visible to administrators in the report dashboard.';

create or replace function public.admin_apply_penalty(
  p_report_id uuid,
  p_user_id uuid,
  p_penalty_type text,
  p_duration_hours integer default 24
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role in ('Admin', 'Owner')) then
    raise exception 'Only an application admin can apply penalties';
  end if;
  if p_penalty_type not in ('chat_mute', 'media_mute', 'temp_ban', 'perm_ban') then
    raise exception 'Invalid penalty type';
  end if;
  if p_penalty_type <> 'perm_ban' and (p_duration_hours is null or p_duration_hours < 1 or p_duration_hours > 8760) then
    raise exception 'Duration must be between 1 and 8760 hours';
  end if;

  update public.profiles set
    chat_muted_until = case when p_penalty_type = 'chat_mute' then now() + make_interval(hours => p_duration_hours) else chat_muted_until end,
    media_muted_until = case when p_penalty_type = 'media_mute' then now() + make_interval(hours => p_duration_hours) else media_muted_until end,
    banned_until = case when p_penalty_type = 'temp_ban' then now() + make_interval(hours => p_duration_hours) else banned_until end,
    is_permanently_banned = case when p_penalty_type = 'perm_ban' then true else is_permanently_banned end
  where id = p_user_id;
  if not found then raise exception 'Target profile not found'; end if;

  update public.classified_reports set status = 'resolved' where id = p_report_id;
  if not found then raise exception 'Report not found'; end if;
end;
$$;

create or replace function public.admin_revert_penalty(p_report_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role in ('Admin', 'Owner')) then
    raise exception 'Only an application admin can revert penalties';
  end if;
  update public.profiles set
    chat_muted_until = null,
    media_muted_until = null,
    banned_until = null,
    is_permanently_banned = false
  where id = p_user_id;
  if not found then raise exception 'Target profile not found'; end if;
  update public.classified_reports set status = 'pending' where id = p_report_id;
  if not found then raise exception 'Report not found'; end if;
end;
$$;

revoke all on function public.admin_apply_penalty(uuid, uuid, text, integer) from public;
revoke all on function public.admin_revert_penalty(uuid, uuid) from public;
grant execute on function public.admin_apply_penalty(uuid, uuid, text, integer) to authenticated;
grant execute on function public.admin_revert_penalty(uuid, uuid) to authenticated;

notify pgrst, 'reload schema';
