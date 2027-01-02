// One offline download, with each MP3 independently decodable on a phone.
// node dev/pack-voice.mjs unpack    (fills dev/clips, which git ignores)
// Replace or add <clip id>.mp3 files there, then run node dev/pack-voice.mjs pack.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { readPack } from '../js/coach.js';

const action = process.argv[2];
const dir = new URL('clips/', import.meta.url);
const file = new URL('../voice/coach.bin', import.meta.url);
if (action === 'unpack') {
  if (existsSync(dir)) throw new Error('dev/clips is already there. Move or delete it first, so new recordings are never overwritten');
  mkdirSync(dir);
  const { keys, clip } = readPack(Uint8Array.from(readFileSync(file)).buffer);
  for (const key of keys) writeFileSync(new URL(key + '.mp3', dir), new Uint8Array(clip(key)), { flag: 'wx' });
} else if (action === 'pack') {
  const index = {}, clips = [];
  let offset = 0;
  for (const name of readdirSync(dir).filter((n) => n.endsWith('.mp3')).sort()) {
    const data = readFileSync(new URL(name, dir));
    index[name.slice(0, -4)] = [offset, offset + data.length];
    clips.push(data);
    offset += data.length;
  }
  if (!offset) throw new Error('No clips found');
  mkdirSync(new URL('../voice/', import.meta.url), { recursive: true });
  writeFileSync(file, Buffer.concat([Buffer.from(JSON.stringify(index) + '\n'), ...clips]));
} else throw new Error('Expected pack or unpack');
