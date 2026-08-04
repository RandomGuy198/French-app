import { VOCABULARY } from '../data/lessons.js';
import { speak } from '../lib/tts.js';
import { startListening, scorePronunciation } from '../lib/speech.js';
import { addXP, XP_RULES } from '../lib/progress.js';
import { icons } from '../lib/icons.js';

export function renderSpeakingPage(container) {
  const words = VOCABULARY.sort(() => Math.random() - 0.5).slice(0, 10);
  let currentIdx = 0;
  let totalScore = 0;
  let results = [];

  function render() {
    if (currentIdx >= words.length) {
      const avg = Math.round(totalScore / words.length);
      container.innerHTML = `
        <div class="anim-fade-up text-center">
          <div class="card mb-16">
            <div class="card-body">
              <div style="font-size:2.5rem;margin-bottom:8px">${avg >= 7 ? '🎉' : avg >= 5 ? '👍' : '💪'}</div>
              <div class="font-bold" style="font-size:1.3rem">Session Complete!</div>
              <div class="text-sm text-gray mt-8">Average score: ${avg}/10 · ${totalScore} XP earned</div>
            </div>
          </div>
          <div class="card mb-16 text-left">
            <div class="card-header">Results</div>
            <div class="card-body">
              ${results.map(r => `
                <div style="padding:8px 0;border-bottom:1px solid var(--gray-100)">
                  <div class="font-bold">${r.word}</div>
                  <div class="text-xs ${r.score >= 7 ? 'text-indigo' : r.score >= 5 ? 'text-gray' : 'text-gray'}">
                    Score: ${r.score}/10 · Accuracy: ${r.accuracy}%
                  </div>
                  ${r.errors > 2 ? `<div class="text-xs text-gray">💡 Try: ${r.expected}</div>` : ''}
                </div>
              `).join('')}
            </div>
          </div>
          <button class="btn btn-primary btn-block" onclick="renderSpeakingPage(container)">🔄 Practice Again</button>
        </div>
      `;
      return;
    }

    const w = words[currentIdx];
    let state = 'listen';

    container.innerHTML = `
      <div class="anim-fade-up">
        <div class="flex items-center gap-8 mb-16">
          <span class="text-sm text-gray">Word ${currentIdx + 1}/${words.length}</span>
          <div class="progress-bar-bg flex-1">
            <div class="progress-bar-fill" style="width:${(currentIdx / words.length) * 100}%"></div>
          </div>
        </div>
        <div class="card mb-16 text-center">
          <div class="card-body" style="padding:32px">
            <div class="word-font" style="font-size:2rem;font-weight:800;color:var(--gray-800);margin-bottom:8px">${w.word}</div>
            <div class="text-sm text-gray mb-16">${w.ipa}</div>
            <div class="text-sm text-gray mb-24">${w.meaning}</div>
            <div id="speakArea">
              <button class="btn btn-primary" id="listenBtn" onclick="window.__listenWord()" 
                style="width:72px;height:72px;border-radius:50%">
                ${icons.volume}
              </button>
              <div class="text-sm text-gray mt-8">Listen, then press Speak</div>
            </div>
            <div id="speakResult" class="mt-16"></div>
          </div>
        </div>
        <button class="btn btn-primary btn-block" id="nextWordBtn" style="display:none" onclick="window.__nextWord()">
          Next Word →
        </button>
      </div>
    `;

    window.__speakWord = () => speak(w.word, 'fr');
    window.__speakWord();

    window.__listenWord = async () => {
      const area = container.querySelector('#speakArea');
      const btn = area.querySelector('#listenBtn');
      btn.innerHTML = icons.mic;
      btn.disabled = true;
      btn.style.background = 'var(--emerald)';
      btn.style.boxShadow = '0 0 0 8px rgba(16,185,129,0.2)';

      try {
        const spoken = await startListening('fr-FR');
        const result = scorePronunciation(spoken, w.word);
        totalScore += result.score;
        results.push({ word: w.word, score: result.score, accuracy: result.accuracy, errors: result.errors, expected: w.word, spoken: result.spoken });

        const resArea = container.querySelector('#speakResult');
        resArea.innerHTML = `
          <div class="card" style="background:var(--surface)">
            <div class="card-body">
              <div class="font-bold" style="font-size:1.3rem;color:${result.score >= 7 ? 'var(--emerald)' : result.score >= 5 ? 'var(--amber)' : 'var(--red)'}">
                ${result.score}/10
              </div>
              <div class="text-sm text-gray">You said: "${result.spoken || '(nothing detected)'}"</div>
              <div class="text-sm text-gray">Expected: "${result.expected}"</div>
              ${result.accuracy < 70 ? `<div class="text-xs text-gray mt-8">Practice tip: Focus on the sounds in "${result.expected}"</div>` : ''}
            </div>
          </div>
          <div class="text-xs text-gray mt-8">+${result.score >= 5 ? XP_RULES.SPEAKING : 0} XP</div>
        `;

        if (result.score >= 5) await addXP(XP_RULES.SPEAKING, `Speaking: ${w.word}`);
        container.querySelector('#nextWordBtn').style.display = 'block';
      } catch (e) {
        const resArea = container.querySelector('#speakResult');
        resArea.innerHTML = `<div class="text-gray">${e.message === 'no-speech' ? 'No speech detected. Try again.' : 'Microphone access needed. Please allow and retry.'}</div>`;
        btn.disabled = false;
        btn.innerHTML = icons.volume;
        btn.style.background = '';
        btn.style.boxShadow = '';
      }
    };

    window.__nextWord = () => { currentIdx++; render(); };
  }

  render();
}
