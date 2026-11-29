create or replace function public.prepare_official_hang()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if lower(trim(coalesce(new.name, ''))) in ('sc hang in', 'sandycandy hang in') then
    if auth.uid() is not null and not exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.role = 'Owner'
    ) then
      raise exception 'Only the website owner may use the official HangIn server name';
    end if;
    new.is_official := true;
    new.is_verified := true;
  end if;
  return new;
end $$;

do $$
declare official_hang record;
begin
  select h.id, h.owner_id into official_hang
  from public.hangs h
  where lower(trim(coalesce(h.name, ''))) in ('sc hang in', 'sandycandy hang in')
     or h.is_official = true
  order by h.is_official desc,
           case lower(trim(coalesce(h.name, ''))) when 'sc hang in' then 0 else 1 end,
           h.created_at asc nulls last
  limit 1;

  if not found then
    raise exception 'Could not find the official server. Expected a server named SC Hang In.';
  end if;

  update public.hangs
  set is_official = true, is_verified = true
  where id = official_hang.id;

  perform public.seed_official_hang_members(official_hang.id, official_hang.owner_id);
end $$;

notify pgrst, 'reload schema';
