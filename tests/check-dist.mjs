import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const REQUIRED_IDS = [
  'topNav',
  'ambientParticles',
  'dockLevel',
  'wordCard',
  'quizOverlay',
  'flashcardOverlay',
  'wbOverlay',
  'courseOverlay',
  'dashOverlay',
  'analyticsOverlay',
  'settingsOverlay',
  'addOverlay',
  'topicsOverlay',
];

const TARGETS = [
  path.join(root, 'dist', 'index.html'),
  path.join(root, 'index.html'),
];

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  ok - ${name}`);
}

console.log('check-dist tests');

for (const filePath of TARGETS) {
  const label = path.relative(root, filePath).replace(/\\/g, '/');

  test(`${label} exists and is non-empty`, () => {
    assert.ok(fs.existsSync(filePath), `Missing build output: ${label}`);
    assert.ok(fs.statSync(filePath).size > 50_000, `${label} is unexpectedly small`);
  });

  const html = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : '';

  test(`${label} uses a classic <script> at end of <body> (no module script)`, () => {
    assert.ok(!/<script[^>]+type=["']module["']/i.test(html), `${label} must not contain module scripts`);
    const bodyCloseIdx = html.lastIndexOf('</body>');
    const scriptOpenIdx = html.lastIndexOf('<script>');
    const scriptCloseIdx = html.lastIndexOf('</script>');
    assert.ok(scriptOpenIdx > 0 && scriptCloseIdx > scriptOpenIdx, `${label} missing inlined classic <script>`);
    assert.ok(scriptCloseIdx < bodyCloseIdx, `${label} script must close before </body>`);
    assert.ok(scriptOpenIdx > html.indexOf('id="settingsOverlay"'), `${label} script must appear after DOM markup`);
  });

  test(`${label} injects #coroq-fonts with relative local assets`, () => {
    const fontStyleMatch = html.match(/<style id="coroq-fonts">([\s\S]*?)<\/style>/i);
    assert.ok(fontStyleMatch, `${label} missing <style id="coroq-fonts">`);
    const css = fontStyleMatch[1];
    const refs = [...css.matchAll(/url\(["']?([^"')]+)["']?\)/g)].map(m => m[1]);
    assert.ok(refs.length >= 11, `${label} expected at least 11 asset URLs in #coroq-fonts`);
    for (const ref of refs) {
      assert.ok(ref.startsWith('./fonts/') || ref.startsWith('./scene/'), `Non-relative asset URL in #coroq-fonts: ${ref}`);
      const full = path.join(root, ref.replace(/^\.\//, ''));
      assert.ok(fs.existsSync(full), `Referenced asset missing on disk: ${ref}`);
    }
  });

  test(`${label} contains zero root-relative asset URLs`, () => {
    const bad = html.match(/(?:url\(\s*["']?|src=["']|href=["'])\/(?:_astro|fonts|scene|audio)\//gi);
    assert.equal(bad, null, `${label} has root-relative asset URLs: ${bad}`);
  });

  test(`${label} contains all required DOM IDs`, () => {
    for (const id of REQUIRED_IDS) {
      assert.ok(html.includes(`id="${id}"`), `${label} missing required id="${id}"`);
    }
  });

  test(`${label} has no raw emoji characters in static HTML shell`, () => {
    const markupOnly = html
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
    const emojiMatch = markupOnly.match(/\p{Extended_Pictographic}/gu);
    assert.equal(emojiMatch, null, `${label} static HTML contains raw emoji characters: ${emojiMatch?.join(' ')}`);
  });
}

test('dist/index.html and root index.html are synchronized', () => {
  const distHtml = fs.readFileSync(TARGETS[0], 'utf8');
  const rootHtml = fs.readFileSync(TARGETS[1], 'utf8');
  assert.equal(rootHtml, distHtml);
});

console.log(`Passed ${passed} check-dist tests.`);
