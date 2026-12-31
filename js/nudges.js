// Phone notifications: a nudge at most once a week, after a few quiet days. The sending happens in supabase/functions/nudge.
const KEY = 'BBjA2bJJyY-JZ0xBtsVf3QGRWS1LCuNiAoONUh5Zf0_s4qgypzycrH2E3WMITgHgkky3-fNatddV9ODaxJj_iHo'; // meant to be public: it only lets the phone recognise our sender
const TABLE = 'nudges';
const isOffline = (e) => /fetch|network|load failed/i.test(e?.message ?? '');

export class Nudges {
  constructor({ client, browser = globalThis }) { Object.assign(this, { client, browser }); }

  /** 'ok', 'install' (an iPhone only allows this from the Home Screen) or 'no'. */
  support() {
    const { navigator: n, PushManager, Notification } = this.browser;
    if (this.client && n?.serviceWorker && PushManager && Notification) return 'ok';
    return /iPhone|iPad/.test(n?.userAgent) || (n?.platform === 'MacIntel' && n.maxTouchPoints > 1) ? 'install' : 'no';
  }
  async #here() { return (await this.browser.navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() ?? null; }
  async #user() { return (await this.client.auth.getSession()).data.session?.user.id; }

  /** Is it on for this phone, and at what hour? `why` says what is in the way, if anything. */
  async state() {
    if (this.support() !== 'ok') return { on: false, why: this.support() };
    try {
      if (!await this.#user()) return { on: false, why: 'signin' };
      const [sub, { data, error }] = await Promise.all([this.#here(), this.client.from(TABLE).select('endpoint,hour').maybeSingle()]);
      return error ? { on: false, why: 'unsure' } : { on: !!sub && data?.endpoint === sub.endpoint, hour: data?.hour };
    } catch { return { on: false, why: 'unsure' }; }
  }

  /** Call it straight from a tap: iPhones only let you ask then. One phone at a time, so the newest one wins. */
  async on(hour) {
    try {
      if (await this.browser.Notification.requestPermission() !== 'granted') return 'denied';
      const user_id = await this.#user();
      if (!user_id) return 'signin';
      const phone = await this.browser.navigator.serviceWorker.ready;
      const { endpoint } = await phone.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: KEY });
      const { error } = await this.client.from(TABLE).upsert({ user_id, endpoint, hour, tz: Intl.DateTimeFormat().resolvedOptions().timeZone }, { onConflict: 'user_id' });
      if (error) { await this.drop(); return isOffline(error) ? 'offline' : 'error'; }
      await phone.showNotification('Dad Band', { body: 'Nudges are on. They look like this.', icon: 'icons/icon-192.png', tag: 'nudge' }).catch(() => {});
      return 'ok';
    } catch (e) { return isOffline(e) ? 'offline' : 'error'; }
  }
  async setHour(hour) {
    try {
      const sub = await this.#here();
      const { error } = await this.client.from(TABLE).update({ hour, tz: Intl.DateTimeFormat().resolvedOptions().timeZone }).eq('endpoint', sub?.endpoint ?? '');
      return error ? (isOffline(error) ? 'offline' : 'error') : 'ok';
    } catch (e) { return isOffline(e) ? 'offline' : 'error'; }
  }
  /** Off works with no signal too: this phone stops listening, and the sender forgets an address nobody answers. */
  async off() {
    let sub = null;
    try { sub = await this.#here(); } catch { /* never switched on */ }
    if (!sub) return;
    try { await this.client.from(TABLE).update({ endpoint: null }).eq('endpoint', sub.endpoint); } catch { /* no signal */ }
    await this.drop();
  }
  async drop() { try { await (await this.#here())?.unsubscribe(); } catch { /* already gone */ } }
}
