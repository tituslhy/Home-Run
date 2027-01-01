-- A second key, for another of your apps (BellyAbs) to look at your workouts. It is separate from claude_keys, so
-- making or removing one never touches the other. The connector reads with it in a read-only transaction.
create table public.reader_keys (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  fingerprint text not null unique check (fingerprint ~ '^[0-9a-f]{64}$'),
  tz text not null check (octet_length(tz) <= 64),
  created_at timestamptz not null default now()
);
alter table public.reader_keys enable row level security;
revoke all on public.reader_keys from public, anon, authenticated;
grant select, insert, update, delete on public.reader_keys to authenticated;
create policy "read your own reader key" on public.reader_keys for select to authenticated using ((select auth.uid()) = user_id);
create policy "add your own reader key" on public.reader_keys for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "change your own reader key" on public.reader_keys for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "delete your own reader key" on public.reader_keys for delete to authenticated using ((select auth.uid()) = user_id);
