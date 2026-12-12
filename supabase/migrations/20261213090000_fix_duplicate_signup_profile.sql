-- The project already has a signup trigger that creates profiles. The extra
-- trigger introduced by the hardening migration attempted the same insert and
-- caused a duplicate profiles primary key during Auth signup.
drop trigger if exists create_member_profile_after_signup on auth.users;
drop function if exists public.create_member_profile_for_auth_user();

notify pgrst,'reload schema';
