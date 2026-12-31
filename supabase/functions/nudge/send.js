// Web Push without a message inside: the phone picks the words itself (see sw.js), so nothing about
// anyone's workouts goes through Apple or Google. That also means there is nothing to encrypt.
import { Buffer } from 'node:buffer';

const b64 = (bytes) => Buffer.from(bytes).toString('base64url');
const text = (s) => new TextEncoder().encode(s);
const CURVE = { name: 'ECDSA', namedCurve: 'P-256' };

export async function makeKeys() {
  const pair = await crypto.subtle.generateKey(CURVE, true, ['sign', 'verify']);
  return { publicKey: b64(await crypto.subtle.exportKey('raw', pair.publicKey)), jwk: await crypto.subtle.exportKey('jwk', pair.privateKey) };
}

/** Proof that the push comes from us (VAPID, RFC 8292). `contact` is who the push service can complain to. */
export async function signed(endpoint, { publicKey, jwk }, contact, now = Date.now()) {
  const key = await crypto.subtle.importKey('jwk', jwk, CURVE, false, ['sign']);
  const body = [{ typ: 'JWT', alg: 'ES256' }, { aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: contact }]
    .map((part) => b64(text(JSON.stringify(part)))).join('.');
  return `vapid t=${body}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, text(body)))}, k=${publicKey}`;
}

/** 'sent', 'gone' (that phone said goodbye), 'refused' (try another day) or 'unsure' (it may have arrived). */
export async function send(endpoint, keys, contact, post = fetch) {
  try {
    const reply = await post(endpoint, {
      method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(10_000),
      headers: { Authorization: await signed(endpoint, keys, contact), TTL: '14400', Urgency: 'normal' }, // four hours late is too late
    });
    if (reply.ok) return 'sent';
    if (reply.status === 404 || reply.status === 410) return 'gone';
    console.error('refused', new URL(endpoint).host, reply.status, (await reply.text().catch(() => '')).slice(0, 200)); // the reason, never the address
    return 'refused';
  } catch { return 'unsure'; }
}

/** Compares without giving away how much of it was right. */
export async function matches(given, real) {
  if (!given || !real) return false;
  const [a, b] = await Promise.all([given, real].map(async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', text(s)))));
  return a.reduce((diff, x, i) => diff | (x ^ b[i]), 0) === 0;
}
