-- Lets the Claude app read your workouts and add walks and rides, with a key you make in Backstage.
-- Only the key's SHA-256 is kept. Deleting the row cuts Claude off at once.
create table public.claude_keys (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  fingerprint text not null unique check (fingerprint ~ '^[0-9a-f]{64}$'),
  tz text not null check (octet_length(tz) <= 64),
  created_at timestamptz not null default now()
);
alter table public.claude_keys enable row level security;
revoke all on public.claude_keys from public, anon, authenticated;
grant select, insert, update, delete on public.claude_keys to authenticated;
create policy "read your own key" on public.claude_keys for select to authenticated using ((select auth.uid()) = user_id);
create policy "add your own key" on public.claude_keys for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "change your own key" on public.claude_keys for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "delete your own key" on public.claude_keys for delete to authenticated using ((select auth.uid()) = user_id);

-- Who the connector (supabase/functions/claude) becomes before it touches anyone's records. It can read and add, and
-- there is nothing here that lets it change or delete, whatever the connector's code says. Needs Postgres 16 or newer.
create role claude_connector nologin;
grant claude_connector to postgres with set true, inherit false;
grant usage on schema public to claude_connector;
grant select, insert on public.gigs to claude_connector;
grant select on public.profiles to claude_connector;

-- The connector names the owner for one transaction at a time. Without a name, every rule below matches nothing.
create policy "claude reads gigs" on public.gigs for select to claude_connector
  using (user_id = (select nullif(current_setting('dadband.owner', true), '')::uuid));
create policy "claude reads the profile" on public.profiles for select to claude_connector
  using (user_id = (select nullif(current_setting('dadband.owner', true), '')::uuid));
-- Walks and rides only, and signed. A missing kind or name is a no, not a maybe.
create policy "claude adds walks and rides" on public.gigs for insert to claude_connector
  with check (
    user_id = (select nullif(current_setting('dadband.owner', true), '')::uuid)
    and coalesce(details ->> 'kind' in ('walk', 'bike'), false)
    and coalesce(details ->> 'by' = 'claude', false)
  );
