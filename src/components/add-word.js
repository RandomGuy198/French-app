import { put, getAll } from '../lib/db.js';
import { speakWord } from '../lib/tts.js';
import { icons } from '../lib/icons.js';

const CATEGORIES = ['My Words', 'Greetings', 'Food', 'Travel', 'Family', 'Work'];

const EXAMPLE_TEMPLATES = [
  { fr: 'Je {word} tous les jours.', en: 'I {word} every day.' },
  { fr: 'Elle adore {word}.', en: 'She loves {word}.' },
  { fr: 'Nous avons besoin de {word}.', en: 'We need {word}.' },
  { fr: 'Tu connais {word} ?', en: 'Do you know {word}?' },
  { fr: 'Il parle de {word}.', en: 'He talks about {word}.' },
  { fr: 'C\'est {word}.', en: 'It is {word}.' },
];

let translateTimer = null;

function debounce(fn, ms) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

async function autoTranslate(word, meaningInput) {
  const text = word.trim();
  if (!text) {
    meaningInput.value = '';
    return;
  }
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=fr&tl=en&dt=t&q=${encodeURIComponent(text)}`;
    const res = await fetch(url);
    if (!res.ok) return;
    const data = await res.json();
    if (data?.[0]?.[0]?.[0]) {
      meaningInput.value = data[0][0][0];
    }
  } catch {
    // Translation failed silently
  }
}

function generateExamples(word) {
  const templates = [...EXAMPLE_TEMPLATES]
    .sort(() => Math.random() - 0.5)
    .slice(0, 3);
  return templates.map(t => ({
    fr: t.fr.replace(/\{word\}/g, word),
    en: t.en.replace(/\{word\}/g, word),
  }));
}

function validate(word, meaning) {
  if (!word.trim()) return 'French word is required';
  if (!meaning.trim()) return 'English meaning is required';
  return null;
}

export async function addCustomWord(word, meaning, category = 'My Words', ipa = '', examples = []) {
  const existing = await getAll('customWords');
  const duplicate = existing.find(
    (w) => w.word.toLowerCase().trim() === word.toLowerCase().trim()
  );
  if (duplicate) throw new Error('Word already exists');

  const entry = {
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    word: word.trim(),
    meaning: meaning.trim(),
    category,
    ipa: ipa.trim(),
    examples,
    createdAt: new Date().toISOString(),
  };

  await put('customWords', entry);
  document.dispatchEvent(new CustomEvent('wordAdded', { detail: entry }));
  return entry;
}

export function renderAddWord(container) {
  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  overlay.id = 'addWordOverlay';

  overlay.innerHTML = `
    <div class="overlay-content" style="padding:0">
      <div style="padding:20px 24px 16px;border-bottom:1px solid var(--gray-100);display:flex;align-items:center;justify-content:space-between">
        <div style="display:flex;align-items:center;gap:8px">
          <span style="display:flex;color:var(--indigo)">${icons.penTool}</span>
          <span style="font-weight:700;font-size:1rem;color:var(--gray-800)">Add New Word</span>
        </div>
        <button id="addWordClose" style="background:none;border:none;cursor:pointer;color:var(--gray-400);display:flex;padding:4px">${icons.x}</button>
      </div>

      <div style="padding:20px 24px;overflow-y:auto;max-height:calc(90vh - 140px)">
        <div style="margin-bottom:16px">
          <label class="label">French Word *</label>
          <div style="display:flex;gap:8px">
            <input type="text" class="input" id="addWordInput" placeholder="e.g. croissant" autocomplete="off" style="flex:1">
            <button class="btn btn-sm btn-outline" id="addWordSpeakBtn" style="flex-shrink:0">${icons.volume}</button>
          </div>
        </div>

        <div style="margin-bottom:16px">
          <label class="label">English Meaning *</label>
          <input type="text" class="input" id="addMeaningInput" placeholder="Auto-filled from translation" autocomplete="off">
        </div>

        <div style="margin-bottom:16px">
          <label class="label">Category</label>
          <select class="input" id="addCategorySelect" style="cursor:pointer">
            ${CATEGORIES.map((c) => `<option value="${c}">${c}</option>`).join('')}
          </select>
        </div>

        <div style="margin-bottom:16px">
          <label class="label">IPA Pronunciation <span style="color:var(--gray-300);font-weight:400">(optional)</span></label>
          <input type="text" class="input" id="addIpaInput" placeholder="e.g. /kʁwa.sɑ̃/" autocomplete="off">
        </div>

        <div style="margin-bottom:16px">
          <label class="label">Example Sentences</label>
          <div id="addExamplesContainer" style="display:flex;flex-direction:column;gap:10px">
            <div class="text-xs text-gray text-center" style="padding:16px 0">Click "Generate Examples" below</div>
          </div>
          <button class="btn btn-sm btn-outline mt-8" id="addGenExamplesBtn" style="width:100%">
            ${icons.zap} Generate Examples
          </button>
        </div>

        <div id="addWordPreview" style="margin-bottom:16px;display:none">
          <label class="label">Preview</label>
          <div class="card">
            <div class="card-body" style="padding:16px">
              <div class="flex items-center justify-between">
                <div>
                  <div class="word-font font-bold" id="previewWord" style="font-size:1.2rem;color:var(--gray-800)"></div>
                  <div class="text-sm text-gray" id="previewMeaning"></div>
                  <div class="text-xs text-gray mt-8" id="previewMeta"></div>
                </div>
                <span class="badge badge-a0" id="previewCategory">My Words</span>
              </div>
            </div>
          </div>
        </div>

        <div id="addWordError" style="display:none;padding:10px 14px;background:var(--badge-wrong);border-radius:var(--radius-sm);margin-bottom:16px;font-size:0.85rem;color:var(--red)"></div>

        <button class="btn btn-success btn-block" id="addWordSaveBtn" style="margin-bottom:12px">
          ${icons.save} Save Word
        </button>
      </div>
    </div>
  `;

  container.appendChild(overlay);

  const wordInput = overlay.querySelector('#addWordInput');
  const meaningInput = overlay.querySelector('#addMeaningInput');
  const categorySelect = overlay.querySelector('#addCategorySelect');
  const ipaInput = overlay.querySelector('#addIpaInput');
  const examplesContainer = overlay.querySelector('#addExamplesContainer');
  const previewEl = overlay.querySelector('#addWordPreview');
  const previewWord = overlay.querySelector('#previewWord');
  const previewMeaning = overlay.querySelector('#previewMeaning');
  const previewMeta = overlay.querySelector('#previewMeta');
  const previewCategory = overlay.querySelector('#previewCategory');
  const errorEl = overlay.querySelector('#addWordError');

  let currentExamples = [];

  const debouncedTranslate = debounce((val) => autoTranslate(val, meaningInput), 600);

  wordInput.addEventListener('input', () => {
    debouncedTranslate(wordInput.value);
    updatePreview();
  });

  meaningInput.addEventListener('input', updatePreview);
  categorySelect.addEventListener('change', updatePreview);
  ipaInput.addEventListener('input', updatePreview);

  overlay.querySelector('#addWordSpeakBtn').addEventListener('click', () => {
    const w = wordInput.value.trim();
    if (w) speakWord(w);
  });

  overlay.querySelector('#addGenExamplesBtn').addEventListener('click', () => {
    const w = wordInput.value.trim();
    if (!w) {
      showError('Enter a French word first');
      return;
    }
    currentExamples = generateExamples(w);
    renderExamples();
    updatePreview();
  });

  overlay.querySelector('#addWordSaveBtn').addEventListener('click', async () => {
    const word = wordInput.value.trim();
    const meaning = meaningInput.value.trim();
    const err = validate(word, meaning);
    if (err) {
      showError(err);
      return;
    }
    try {
      const entry = await addCustomWord(
        word,
        meaning,
        categorySelect.value,
        ipaInput.value,
        currentExamples
      );
      hideError();
      closeOverlay();
    } catch (e) {
      showError(e.message);
    }
  });

  overlay.querySelector('#addWordClose').addEventListener('click', closeOverlay);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeOverlay();
  });

  function renderExamples() {
    if (currentExamples.length === 0) {
      examplesContainer.innerHTML = `<div class="text-xs text-gray text-center" style="padding:16px 0">Click "Generate Examples" below</div>`;
      return;
    }
    examplesContainer.innerHTML = currentExamples
      .map(
        (ex, i) => `
      <div class="card" style="border:1px solid var(--gray-200)">
        <div class="card-body" style="padding:10px 12px">
          <div class="flex items-center gap-8 mb-8">
            <span style="display:flex;color:var(--indigo);flex-shrink:0">${icons.volume}</span>
            <input type="text" class="input" value="${ex.fr}" data-idx="${i}" data-field="fr"
              style="padding:6px 10px;font-size:0.85rem;border-color:var(--gray-100)" placeholder="French">
          </div>
          <div class="flex items-center gap-8">
            <span style="display:flex;color:var(--gray-400);flex-shrink:0;font-size:0.85rem">EN</span>
            <input type="text" class="input" value="${ex.en}" data-idx="${i}" data-field="en"
              style="padding:6px 10px;font-size:0.85rem;border-color:var(--gray-100)" placeholder="English">
          </div>
        </div>
      </div>
    `
      )
      .join('');

    examplesContainer.querySelectorAll('.card').forEach((card, i) => {
      card.querySelector('[data-field="fr"]').addEventListener('input', (e) => {
        currentExamples[i].fr = e.target.value;
      });
      card.querySelector('[data-field="en"]').addEventListener('input', (e) => {
        currentExamples[i].en = e.target.value;
      });
      card.querySelector('[style*="color:var(--indigo)"]').addEventListener('click', () => {
        if (currentExamples[i].fr) speakWord(currentExamples[i].fr);
      });
    });
  }

  function updatePreview() {
    const word = wordInput.value.trim();
    const meaning = meaningInput.value.trim();
    if (!word && !meaning) {
      previewEl.style.display = 'none';
      return;
    }
    previewEl.style.display = 'block';
    previewWord.textContent = word || '—';
    previewMeaning.textContent = meaning || '—';
    previewMeta.textContent = ipaInput.value.trim() || '';
    previewCategory.textContent = categorySelect.value;
  }

  function showError(msg) {
    errorEl.style.display = 'block';
    errorEl.textContent = msg;
  }

  function hideError() {
    errorEl.style.display = 'none';
  }

  function closeOverlay() {
    overlay.classList.remove('active');
    wordInput.value = '';
    meaningInput.value = '';
    ipaInput.value = '';
    categorySelect.value = 'My Words';
    currentExamples = [];
    renderExamples();
    hideError();
    previewEl.style.display = 'none';
  }

  window.__showAddWord = () => {
    overlay.classList.add('active');
    wordInput.focus();
  };

  renderExamples();
}
