import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

function readJson(relPath) {
  const full = path.join(root, relPath);
  assert.ok(fs.existsSync(full), `Missing file: ${relPath}`);
  return JSON.parse(fs.readFileSync(full, 'utf8'));
}

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  ok - ${name}`);
}

console.log('data-integrity tests');

test('vocabulary.json has 2580 valid entries across 54 categories', () => {
  const vocab = readJson('src/data/vocabulary.json');
  assert.ok(Array.isArray(vocab), 'vocabulary.json must be an array');
  assert.equal(vocab.length, 2580);
  const categories = new Set();
  for (const [i, item] of vocab.entries()) {
    assert.ok(item && typeof item === 'object', `Entry ${i} must be an object`);
    assert.ok(typeof item.word === 'string' && item.word.trim().length > 0, `Entry ${i} missing word`);
    assert.ok(typeof item.meaning === 'string' && item.meaning.trim().length > 0, `Entry ${i} missing meaning`);
    assert.ok(typeof item.category === 'string' && item.category.trim().length > 0, `Entry ${i} missing category`);
    categories.add(item.category);
  }
  assert.equal(categories.size, 54);
});

test('course-chapters.json has 38 chapters with non-empty sections', () => {
  const chapters = readJson('src/data/course-chapters.json');
  assert.ok(Array.isArray(chapters), 'course-chapters.json must be an array');
  assert.equal(chapters.length, 38);
  for (const [i, ch] of chapters.entries()) {
    assert.ok(ch && typeof ch === 'object', `Chapter ${i} must be an object`);
    assert.ok(typeof ch.title === 'string' && ch.title.trim().length > 0, `Chapter ${i} missing title`);
    assert.ok(Array.isArray(ch.sections) && ch.sections.length > 0, `Chapter ${i} has no sections`);
  }
});

test('course-exercises.json has 38 chapter exercise sets with 140 exercises total', () => {
  const sets = readJson('src/data/course-exercises.json');
  assert.ok(Array.isArray(sets), 'course-exercises.json must be an array');
  assert.equal(sets.length, 38);
  let total = 0;
  for (const [i, set] of sets.entries()) {
    assert.ok(Array.isArray(set.exercises), `Exercise set ${i} missing exercises array`);
    total += set.exercises.length;
  }
  assert.equal(total, 140);
});

test('audio-map.json has 6113 entries and sampled MP3 files exist', () => {
  const map = readJson('src/data/audio-map.json');
  const entries = Object.entries(map);
  assert.equal(entries.length, 6113);
  const step = Math.max(1, Math.floor(entries.length / 50));
  let checked = 0;
  for (let i = 0; i < entries.length; i += step) {
    const [, rel] = entries[i];
    assert.ok(typeof rel === 'string' && rel.startsWith('audio/') && rel.endsWith('.mp3'), `Unexpected audio path: ${rel}`);
    const full = path.join(root, rel);
    assert.ok(fs.existsSync(full), `Missing audio file: ${rel}`);
    assert.ok(fs.statSync(full).size > 0, `Empty audio file: ${rel}`);
    checked += 1;
  }
  assert.ok(checked >= 50, 'Should sample at least 50 MP3 files');
});

test('Coroq fonts (11 woff2) and scene stills (3 images) exist', () => {
  const expectedFonts = [
    'archivo-latin.woff2',
    'archivo-latin-ext.woff2',
    'inter-latin.woff2',
    'inter-latin-ext.woff2',
    'ibm-plex-mono-latin-400.woff2',
    'ibm-plex-mono-latin-500.woff2',
    'ibm-plex-mono-latin-ext-400.woff2',
    'ibm-plex-mono-latin-ext-500.woff2',
    'ibm-plex-sans-latin-400.woff2',
    'ibm-plex-sans-latin-500.woff2',
    'ibm-plex-sans-latin-600.woff2',
  ];
  for (const name of expectedFonts) {
    const full = path.join(root, 'fonts', name);
    assert.ok(fs.existsSync(full) && fs.statSync(full).size > 0, `Missing font: fonts/${name}`);
  }
  const expectedScenes = [
    'classic-hero@1x.webp',
    'classic-hero@1x.avif',
    'tall-hero@2x.webp',
  ];
  for (const name of expectedScenes) {
    const full = path.join(root, 'scene', name);
    assert.ok(fs.existsSync(full) && fs.statSync(full).size > 0, `Missing scene: scene/${name}`);
  }
});

console.log(`Passed ${passed} data-integrity tests.`);
