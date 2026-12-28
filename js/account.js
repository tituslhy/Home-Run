// Talks to Supabase. The phone always has its own copy, so nothing in here can stop a gig.
import { clean } from './store.js';
import { canUse, fromRow, mergeGigs, pickProfile, toProfile, toRow, waiting } from './sync.js';

const URL = 'https://omezwcmiiagkafnuqcjp.supabase.co';
const PUBLIC_KEY = 'sb_publishable_gKbgLBXcrpSN4zYN-qK2Lw_w-d3u01B'; // meant to be public: the database rules do the guarding
const KEY = 'dadband.account.v1', SESSION = 'dadband.session', PAGE = 500;

export const connect = (lib = globalThis.supabase) => lib?.createClient(URL, PUBLIC_KEY, { auth: { storageKey: SESSION, detectSessionInUrl: false } });

const HIDDEN = ['otp_disabled', 'signup_disabled', 'user_not_found']; // no such person, which we don't reveal
const REASON = { over_email_send_rate_limit: 'wait', over_request_rate_limit: 'wait', email_address_not_authorized: 'unauthorised', otp_expired: 'wrong' };
const isOffline = (e) => e?.name === 'AuthRetryableFetchError' || /fetch|network|load failed/i.test(e?.message ?? '');
const why = (e) => (isOffline(e) ? 'offline' : REASON[e?.code] ?? 'error');
const must = ({ data, error }) => { if (error) throw error; return data; };

export class Account {
  constructor({ client, storage = globalThis.localStorage, getState, setState, onChange = () => {} }) {
    Object.assign(this, { client, storage, getState, setState, onChange, phase: 'idle' });
    let saved = {};
    try { saved = JSON.parse(storage.getItem(KEY)) ?? {}; } catch { /* start again */ }
    this.meta = { owner: null, email: '', sent: [], first: true, base: null, asked: '', ...saved };
  }
  note(more) {
    Object.assign(this.meta, more);
    try { this.storage.setItem(KEY, JSON.stringify(this.meta)); } catch { /* full: we just sync more than needed */ }
  }
  move(phase) { this.phase = phase; this.onChange(); return phase; }
  status() {
    const { owner, email, asked, sent } = this.meta;
    return { owner, email, asked, phase: this.phase, waiting: owner ? waiting(this.getState().gigs, sent).length : 0 };
  }

  async sendCode(raw) {
    const email = raw.trim().toLowerCase();
    if (!this.client) return 'offline';
    try {
      const { error } = await this.client.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
      if (error && !HIDDEN.includes(error.code)) return why(error);
    } catch (e) { return why(e); }
    this.note({ asked: email }); // phones may reload the app while you are off reading the email
    return 'sent';
  }
  async enterCode(email, code) {
    if (!this.client) return 'offline';
    try {
      const { data, error } = await this.client.auth.verifyOtp({ email, token: code.replace(/\s/g, ''), type: 'email' });
      if (error) return why(error);
      const id = data.user.id;
      if (!canUse(this.meta.owner, id)) { await this.client.auth.signOut({ scope: 'local' }); return 'other'; }
      this.note({ owner: id, email, asked: '' });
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
      const there = [...rows.map((r) => r.id), ...await this.#push(waiting(this.getState().gigs, rows.map((r) => r.id)))];
      const before = JSON.stringify(toProfile(this.getState()));
      const winner = pickProfile({ remote, dirty: before !== this.meta.base, first: this.meta.first });
      if (winner === 'local') must(await this.client.from('profiles').upsert({ user_id: owner, details: JSON.parse(before), updated_at: new Date().toISOString() }, { onConflict: 'user_id' }));

      // Nothing below waits, so a gig that finished meanwhile cannot slip through.
      if (this.meta.owner !== owner) return this.move('idle');
      const now = this.getState();
      const untouched = JSON.stringify(toProfile(now)) === before;
      const theirs = clean({ gigs: rows.flatMap((r) => { try { return [fromRow(r)]; } catch { return []; } }) }).gigs;
      const useRemote = winner === 'remote' && (untouched || this.meta.first);
      const next = { ...(useRemote ? clean({ ...now, ...toProfile(remote) }) : now), gigs: mergeGigs(now.gigs, theirs) };
      this.setState(next);
      this.note({ sent: there, first: false, base: useRemote ? JSON.stringify(toProfile(next)) : winner === 'local' ? before : this.meta.base });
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

  /** The only two ways records ever leave this phone. */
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
    this.storage.removeItem(KEY); this.storage.removeItem(SESSION);
    this.meta = { owner: null, email: '', sent: [], first: true, base: null, asked: '' };
    this.setState(clean(null));
    this.move('idle');
  }
}
