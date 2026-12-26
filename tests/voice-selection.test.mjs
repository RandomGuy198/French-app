import assert from 'node:assert/strict';
import { voiceScore, findBestFrenchVoice } from '../src/lib/voice.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  ok - ${name}`);
}

console.log('voice-selection tests');

test('empty or invalid voice list returns null', () => {
  assert.equal(findBestFrenchVoice(null), null);
  assert.equal(findBestFrenchVoice(undefined), null);
  assert.equal(findBestFrenchVoice([]), null);
});

test('non-French voices are ignored', () => {
  const voices = [
    { name: 'Google US English', lang: 'en-US' },
    { name: 'Microsoft David', lang: 'en-US' },
    { name: 'Zoe (Spanish)', lang: 'es-ES' },
  ];
  assert.equal(findBestFrenchVoice(voices), null);
});

test('tier ordering: Google > Microsoft > Apple > macOS French > generic', () => {
  const google = { name: 'Google français', lang: 'fr-FR' };
  const ms = { name: 'Microsoft Denise Online (Natural) - French (France)', lang: 'fr-FR' };
  const apple = { name: 'Apple Thomas', lang: 'fr-FR' };
  const macos = { name: 'Amelie (French (Canada))', lang: 'fr-CA' };
  const generic = { name: 'eSpeak French', lang: 'fr' };

  assert.ok(voiceScore(google) > voiceScore(ms));
  assert.ok(voiceScore(ms) > voiceScore(apple));
  assert.ok(voiceScore(apple) > voiceScore(macos));
  assert.ok(voiceScore(macos) > voiceScore(generic));

  assert.equal(findBestFrenchVoice([generic, macos, apple, ms, google]), google);
  assert.equal(findBestFrenchVoice([generic, macos, apple, ms]), ms);
  assert.equal(findBestFrenchVoice([generic, macos, apple]), apple);
  assert.equal(findBestFrenchVoice([generic, macos]), macos);
  assert.equal(findBestFrenchVoice([generic]), generic);
});

test('natural, premium, and fr-FR/fr-CA bonuses apply', () => {
  const base = { name: 'Custom Voice', lang: 'fr-BE' };
  const region = { name: 'Custom Voice', lang: 'fr-FR' };
  const natural = { name: 'Custom Natural Voice', lang: 'fr-FR' };
  const naturalPremium = { name: 'Custom Natural Premium Voice', lang: 'fr-CA' };

  assert.equal(voiceScore(base), 30);
  assert.equal(voiceScore(region), 33);
  assert.equal(voiceScore(natural), 38);
  assert.equal(voiceScore(naturalPremium), 43);
});

test('voiceScore returns 0 for missing voice or name', () => {
  assert.equal(voiceScore(null), 0);
  assert.equal(voiceScore({ lang: 'fr-FR' }), 0);
  assert.equal(voiceScore({ name: '', lang: 'fr-FR' }), 0);
});

test('ties preserve first matching French voice', () => {
  const first = { name: 'Microsoft Henri', lang: 'fr-FR' };
  const second = { name: 'Microsoft Denise', lang: 'fr-FR' };
  assert.equal(findBestFrenchVoice([first, second]), first);
});

console.log(`Passed ${passed} voice-selection tests.`);
