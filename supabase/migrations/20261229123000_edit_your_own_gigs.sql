-- People can correct what they did in a gig, but only their own, and only the details.
grant update (details) on public.gigs to authenticated;
create policy "edit your own gigs" on public.gigs for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
