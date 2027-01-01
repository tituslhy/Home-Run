// Talks to Supabase. The phone always has its own copy, so nothing in here can stop a gig.
import { clean, DRAFT } from './store.js';
import { canUse, fromRow, gigId, mergeGigs, mergeProfile, same, toProfile, toRow, waiting } from './sync.js';
import { targetsFrom } from './targets.js';

const URL = 'https://omezwcmiiagkafnuqcjp.supabase.co';
const PUBLIC_KEY = 'sb_publishable_gKbgLBXcrpSN4zYN-qK2Lw_w-d3u01B'; // meant to be public: the database rules do the guarding
const KEY = 'dadband.account.v1', SESSION = 'dadband.session', PAGE = 500;

export const connect = (lib = globalThis.supabase) => lib?.createClient(URL, PUBLIC_KEY, { auth: { storageKey: SESSION, detectSessionInUrl: false } });

const REASON = { invalid_credentials: 'wrong', email_not_confirmed: 'unconfirmed', over_request_rate_limit: 'wait' };
const isOffline = (e) => e?.name === 'AuthRetryableFetchError' || /fetch|network|load failed/i.test(e?.message ?? '');
const why = (e) => (isOffline(e) ? 'offline' : REASON[e?.code] ?? 'error');
const must = ({ data, error }) => { if (error) throw error; return data; };

export class Account {
  constructor({ client, storage = globalThis.localStorage, getState, setState, onChange = () => {} }) {
    Object.assign(this, { client, storage, getState, setState, onChange, phase: 'idle' });
    let saved = {};
    try { saved = JSON.parse(storage.getItem(KEY)) ?? {}; } catch { /* start again */ }
    this.meta = { owner: null, email: '', sent: [], edits: {}, base: null, ...saved };
  }
  note(more) {
    Object.assign(this.meta, more);
    try { this.storage.setItem(KEY, JSON.stringify(this.meta)); } catch { /* full: we just sync more than needed */ }
  }
  move(phase) { this.phase = phase; this.onChange(); return phase; }
  status() {
    const { owner, email, sent, edits } = this.meta;
    return { owner, email, phase: this.phase, waiting: owner ? waiting(this.getState().gigs, sent, edits).length : 0 };
  }

  async signIn(raw, password) {
    const email = raw.trim().toLowerCase();
    if (!this.client) return 'offline';
    try {
      const { data, error } = await this.client.auth.signInWithPassword({ email, password });
      if (error) return why(error);
      const id = data.user.id;
      if (!canUse(this.meta.owner, id)) { await this.client.auth.signOut({ scope: 'local' }); return 'other'; }
      this.note({ owner: id, email });
      return 'ok';
    } catch (e) { return why(e); }
  }

  sync() { return (this.running ??= this.#sync().finally(() => { this.running = null; })); }
  async #sync() {
    const { owner } = this.meta;
    if (!owner) return this.move('idle');
    if (!this.client) return this.move('offline');
    this.move('syncing');
    try {
      const { session } = must(await this.client.auth.getSession());
      if (session?.user.id !== owner) return this.move('signin');
      const rows = await this.#pull();
      let remote = must(await this.client.from('profiles').select('details').maybeSingle())?.details;
      const here = new Set(rows.map((r) => r.id)), gone = new Set(this.meta.sent.filter((id) => !here.has(id))); // deleted on another device
      if (gone.size) this.setState(clean({ ...this.getState(), gigs: this.getState().gigs.filter((g) => !gone.has(gigId(g))) }));
      const edits = Object.fromEntries(rows.filter((r) => r.details?.edited).map((r) => [r.id, r.details.edited]));
      const fresh = this.getState().gigs.filter((g) => !here.has(gigId(g))), added = await this.#push(fresh);
      // Keep the versions that actually reached the server. Another edit can arrive while we wait.
      const accepted = fresh.filter((g) => added.includes(gigId(g)));
      for (const g of accepted) if (g.edited) edits[gigId(g)] = g.edited;
      const there = [...here, ...added];
      for (const g of waiting(this.getState().gigs.filter((x) => here.has(gigId(x))), there, edits)) {
        const { id, details } = toRow(g), { error } = await this.client.from('gigs').update({ details }).eq('id', id);
        if (!error) {
          edits[id] = g.edited;
          accepted.push(g);
        } else if (isOffline(error)) throw error; // anything else: it stays on the phone and tries again next time
      }
      const cleared = gone.size && !rows.length; // the last record was deleted: targets start fresh everywhere
      if (!cleared) this.note({ sent: there, edits });
      const saved = remote;
      if (cleared && remote) { const { forecast, ...rest } = remote; remote = rest; }
      const before = structuredClone(toProfile(this.getState())); // a copy: a tap changes the original while we wait
      const theirs = clean({ gigs: rows.flatMap((r) => { try { return [fromRow(r)]; } catch { return []; } }) }).gigs;
      const merged = mergeProfile(this.meta.base, before, remote);
      // Older clients still expect progress in the profile. Only uploaded history goes into it.
      merged.progress = targetsFrom(mergeGigs(accepted, theirs));
      if (!same(merged, saved)) must(await this.client.from('profiles').upsert({ user_id: owner, details: merged, updated_at: new Date().toISOString() }, { onConflict: 'user_id' }));

      // Nothing below waits, so a gig or a tap that happened meanwhile cannot slip through.
      if (this.meta.owner !== owner) return this.move('idle');
      const now = this.getState();
      const gigs = mergeGigs(now.gigs, theirs), profile = mergeProfile(before, toProfile(now), merged);
      this.setState(clean({ ...now, forecast: undefined, ...profile, names: now.names, gigs }));
      this.note({ sent: there, edits, base: merged });
      return this.move('synced');
    } catch (e) { return this.move(isOffline(e) ? 'offline' : 'error'); }
  }
  async #pull() {
    const rows = [];
    for (let last = '00000000-0000-0000-0000-000000000000'; ; last = rows.at(-1).id) { // by id, so a deletion between pages can't hide a row
      const page = must(await this.client.from('gigs').select('id,played_at,details').order('id').gt('id', last).limit(PAGE));
      rows.push(...page);
      if (page.length < PAGE) return rows;
    }
  }
  /** Uploads gigs and returns the ids that made it. A gig the database refuses never holds up the rest. */
  async #push(gigs) {
    const send = (rows) => this.client.from('gigs').upsert(rows, { onConflict: 'user_id,id', ignoreDuplicates: true });
    const done = [];
    for (let i = 0; i < gigs.length; i += 100) {
      const rows = gigs.slice(i, i + 100).map(toRow);
      const { error } = await send(rows);
      if (!error) { done.push(...rows.map((r) => r.id)); continue; }
      if (isOffline(error)) throw error;
      for (const r of rows) {
        const { error: e } = await send([r]);
        if (!e) done.push(r.id); else if (isOffline(e)) throw e;
      }
    }
    return done;
  }

  /** Deletes one record. It syncs first, so an out-of-date phone never decides anything from old news. */
  async remove(gig) {
    while (this.running) await this.running;
    return (this.running = this.#remove(gigId(gig)).finally(() => { this.running = null; }));
  }
  async #remove(id) {
    const without = () => { const now = this.getState(); return { ...now, gigs: now.gigs.filter((g) => gigId(g) !== id) }; };
    if (!this.meta.owner) {
      const next = without();
      this.setState(clean(next.gigs.length ? next : { ...next, forecast: undefined }));
      return 'ok';
    }
    const phase = await this.#sync();
    if (phase !== 'synced') return phase;
    try { must(await this.client.from('gigs').delete().eq('id', id)); } catch (e) { return isOffline(e) || !e.code ? 'unsure' : 'error'; } // no code: the answer never came from the database
    this.setState(without());
    await this.#sync(); // sees it is gone and tidies up; if the signal drops here, the next sync does it
    return 'ok';
  }

  /** The only two ways everything leaves this phone. */
  async signOut() {
    try { await this.client?.auth.signOut({ scope: 'local' }); } catch { /* no signal: forget the login here anyway */ }
    this.#forget();
  }
  async deleteAccount() {
    if (!this.client) return 'offline';
    try {
      const { session } = must(await this.client.auth.getSession());
      if (session?.user.id !== this.meta.owner) return 'signin';
      must(await this.client.rpc('delete_my_account'));
    } catch (e) { return why(e); }
    await this.signOut();
    return 'ok';
  }
  #forget() {
    for (const k of [KEY, SESSION, DRAFT]) this.storage.removeItem(k);
    this.meta = { owner: null, email: '', sent: [], edits: {}, base: null };
    this.setState(clean(null));
    this.move('idle');
  }
}
