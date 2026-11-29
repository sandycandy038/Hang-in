-- The site owner console adds points directly to profiles.hangin_points.
alter table public.profiles
  add column if not exists hangin_points bigint not null default 0;

notify pgrst, 'reload schema';
