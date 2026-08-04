import { createCard, sm2, getDueCards, getStats, RATING_LABELS } from '../lib/sm2.js';
import { get, put, getAll } from '../lib/db.js';
import { addXP, XP_RULES, getProgress } from '../lib/progress.js';
import { speak, stop } from '../lib/tts.js';
import { VOCABULARY } from '../data/lessons.js';
import { icons } from '../lib/icons.js';
import { getWordImage, prefetchImages, imgFallback } from '../lib/images.js';

export async function renderFlashcardPage(container) {
  let allCards = await getAll('cards');
  const p = await getProgress();
  const wordsStudied = p.wordsStudied || {};

  if (allCards.length === 0) {
    for (const v of VOCABULARY) {
      const card = createCard(v.id);
      await put('cards', card);
    }
    allCards = await getAll('cards');
  }

  const stats = getStats(allCards);
  const decks = [
    { id: 'all', label: 'All Cards' },
    { id: 'A0', label: 'A0' }, { id: 'A1', label: 'A1' }, { id: 'A2', label: 'A2' },
    { id: 'B1', label: 'B1' }, { id: 'B2', label: 'B2' },
  ];

  let activeDeck = 'all';
  let currentIdx = 0;
  let flipped = false;
  let sessionScore = 0;
  let sessionTotal = 0;

  function getFilteredCards() {
    let cards = getDueCards(allCards);
    if (activeDeck !== 'all') {
      const vocabIds = VOCABULARY.filter(v => v.cefr === activeDeck).map(v => v.id);
      cards = cards.filter(c => vocabIds.includes(c.wordId));
    }
    return cards;
  }

  function getVocab(wordId) {
    return VOCABULARY.find(v => v.id === wordId);
  }

  function render() {
    const due = getFilteredCards();

    container.innerHTML = `
      <div class="anim-fade-up">
        <div class="flex gap-8 mb-16" style="overflow-x:auto;scrollbar-width:none;flex-wrap:wrap">
          ${decks.map(d => `
            <button class="btn btn-sm ${activeDeck === d.id ? 'btn-primary' : 'btn-outline'}"
              onclick="window.__setDeck('${d.id}')">${d.label}</button>
          `).join('')}
        </div>
        <div class="flex justify-between text-sm text-gray mb-16">
          <span>Due: <strong>${stats.due}</strong></span>
          <span>New: <strong>${stats.new}</strong></span>
          <span>Learning: <strong>${stats.learning}</strong></span>
          <span>Mastered: <strong>${stats.mastered}</strong></span>
        </div>
        <div id="fcArea"></div>
        <div class="text-center text-xs text-gray mt-8">Session: ${sessionTotal} reviewed · ${sessionScore > 0 ? Math.round((sessionScore/sessionTotal)*100) + '% accuracy' : ''}</div>
      </div>
    `;

    renderCard();
  }

  function renderCard() {
    const due = getFilteredCards();
    const area = container.querySelector('#fcArea');
    flipped = false;

    if (due.length === 0) {
      area.innerHTML = `
        <div class="text-center" style="padding:60px 20px">
          <div class="empty-icon">${icons.award}</div>
          <div class="font-bold" style="font-size:1.2rem;color:var(--gray-800)">All caught up!</div>
          <div class="text-sm text-gray mt-8">No cards due for review. Come back later or learn more in Lessons.</div>
          <button class="btn btn-primary mt-16" onclick="window.__navigate('learn')">Learn More</button>
        </div>
      `;
      return;
    }

    if (currentIdx >= due.length) currentIdx = 0;
    const card = due[currentIdx];
    const vocab = getVocab(card.wordId);

    if (!vocab) { currentIdx++; renderCard(); return; }

    area.innerHTML = `
      <div class="fc-card-container" onclick="window.__flipCard()">
        <div class="fc-card-inner ${flipped ? 'fc-flipped' : ''}">
          <div class="fc-face fc-front">
            <img class="fc-image" data-word="${vocab.word}" data-category="${vocab.category || 'General'}" src="" alt="" style="display:none">
            <div class="fc-cat">${vocab.cefr || ''} · ${vocab.category || ''}</div>
            <div class="fc-word word-font">${vocab.word}</div>
            <div class="fc-ipa">${vocab.ipa || ''}</div>
            <button class="fc-speak-btn" onclick="event.stopPropagation(); window.__speak('${vocab.word.replace(/'/g, "\\'")}')">
              ${icons.volume}
            </button>
            <div class="fc-hint">Tap to reveal</div>
          </div>
          <div class="fc-face fc-back">
            <div class="fc-meaning word-font">${vocab.meaning}</div>
            <div class="fc-note">${vocab.note || ''}</div>
                ${vocab.examples && vocab.examples.length > 0 ? `
              <div class="fc-examples">
                <div class="fc-examples-title">Examples</div>
                ${vocab.examples.map((ex, i) => `
                  <div class="fc-example">
                    <span>${typeof ex === 'string' ? ex : ex.fr || ''}</span>
                    <button class="fc-ex-play" onclick="event.stopPropagation();window.__speak('${(typeof ex === 'string' ? ex : ex.fr || '').replace(/'/g, "\\'")}')">${icons.volume}</button>
                  </div>
                `).join('')}
              </div>
            ` : ''}
            <div class="fc-interval text-xs text-gray mt-8">Interval: ${card.interval}d · Reps: ${card.repetitions}</div>
          </div>
        </div>
      </div>
      <div class="fc-rating-bar" id="ratingBar">
        ${[0, 1, 3, 4, 5].map(q => {
          const r = RATING_LABELS[q];
          return `<button class="fc-rating-btn" data-quality="${q}" style="border-color:${r.color};color:${r.color}">
            ${r.label}<small>${r.interval}</small>
          </button>`;
        }).join('')}
      </div>
      <div class="flex justify-between mt-8">
        <button class="btn btn-sm btn-outline" onclick="window.__prevCard()">${icons.chevronLeft}</button>
        <button class="btn btn-sm btn-outline" onclick="window.__nextCard()">${icons.chevronRight}</button>
      </div>
    `;

    const imgEl = area.querySelector('.fc-image');
    if (imgEl) {
      getWordImage(vocab.word, vocab.category || 'General').then(url => {
        if (url) {
          imgEl.src = url;
          imgEl.style.display = '';
          imgEl.onerror = () => imgFallback(imgEl);
        }
      });
    }

    area.querySelectorAll('.fc-rating-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const q = parseInt(btn.dataset.quality);
        const updated = sm2(card, q);
        await put('cards', updated);
        const isCorrect = q >= 3;
        if (isCorrect) { sessionScore++; }
        sessionTotal++;
        await addXP(isCorrect ? XP_RULES.QUIZ_CORRECT : 0, `Flashcard: ${vocab.word}`);
        const p = await getProgress();
        if (!p.wordsStudied) p.wordsStudied = {};
        p.wordsStudied[card.wordId] = { count: (p.wordsStudied[card.wordId]?.count || 0) + 1, lastSeen: new Date().toISOString().split('T')[0], mastery: card.interval >= 30 ? 'mastered' : 'learning' };
        await put('progress', p);
        currentIdx++;
        render();
      });
    });

    const speakBtn = area.querySelector('.fc-word');
    if (speakBtn) speakBtn.style.cursor = 'pointer';
    area.querySelectorAll('.fc-word, .fc-ipa').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        window.__speak(vocab.word);
      });
    });
  }

  window.__flipCard = () => {
    flipped = !flipped;
    const inner = container.querySelector('.fc-card-inner');
    if (inner) inner.classList.toggle('fc-flipped', flipped);
  };

  window.__nextCard = () => { currentIdx++; render(); };
  window.__prevCard = () => { currentIdx = Math.max(0, currentIdx - 1); render(); };
  window.__setDeck = (deck) => { activeDeck = deck; currentIdx = 0; render(); };
  window.__speak = (text) => speak(text, 'fr');
  window.__navigate = (page) => {
    const ev = new CustomEvent('navigate', { detail: page });
    document.dispatchEvent(ev);
  };

  render();
}

export function showFlashcardOverlay(word, container) {
  const overlay = document.createElement('div');
  overlay.className = 'overlay active';
  overlay.innerHTML = `
    <div class="overlay-content" style="max-width:400px">
      <div class="fc-card-container" style="margin:24px auto;height:250px;perspective:1200px">
        <div class="fc-card-inner" style="position:relative;width:100%;height:100%;transition:transform 0.6s var(--ease-spring);transform-style:preserve-3d">
          <div class="fc-face fc-front" style="position:absolute;inset:0;backface-visibility:hidden;border-radius:var(--radius);box-shadow:var(--shadow);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;background:var(--surface)">
            <div class="fc-word word-font" style="font-size:1.6rem;font-weight:800;color:var(--navy)">${word.word}</div>
            <div class="fc-ipa" style="font-size:1rem;color:var(--gray-400)">${word.ipa || ''}</div>
          </div>
          <div class="fc-face fc-back" style="position:absolute;inset:0;backface-visibility:hidden;border-radius:var(--radius);box-shadow:var(--shadow);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;background:var(--badge-correct);transform:rotateY(180deg)">
            <div class="fc-meaning word-font" style="font-size:1.2rem;font-weight:700;color:var(--navy)">${word.meaning}</div>
            <button class="btn btn-sm btn-outline mt-16" onclick="window.__speakOverlay('${word.word.replace(/'/g, "\\'")}')">${icons.volume} Hear it</button>
          </div>
        </div>
      </div>
      <div style="padding:0 24px 24px;text-align:center">
        <button class="btn btn-primary" onclick="this.closest('.overlay').remove()">Close</button>
      </div>
    </div>
  `;
  overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });
  document.body.appendChild(overlay);
  window.__speakOverlay = (text) => speak(text, 'fr');
  overlay.querySelector('.fc-card-container').addEventListener('click', () => {
    const inner = overlay.querySelector('.fc-card-inner');
    inner.classList.toggle('fc-flipped');
  });
}
