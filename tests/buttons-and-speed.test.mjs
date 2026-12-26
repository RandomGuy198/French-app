import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SPEED_PRESETS,
  clampRate,
  formatRate,
  nextPresetRate,
  verifyCourseFill,
} from '../src/lib/playback-speed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  ok - ${name}`);
}

console.log('buttons-and-speed tests');

test('SPEED_PRESETS cycles 1.0 -> 0.7 -> 0.85 -> 1.15 -> 1.0', () => {
  assert.deepEqual(SPEED_PRESETS, [1.0, 0.7, 0.85, 1.15]);
  assert.equal(nextPresetRate(1.0), 0.7);
  assert.equal(nextPresetRate(0.7), 0.85);
  assert.equal(nextPresetRate(0.85), 1.15);
  assert.equal(nextPresetRate(1.15), 1.0);
  // Non-preset custom slider value resets cleanly to 1.0
  assert.equal(nextPresetRate(0.65), 1.0);
});

test('clampRate and formatRate handle presets, bounds, and invalid inputs', () => {
  assert.equal(clampRate(0.1), 0.5);
  assert.equal(clampRate(3.0), 1.2);
  assert.equal(clampRate(NaN), 1.0);
  assert.equal(formatRate(1), '1.0×');
  assert.equal(formatRate(0.7), '0.7×');
  assert.equal(formatRate(0.85), '0.85×');
  assert.equal(formatRate(1.15), '1.15×');
  assert.equal(formatRate(0.65), '0.65×');
});

test('verifyCourseFill handles punctuation, accents, equations, and Ch 1 vowel pairs', () => {
  assert.equal(verifyCourseFill('il est une heure', 'il est une heure.'), true);
  assert.equal(verifyCourseFill('IL EST UNE HEURE!', 'il est une heure.'), true);
  assert.equal(verifyCourseFill('aux', 'à + les = aux'), true);
  assert.equal(verifyCourseFill('à + les = aux', 'à + les = aux'), true);
  assert.equal(verifyCourseFill('e', 'e e'), true);
  assert.equal(verifyCourseFill('i', 'i i'), true);
  assert.equal(verifyCourseFill('u', 'u u'), true);
  assert.equal(verifyCourseFill('ou', 'où'), true);
  assert.equal(verifyCourseFill('', 'bonjour'), false);
  assert.equal(verifyCourseFill('wrong', 'bonjour'), false);
});

test('src/index.html and built outputs wire consistent speed options and tabindex', () => {
  const files = [
    path.join(root, 'src', 'index.html'),
    path.join(root, 'dist', 'index.html'),
    path.join(root, 'index.html'),
  ];
  for (const filePath of files) {
    const label = path.relative(root, filePath).replace(/\\/g, '/');
    const html = fs.readFileSync(filePath, 'utf8');
    assert.ok(/<main[^>]+id="main"[^>]+tabindex="-1"/.test(html), `${label} #main must have tabindex="-1"`);
    assert.ok(/id="audioSlowBtn"[^>]*>1\.0&times;<\/button>/.test(html), `${label} #audioSlowBtn must default to 1.0×`);
    assert.ok(/id="rateVal">1\.0&times;<\/span>/.test(html), `${label} #rateVal must default to 1.0×`);
    const selMatch = html.match(/<select[^>]+id="settingTTSRate"[^>]*>([\s\S]*?)<\/select>/);
    assert.ok(selMatch, `${label} missing #settingTTSRate`);
    const vals = [...selMatch[1].matchAll(/value="([^"]+)"/g)].map(m => m[1]);
    assert.deepEqual(vals, ['0.7', '0.85', '1', '1.15'], `${label} #settingTTSRate option values mismatch`);
  }
});

test('every static control id, data-action, and data-dock-action in src/index.html is wired in src/app.js', () => {
  const html = fs.readFileSync(path.join(root, 'src', 'index.html'), 'utf8');
  const app = fs.readFileSync(path.join(root, 'src', 'app.js'), 'utf8');

  const tags = [...html.matchAll(/<(?:button|input|select)\b([^>]*\bid="([^"]+)"[^>]*)>/gi)];
  assert.ok(tags.length > 25, 'Expected >25 static interactive controls');
  for (const [, attrs, id] of tags) {
    const hasIdRef = app.includes(`'${id}'`) || app.includes(`"${id}"`);
    const actMatch = attrs.match(/\bdata-action="([^"]+)"/i);
    const hasActRef = actMatch ? app.includes(`'${actMatch[1]}'`) : false;
    assert.ok(hasIdRef || hasActRef, `Static control #${id} is not referenced or delegated in src/app.js`);
  }

  const actions = [...new Set([...html.matchAll(/data-action="([^"]+)"/gi)].map(m => m[1]))];
  for (const act of actions) {
    assert.ok(app.includes(`'${act}'`), `data-action="${act}" is not handled in src/app.js`);
  }

  const dockActions = [...new Set([...html.matchAll(/data-dock-action="([^"]+)"/gi)].map(m => m[1]))];
  for (const da of dockActions) {
    assert.ok(app.includes(`'${da}'`), `data-dock-action="${da}" is not handled in src/app.js`);
  }
});

console.log(`Passed ${passed} buttons-and-speed tests.`);
