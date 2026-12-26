import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const dataDir = path.join(root, 'src', 'data');
const indexHtmlPath = path.join(root, 'index.html');

function extractTemplateLiteral(source, startPos) {
  // startPos must point to the opening backtick `
  if (source[startPos] !== '`') {
    throw new Error(`Expected backtick at offset ${startPos}, got ${source[startPos]}`);
  }
  let i = startPos + 1;
  while (i < source.length) {
    const ch = source[i];
    if (ch === '\\') {
      i += 2;
      continue;
    }
    if (ch === '`') {
      const literal = source.slice(startPos, i + 1);
      const value = vm.runInNewContext(literal);
      return { value, endPos: i + 1 };
    }
    i++;
  }
  throw new Error(`Unterminated template literal starting at offset ${startPos}`);
}

async function main() {
  const html = fs.readFileSync(indexHtmlPath, 'utf-8');
  const marker1 = 'var e=JSON.parse(`';
  const idx1 = html.indexOf(marker1);
  if (idx1 === -1) throw new Error('Could not find vocabulary JSON.parse marker in index.html');

  const tpl1 = extractTemplateLiteral(html, idx1 + marker1.length - 1);
  const vocab = JSON.parse(tpl1.value);
  if (!Array.isArray(vocab) || vocab.length !== 2580) {
    throw new Error(`Expected 2580 vocabulary entries, got ${Array.isArray(vocab) ? vocab.length : typeof vocab}`);
  }

  const marker2 = 't=JSON.parse(`';
  const idx2 = html.indexOf(marker2, tpl1.endPos);
  if (idx2 === -1) throw new Error('Could not find course chapters JSON.parse marker in index.html');

  const tpl2 = extractTemplateLiteral(html, idx2 + marker2.length - 1);
  const chapters = JSON.parse(tpl2.value);
  if (!Array.isArray(chapters) || chapters.length !== 38) {
    throw new Error(`Expected 38 course chapters, got ${Array.isArray(chapters) ? chapters.length : typeof chapters}`);
  }

  // Extract clean Ch 1-38 interactive exercises from src/data/course.js (excluding broken Ch 39-53 stubs)
  const courseJsPath = path.join(dataDir, 'course.js');
  let exercises = [];
  if (fs.existsSync(courseJsPath)) {
    const courseMod = await import(pathToFileURL(courseJsPath).href);
    const COURSE = Array.isArray(courseMod.COURSE) ? courseMod.COURSE : [];
    exercises = COURSE
      .filter(ch => ch && typeof ch.chapter === 'number' && ch.chapter >= 1 && ch.chapter <= 38)
      .map(ch => ({
        chapter: ch.chapter,
        cefr: ch.cefr || 'A0',
        exercises: Array.isArray(ch.exercises) ? ch.exercises : [],
      }));
  } else {
    throw new Error('src/data/course.js not found for exercise extraction');
  }

  if (exercises.length !== 38) {
    throw new Error(`Expected 38 exercise sets (Ch 1-38), got ${exercises.length}`);
  }

  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(path.join(dataDir, 'vocabulary.json'), JSON.stringify(vocab, null, 2), 'utf-8');
  fs.writeFileSync(path.join(dataDir, 'course-chapters.json'), JSON.stringify(chapters, null, 2), 'utf-8');
  fs.writeFileSync(path.join(dataDir, 'course-exercises.json'), JSON.stringify(exercises, null, 2), 'utf-8');

  const categories = [...new Set(vocab.map(v => v.category))];
  const totalExercises = exercises.reduce((sum, ch) => sum + ch.exercises.length, 0);
  console.log(`Recovered vocabulary.json: ${vocab.length} words across ${categories.length} categories`);
  console.log(`Recovered course-chapters.json: ${chapters.length} chapters`);
  console.log(`Extracted course-exercises.json: ${exercises.length} chapters (${totalExercises} exercises)`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
