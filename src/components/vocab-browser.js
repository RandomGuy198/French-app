import { VOCABULARY } from '../data/lessons.js';
import { getAll } from '../lib/db.js';
import { getStats } from '../lib/sm2.js';
import { speak } from '../lib/tts.js';
import { showFlashcardOverlay } from './flashcards.js';
import { icons } from '../lib/icons.js';
import { getWordImage } from '../lib/images.js';

export async function renderVocabBrowser(container) {
  const allCards = await getAll('cards');
  const cefrLevels = [...new Set(VOCABULARY.map(v => v.cefr))].sort();
  const categories = [...new Set(VOCABULARY.map(v => v.category))].sort();
  let filterText = '';
  let filterCefr = 'all';
  let filterCategory = 'all';

  function getFiltered() {
    return VOCABULARY.filter(v => {
      if (filterCefr !== 'all' && v.cefr !== filterCefr) return false;
      if (filterCategory !== 'all' && v.category !== filterCategory) return false;
      if (filterText && !v.word.toLowerCase().includes(filterText.toLowerCase()) && !v.meaning.toLowerCase().includes(filterText.toLowerCase())) return false;
      return true;
    });
  }

  async function renderVocabListItem(v, imageUrl) {
    const card = allCards.find(c => c.wordId === v.id);
    const interval = card ? card.interval : 0;
    return `
      <div class="card mb-8" onclick="window.__showFlashcard('${v.id}')" style="cursor:pointer">
        <div class="card-body" style="padding:12px 16px">
          <div class="flex items-center gap-12">
            ${imageUrl ? `
              <img src="${imageUrl}" alt="${v.word}" 
                style="width:40px;height:40px;border-radius:8px;object-fit:cover;"
                onerror="this.style.display='none'">
            ` : `
              <div style="width:40px;height:40px;border-radius:8px;background:var(--gray-100);display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                <span class="text-gray">${icons.book}</span>
              </div>
            `}
            <div class="flex-1">
              <div class="flex items-center gap-8">
                <span class="word-font font-bold">${v.word}</span>
                <button class="btn btn-sm btn-outline" onclick="event.stopPropagation();window.__speak('${v.word.replace(/'/g, "\\'")}')">${icons.volume}</button>
                ${interval > 0 ? `<span class="text-xs text-gray">${interval}d</span>` : '<span class="text-xs text-gray">New</span>'}
              </div>
              <div class="text-xs text-gray">${v.meaning} ${v.ipa ? '· ' + v.ipa : ''}</div>
            </div>
            <span class="badge badge-${v.cefr.toLowerCase()}">${v.cefr}</span>
          </div>
        </div>
      </div>
    `;
  }

  async function render() {
    const filtered = getFiltered();
    const imagePromises = filtered.map(v => getWordImage(v.word, v.category || 'General'));
    const imageResults = await Promise.allSettled(imagePromises);
    const imageUrls = imageResults.map(r => r.status === 'fulfilled' ? r.value : null);

    const listItems = await Promise.all(filtered.map((v, i) => renderVocabListItem(v, imageUrls[i])));

    container.innerHTML = `
      <div class="anim-fade-up">
        <input type="text" class="input mb-16" placeholder="Search words or meanings..." 
          value="${filterText}" oninput="window.__searchVocab(this.value)">
        <div class="flex gap-8 mb-16" style="overflow-x:auto;scrollbar-width:none;flex-wrap:wrap">
          <button class="btn btn-sm ${filterCefr === 'all' ? 'btn-primary' : 'btn-outline'}"
            onclick="window.__filterCefr('all')">All</button>
          ${cefrLevels.map(l => `
            <button class="btn btn-sm ${filterCefr === l ? 'btn-primary' : 'btn-outline'}"
              onclick="window.__filterCefr('${l}')">
              <span class="badge badge-${l.toLowerCase()}">${l}</span>
            </button>
          `).join('')}
        </div>
        <div class="text-sm text-gray mb-16">${filtered.length} words found</div>
        <div class="stagger">
          ${listItems.join('')}
          ${filtered.length === 0 ? `<div class="empty-state"><div class="empty-icon">${icons.search}</div><h3>No words match</h3></div>` : ''}
        </div>
      </div>
    `;
  }

  window.__searchVocab = (val) => { filterText = val; render(); };
  window.__filterCefr = (l) => { filterCefr = l; render(); };
  window.__speak = (text) => speak(text, 'fr');
  window.__showFlashcard = (id) => {
    const word = VOCABULARY.find(v => v.id === id);
    if (word) showFlashcardOverlay(word, container);
  };
  render();
}
