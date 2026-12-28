# Login and synced records

## Why
Dad Band will live at a web address that other people can open, so records need an owner. They should
also survive a lost phone and match on every device.

**Not goals:** social features, open sign-up, server code of our own.
**It has failed if** a basement gig is lost or blocked, or anyone can read someone else's records.

## Approaches
1. **Supabase: login and Postgres together (chosen).** The app talks to it directly and the database
   enforces who sees what. Trade-off: the access rules must be right, so they get their own tests.
2. A separate login service, database and API. More control, but three things to run for one small app.
3. Phone storage only. Rejected by the owner: no accounts, and records are stuck on one device.

## Design
**Who.** Invite-only. Public sign-up is off in Supabase. The owner is the first account.

**Login page.** Same poster, email, password, one button. The password goes straight to Supabase and the
app never stores it. A wrong email and a wrong password get the same message, so the page never reveals
who has an account. Emailed codes were the first choice, but Supabase only allows the code email once an
email service is connected. That comes with step 2, along with "forgot my password".

**In the gym.** Signing in needs signal once. After that the app opens and plays offline. Gigs save on
the phone first, then upload when there is signal. Waiting gigs are never dropped.

**Data.**

| Table | Holds | Rule |
| --- | --- | --- |
| `gigs` | one row per gig: owner, unique id, date, details | add and read your own, never edited |
| `profiles` | one row per person: exercise targets and settings | read and change your own, newest wins |

- Heat, venues, the week and the forecast are still worked out from gigs, never stored.
- The girls' names stay on the phone and are never uploaded.
- Row level security on both tables. Signed-out visitors get no access at all. Size limits on details.
- Downloaded records go through the same `clean()` check as a restored backup.
- The helper function Supabase warned about is closed to the public.

**First login.** Records already on the phone are added to the account once, without duplicates.

**Backstage.** Adds the signed-in email, sync status, "Sign out" and "Delete my account". Sign out
clears this device, and warns first if gigs are still waiting to upload. Delete removes the login and
every record, after a confirmation. The copyable backup stays.

**Library.** The official Supabase client, stored in the repo at a fixed version so it works offline.
Only the project URL and publishable key are in the code. No secret key, ever.

## Checks
- Access rules tested in the database: person A cannot read, add, change or delete as person B, and a
  signed-out visitor sees nothing.
- Unit tests: offline queue, no duplicates, two devices, first login, names never uploaded.
- Supabase's security check is clean. A real sign-in by the owner before it is called done.

## Growing it
Only step 1 is being built now. Nothing in it should need a rewrite for step 2.
1. **Owner only.** Login, sync, sign out, delete account. Public sign-up stays off.
2. **Friends, free of charge.** Self sign-up with an invite code, checked by the database and not just
   the page. Needs custom SMTP, a privacy note, a "not medical advice" line, and a first-time setup:
   sore spots, equipment, who is in the band.
3. **Anyone.** Open sign-up, with bot protection, usage limits and a check on the free plan's limits.

## Limits
- Built-in email reaches only members of the Supabase team and is rate limited. Inviting anyone else
  needs an email service (custom SMTP) first. https://supabase.com/docs/guides/auth/auth-smtp
