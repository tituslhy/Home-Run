-- One gentle notification a week at most, only after a few quiet days, and only for people who switched it on.
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- One row per person, so one phone at a time. Switching off empties the address and keeps sent_at,
-- so off-and-on again can't earn a second nudge in the same week.
create table public.nudges (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  -- The server posts to this address, so it may only be a real push service.
  endpoint text check (octet_length(endpoint) <= 1000 and endpoint ~ '^https://([a-z0-9-]+\.push\.apple\.com|fcm\.googleapis\.com|([a-z0-9-]+\.)?push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)/'),
  hour smallint not null default 19 check (hour between 0 and 23),
  tz text not null check (octet_length(tz) <= 64),
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.nudges enable row level security;
revoke all on public.nudges from public, anon, authenticated;
grant select on public.nudges to authenticated;
grant insert (user_id, endpoint, hour, tz), update (user_id, endpoint, hour, tz) on public.nudges to authenticated; -- never sent_at
create policy "read your own nudge" on public.nudges for select to authenticated using ((select auth.uid()) = user_id);
create policy "switch on your own nudge" on public.nudges for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "change your own nudge" on public.nudges for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Who is due: it is the hour they picked, 4 or more days since the last gig, and 7 or more since the last nudge.
-- Joining pg_timezone_names means a made-up time zone is never due, instead of breaking the job for everyone.
create function private.due_nudges(at timestamptz default now())
returns table (user_id uuid, endpoint text, sent_at timestamptz)
language sql stable security invoker set search_path = ''
as $$
  select n.user_id, n.endpoint, n.sent_at
  from public.nudges n
  join pg_catalog.pg_timezone_names z on z.name = n.tz
  cross join lateral (
    select coalesce(max(g.played_at), n.created_at) as played from public.gigs g where g.user_id = n.user_id and g.played_at <= at
  ) last
  where n.endpoint is not null
    and extract(hour from at at time zone 'UTC' + z.utc_offset) = n.hour
    and (at at time zone 'UTC' + z.utc_offset)::date - (last.played at time zone 'UTC' + z.utc_offset)::date >= 4
    and (n.sent_at is null or (at at time zone 'UTC' + z.utc_offset)::date - (n.sent_at at time zone 'UTC' + z.utc_offset)::date >= 7)
$$;

-- Marks them as sent before anything goes out, so two runs at once can't both send. "before" lets a refused one be put back.
create function private.claim_due_nudges(at timestamptz default now())
returns table (user_id uuid, endpoint text, before timestamptz)
language sql volatile security invoker set search_path = ''
as $$
  update public.nudges n set sent_at = at
  from private.due_nudges(at) d
  where n.user_id = d.user_id and n.sent_at is not distinct from d.sent_at
  returning n.user_id, n.endpoint, d.sent_at
$$;

-- The password between the clock and the sender. Made here, kept in the vault, never in the code.
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'nudge_bell', 'Lets the hourly job call the nudge function')
where not exists (select 1 from vault.secrets where name = 'nudge_bell');

create function private.ring_nudges() returns bigint
language sql volatile security invoker set search_path = ''
as $$
  select net.http_post(
    url := 'https://omezwcmiiagkafnuqcjp.supabase.co/functions/v1/nudge',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-nudge-bell', (select decrypted_secret from vault.decrypted_secrets where name = 'nudge_bell'))
  )
$$;

revoke execute on function private.due_nudges(timestamptz), private.claim_due_nudges(timestamptz), private.ring_nudges() from public, anon, authenticated;

-- Every hour, but the sender is only woken when somebody is due.
select cron.schedule('nudges', '0 * * * *', $$select private.ring_nudges() where exists (select 1 from private.due_nudges())$$);
