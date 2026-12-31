// Woken by the hourly job in the database (private.ring_nudges), and by nobody else.
import postgres from 'npm:postgres@3.4.7';
import { makeKeys, matches, send } from './send.js';

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 1 });
const secret = async (name: string) => (await sql`select decrypted_secret from vault.decrypted_secrets where name = ${name}`)[0]?.decrypted_secret;

/** Made the first time this runs, so no person ever has to see or copy the private half. */
async function keys() {
  const saved = await secret('nudge_keys');
  if (saved) return JSON.parse(saved);
  const made = await makeKeys();
  await sql`select vault.create_secret(${JSON.stringify(made)}, 'nudge_keys', 'Signs phone nudges. Replacing it switches everyone off.')`; // names are unique, so a second copy fails
  return made;
}

Deno.serve(async (req) => {
  if (!await matches(req.headers.get('x-nudge-bell'), await secret('nudge_bell'))) return new Response('Not for you', { status: 401 });
  const signing = await keys();
  const count: Record<string, number> = { sent: 0, gone: 0, refused: 0, unsure: 0 };
  for (const { user_id, endpoint, before } of await sql`select * from private.claim_due_nudges()`) {
    const result = await send(endpoint, signing, Deno.env.get('SUPABASE_URL')!);
    if (result === 'gone') await sql`update public.nudges set endpoint = null, sent_at = ${before} where user_id = ${user_id} and endpoint = ${endpoint}`;
    if (result === 'refused') await sql`update public.nudges set sent_at = ${before} where user_id = ${user_id}`;
    count[result]++;
  }
  console.log('nudges', JSON.stringify(count));
  return Response.json({ ...count, publicKey: signing.publicKey }); // the public half is meant to be public
});
