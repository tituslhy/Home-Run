// Record sleeves. The same seed always prints the same one.
import { rng } from './plan.js';

const INKS = [['#ffd60a', '#2a0f38', '#ff6f91'], ['#19c2b0', '#fff6f8', '#2a0f38'], ['#4f5bd5', '#ffd60a', '#fff6f8'], ['#fff6f8', '#ff6f91', '#2a0f38'], ['#ff6f91', '#ffd60a', '#451a5c'], ['#2a0f38', '#19c2b0', '#ffd60a']];
const f = (n) => n.toFixed(1);

export function cover(seed) {
  const r = rng(seed * 31 + 7);
  const [bg, a, b] = INKS[Math.floor(r() * INKS.length)];
  const kind = Math.floor(r() * 5);
  const cx = 30 + r() * 40, cy = 30 + r() * 40;
  let s = '';
  if (kind === 0) for (let i = 0; i < 6; i++) s += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${62 - i * 10}" fill="${i % 2 ? b : a}"/>`;
  if (kind === 1) for (let i = 0; i < 12; i++) { const t = (i / 12) * 6.283, w = 0.13; s += `<path d="M${f(cx)} ${f(cy)}L${f(cx + 150 * Math.cos(t - w))} ${f(cy + 150 * Math.sin(t - w))}L${f(cx + 150 * Math.cos(t + w))} ${f(cy + 150 * Math.sin(t + w))}Z" fill="${a}"/>`; }
  if (kind === 1) s += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(14 + r() * 10)}" fill="${b}"/>`;
  if (kind === 2) for (let i = 0; i < 9; i++) { const h = 12 + r() * 74; s += `<rect x="${6 + i * 10}" y="${f(94 - h)}" width="7" height="${f(h)}" rx="3.5" fill="${i % 3 === 1 ? b : a}"/>`; }
  if (kind === 3) for (let i = 0; i < 7; i++) s += `<path d="M-5 ${18 + i * 13}Q25 ${f(2 + i * 13 + r() * 6)} 50 ${18 + i * 13}T105 ${18 + i * 13}" stroke="${i % 2 ? b : a}" stroke-width="7" fill="none"/>`;
  if (kind === 4) for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) { const q = r(); s += q < 0.4 ? `<circle cx="${10 + x * 20}" cy="${10 + y * 20}" r="8" fill="${a}"/>` : q < 0.75 ? `<path d="M${x * 20} ${y * 20}h20a20 20 0 0 1-20 20z" fill="${b}"/>` : ''; }
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="${bg}"/>${s}</svg>`;
}
