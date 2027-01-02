// One offline download, with each MP3 independently decodable on a phone.
// node dev/pack-voice.mjs unpack /tmp/voice
// Replace or add <clip id>.mp3 files, then run node dev/pack-voice.mjs pack /tmp/voice.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readPack } from '../js/coach.js';

const [, , action, dir] = process.argv;
const file = new URL('../voice/coach.bin', import.meta.url);
if (action === 'unpack') {
  mkdirSync(dir, { recursive: true });
  const { keys, clip } = readPack(Uint8Array.from(readFileSync(file)).buffer);
  for (const key of keys) writeFileSync(join(dir, key + '.mp3'), new Uint8Array(clip(key)), { flag: 'wx' });
} else if (action === 'pack') {
  const index = {}, clips = [];
  let offset = 0;
  for (const name of readdirSync(dir).filter((n) => n.endsWith('.mp3')).sort()) {
    const data = readFileSync(join(dir, name));
    index[name.slice(0, -4)] = [offset, offset + data.length];
    clips.push(data);
    offset += data.length;
  }
  if (!offset) throw new Error('No clips found');
  mkdirSync(new URL('../voice/', import.meta.url), { recursive: true });
  writeFileSync(file, Buffer.concat([Buffer.from(JSON.stringify(index) + '\n'), ...clips]));
} else throw new Error('Expected pack or unpack and a directory');
