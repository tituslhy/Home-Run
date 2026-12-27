// Draws the app icons with the app's own artist: node tests/icons.mjs (needs playwright and a server on :8080)
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch();
const p = await b.newPage();
await p.goto('http://localhost:8080/index.html');
for (const [name, size, zoom] of [['icon-180', 180, 1], ['icon-192', 192, 1], ['icon-512', 512, 1], ['icon-maskable-512', 512, 0.8]]) {
  const url = await p.evaluate(async ([size, zoom]) => {
    const { person, C, DAD } = await import('./js/draw.js');
    const cv = Object.assign(document.createElement('canvas'), { width: size, height: size }), g = cv.getContext('2d');
    g.scale(size / 100, size / 100);
    g.fillStyle = C.pink; g.fillRect(0, 0, 100, 100);
    g.fillStyle = '#ff89a5';
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.moveTo(50, 54); g.arc(50, 54, 90, a - 0.13, a + 0.13); g.fill(); }
    g.translate(50, 50); g.scale(zoom, zoom); g.translate(-50, -50);
    g.fillStyle = C.yellow; g.beginPath(); g.arc(50, 52, 37, 0, 7); g.fill();
    g.beginPath(); g.rect(-20, -20, 140, 140); g.clip();
    person(g, 47, 218, 2.15, { hip: [0, -39], neck: [-1, -67], head: [0, -80], fa: [-4, -2], fb: [6, -2], ha: [-20, -84], hb: [23, -86] }, { ...DAD, shirt: C.teal });
    return cv.toDataURL('image/png');
  }, [size, zoom]);
  writeFileSync(new URL(`../icons/${name}.png`, import.meta.url), Buffer.from(url.split(',')[1], 'base64'));
}
await b.close();
