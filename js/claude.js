// Lets the Claude app read your workouts and add walks and rides, with a key made on this phone.
// The account keeps only the key's fingerprint, so nobody can read the key back. The reading happens in supabase/functions/claude.
// A second, separate key (table 'reader_keys') lets another of your apps look, and do nothing else.
export const ADDRESS = 'https://omezwcmiiagkafnuqcjp.supabase.co/functions/v1/claude?forceFunctionRegion=ap-southeast-1';
const why = (e) => (e?.name === 'AuthRetryableFetchError' || /fetch|network|load failed/i.test(e?.message ?? '') ? 'offline' : 'error');
const hex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

export const makeKey = () => `dadband_${hex(crypto.getRandomValues(new Uint8Array(32)))}`;
export const fingerprint = async (key) => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))));

export class Claude {
  constructor({ client, table = 'claude_keys' }) { this.client = client; this.table = table; }
  async #user() {
    const { data, error } = await this.client.auth.getSession();
    if (error) throw error;
    return data.session?.user.id;
  }

  /** Is it on for this account? `why` says what is in the way, if anything. */
  async state() {
    if (!this.client) return { on: false, why: 'unsure' };
    try {
      if (!await this.#user()) return { on: false, why: 'signin' };
      const { data, error } = await this.client.from(this.table).select('created_at').maybeSingle();
      return error ? { on: false, why: 'unsure' } : { on: !!data };
    } catch { return { on: false, why: 'unsure' }; }
  }
  /** The key comes back once, and only after the account knows its fingerprint. A newer key replaces an older one. */
  async on() {
    if (!this.client) return { result: 'offline' };
    try {
      const user_id = await this.#user();
      if (!user_id) return { result: 'signin' };
      const key = makeKey(), tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const { error } = await this.client.from(this.table).upsert({ user_id, fingerprint: await fingerprint(key), tz }, { onConflict: 'user_id' });
      return error ? { result: why(error) } : { result: 'ok', key };
    } catch (e) { return { result: why(e) }; }
  }
  /** 'ok' only when the account says the key is gone. Anything else means Claude may still get in. */
  async off() {
    if (!this.client) return 'offline';
    try {
      const user_id = await this.#user();
      if (!user_id) return 'signin';
      const { error } = await this.client.from(this.table).delete().eq('user_id', user_id);
      return error ? why(error) : 'ok';
    } catch (e) { return why(e); }
  }
}
