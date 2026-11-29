-- Record join dates for new memberships so server profile cards can show them.
-- Existing memberships remain null because their true historical join date is unknown.
alter table public.hang_members
  add column if not exists joined_at timestamptz;

alter table public.hang_members
  alter column joined_at set default now();

notify pgrst, 'reload schema';
