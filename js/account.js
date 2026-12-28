// Talks to Supabase. The phone always has its own copy, so nothing in here can stop a gig.
import { clean, DRAFT } from './store.js';
import { canUse, fromRow, gigId, mergeGigs, mergeProfile, same, toProfile, toRow, waiting } from './sync.js';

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
    this.meta = { owner: null, email: '', sent: [], base: null, ...saved };
  }
  note(more) {
    Object.assign(this.meta, more);
    try { this.storage.setItem(KEY, JSON.stringify(this.meta)); } catch { /* full: we just sync more than needed */ }
  }
  move(phase) { this.phase = phase; this.onChange(); return phase; }
  status() {
    const { owner, email, sent } = this.meta;
    return { owner, email, phase: this.phase, waiting: owner ? waiting(this.getState().gigs, sent).length : 0 };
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
      const remote = must(await this.client.from('profiles').select('details').maybeSingle())?.details;
      const here = new Set(rows.map((r) => r.id)), gone = new Set(this.meta.sent.filter((id) => !here.has(id))); // deleted on another device
      if (gone.size) this.setState({ ...this.getState(), gigs: this.getState().gigs.filter((g) => !gone.has(gigId(g))) });
      const there = [...rows.map((r) => r.id), ...await this.#push(waiting(this.getState().gigs, rows.map((r) => r.id)))];
      const before = structuredClone(toProfile(this.getState())); // a copy: a tap changes the original while we wait
      const merged = mergeProfile(this.meta.base, before, remote);
      if (!same(merged, remote)) must(await this.client.from('profiles').upsert({ user_id: owner, details: merged, updated_at: new Date().toISOString() }, { onConflict: 'user_id' }));

      // Nothing below waits, so a gig or a tap that happened meanwhile cannot slip through.
      if (this.meta.owner !== owner) return this.move('idle');
      const now = this.getState();
      const theirs = clean({ gigs: rows.flatMap((r) => { try { return [fromRow(r)]; } catch { return []; } }) }).gigs;
      this.setState(clean({ ...now, forecast: undefined, ...mergeProfile(before, toProfile(now), merged), names: now.names, gigs: mergeGigs(now.gigs, theirs) }));
      this.note({ sent: there, base: merged });
      return this.move('synced');
    } catch (e) { return this.move(isOffline(e) ? 'offline' : 'error'); }
  }
  async #pull() {
    const rows = [];
    for (let from = 0; ; from += PAGE) {
      const page = must(await this.client.from('gigs').select('id,played_at,details').order('played_at').order('id').range(from, from + PAGE - 1));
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

  /** Deletes one record from the account first and then from here, so it can't half happen and come back. */
  async remove(gig) {
    while (this.running) await this.running;
    return (this.running = this.#remove(gigId(gig)).finally(() => { this.running = null; }));
  }
  async #remove(id) {
    const { owner } = this.meta;
    const without = () => {
      const now = this.getState(), gigs = now.gigs.filter((g) => gigId(g) !== id);
      return gigs.length ? { ...now, gigs } : { ...now, gigs, progress: {}, forecast: undefined }; // a clean slate
    };
    if (owner) {
      if (!this.client) return 'offline';
      try {
        const { session } = must(await this.client.auth.getSession());
        if (session?.user.id !== owner) return 'signin';
        must(await this.client.from('gigs').delete().eq('id', id));
        this.note({ sent: this.meta.sent.filter((x) => x !== id) });
        const next = without();
        if (!next.gigs.length) {
          const details = structuredClone(toProfile(next));
          must(await this.client.from('profiles').upsert({ user_id: owner, details, updated_at: new Date().toISOString() }, { onConflict: 'user_id' }));
          this.note({ base: details });
        }
      } catch (e) { return why(e); }
    }
    this.setState(without());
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
    this.meta = { owner: null, email: '', sent: [], base: null };
    this.setState(clean(null));
    this.move('idle');
  }
}
