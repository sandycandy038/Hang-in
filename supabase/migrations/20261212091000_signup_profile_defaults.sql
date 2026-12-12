-- Keep the auth.users signup trigger aligned with the fields expected by profiles.
create or replace function public.create_member_profile_for_auth_user()
returns trigger language plpgsql security definer set search_path=public,auth as $$
declare base_name text; safe_name text;
begin
  base_name:=nullif(btrim(coalesce(new.raw_user_meta_data->>'username','')),'');
  if base_name is null then base_name:=coalesce(nullif(split_part(coalesce(new.email,''),'@',1),''),'user'); end if;
  safe_name:=left(base_name,40);
  if exists(select 1 from public.profiles p where lower(p.username)=lower(safe_name)) then
    safe_name:=left(base_name,31)||'_'||substr(replace(new.id::text,'-',''),1,8);
  end if;
  insert into public.profiles(id,username,full_name,role,avatar_url,stars_count)
  values(
    new.id,
    safe_name,
    safe_name,
    'Member',
    coalesce(nullif(new.raw_user_meta_data->>'avatar_url',''),'hangin-icon.png'),
    10
  )
  on conflict(id) do nothing;
  return new;
end $$;

drop trigger if exists create_member_profile_after_signup on auth.users;
create trigger create_member_profile_after_signup after insert on auth.users
for each row execute function public.create_member_profile_for_auth_user();
revoke all on function public.create_member_profile_for_auth_user() from public,anon,authenticated;

notify pgrst,'reload schema';
