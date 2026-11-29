alter table public.hangs
  add column if not exists is_verified boolean not null default false;

create or replace function public.site_admin_list_servers()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare result jsonb;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('Admin', 'Owner')) then
    raise exception 'Only website administrators can view the server registry';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', h.id, 'name', h.name, 'owner_id', h.owner_id,
    'owner_username', owner_profile.username, 'created_at', h.created_at,
    'is_verified', h.is_verified,
    'member_count', (select count(*) from public.hang_members hm where hm.hang_id = h.id),
    'voice_channel_ids', coalesce((select jsonb_agg(c.id) from public.channels c where c.hang_id = h.id and c.type = 'voice'), '[]'::jsonb)
  ) order by h.created_at desc), '[]'::jsonb)
    into result
  from public.hangs h left join public.profiles owner_profile on owner_profile.id = h.owner_id;
  return result;
end $$;

create or replace function public.site_admin_verify_server(p_server_id text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  actor_role text;
  server_name text;
begin
  select role into actor_role from public.profiles where id = auth.uid();
  if actor_role is distinct from 'Owner' then
    raise exception 'Only the website owner may verify servers';
  end if;

  update public.hangs
  set is_verified = true
  where id = trim(p_server_id)
  returning name into server_name;

  if not found then raise exception 'Server ID not found: %', p_server_id; end if;

  return jsonb_build_object('message', 'Verified server ' || server_name, 'server_id', trim(p_server_id), 'is_verified', true);
end $$;

revoke all on function public.site_admin_list_servers() from public;
revoke all on function public.site_admin_verify_server(text) from public;
grant execute on function public.site_admin_list_servers() to authenticated;
grant execute on function public.site_admin_verify_server(text) to authenticated;

notify pgrst, 'reload schema';
