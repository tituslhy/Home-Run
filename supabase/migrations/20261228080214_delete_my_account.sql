-- "Delete my account": removes the signed-in person's login, and their records go with it.
-- The powerful half lives in a schema the internet cannot reach.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create function private.delete_my_account() returns void
language sql security definer set search_path = ''
as $$ delete from auth.users where id = (select auth.uid()) $$;

create function public.delete_my_account() returns void
language sql security invoker set search_path = ''
as $$ select private.delete_my_account() $$;

revoke execute on function private.delete_my_account(), public.delete_my_account() from public, anon;
grant execute on function private.delete_my_account(), public.delete_my_account() to authenticated;
