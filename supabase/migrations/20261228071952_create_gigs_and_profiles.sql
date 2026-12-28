-- One row per finished gig. Added once, never edited.
create table public.gigs (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  played_at timestamptz not null,
  details jsonb not null check (jsonb_typeof(details) = 'object' and octet_length(details::text) <= 8192),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- One row per person: exercise targets and settings. The girls' names are refused here on purpose.
create table public.profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  details jsonb not null check (jsonb_typeof(details) = 'object' and not details ? 'names' and octet_length(details::text) <= 32768),
  updated_at timestamptz not null default now()
);

alter table public.gigs enable row level security;
alter table public.profiles enable row level security;

-- Signed-out visitors get nothing. Signed-in people get only what the app needs.
revoke all on public.gigs, public.profiles from public, anon, authenticated;
grant select, insert on public.gigs to authenticated;
grant select, insert, update on public.profiles to authenticated;

create policy "read your own gigs" on public.gigs for select to authenticated using ((select auth.uid()) = user_id);
create policy "add your own gigs" on public.gigs for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "read your own profile" on public.profiles for select to authenticated using ((select auth.uid()) = user_id);
create policy "add your own profile" on public.profiles for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "change your own profile" on public.profiles for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Supabase's automatic RLS helper does not need to be callable from the internet.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
