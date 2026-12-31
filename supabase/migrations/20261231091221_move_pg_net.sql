-- Supabase's security check wants extensions kept out of the public schema. Nothing but the nudges uses this one.
drop extension pg_net;
create extension pg_net with schema extensions;
