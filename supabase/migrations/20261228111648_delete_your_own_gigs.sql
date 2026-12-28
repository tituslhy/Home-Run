-- People can delete a gig, but only their own.
grant delete on public.gigs to authenticated;
create policy "delete your own gigs" on public.gigs for delete to authenticated using ((select auth.uid()) = user_id);
