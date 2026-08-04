import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const COPY = path.resolve(__dirname, '..');
const ORIGINAL_MAP = 'C:/Users/Admin/Desktop/french-app/src/data/audio-map.json';

const map = JSON.parse(fs.readFileSync(ORIGINAL_MAP, 'utf-8'));
const entries = Object.entries(map);

const AUDIO_DIR = path.join(COPY, 'audio');
fs.mkdirSync(AUDIO_DIR, { recursive: true });

const newMap = {};
let i = 0;
for (const [text, dataUri] of entries) {
  const m = /^data:audio\/mp3;base64,(.+)$/.exec(dataUri);
  if (!m) continue;
  const name = 'a' + String(i++).padStart(8, '0') + '.mp3';
  fs.writeFileSync(path.join(AUDIO_DIR, name), Buffer.from(m[1], 'base64'));
  newMap[text] = 'audio/' + name;
}

const out = path.join(COPY, 'src', 'data', 'audio-map.json');
fs.writeFileSync(out, JSON.stringify(newMap));

console.log('Extracted', i, 'audio files to', AUDIO_DIR);
console.log('Wrote', out, 'with', Object.keys(newMap).length, 'entries');
