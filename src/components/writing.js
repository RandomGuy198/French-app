import { VOCABULARY } from '../data/lessons.js';
import { addXP, XP_RULES } from '../lib/progress.js';
import { speak } from '../lib/tts.js';
import { icons } from '../lib/icons.js';

export function renderWritingPage(container) {
  const words = VOCABULARY.sort(() => Math.random() - 0.5).slice(0, 10);
  let currentIdx = 0;
  let score = 0;
  let xpEarned = 0;

  function render() {
    if (currentIdx >= words.length) {
      container.innerHTML = `
        <div class="anim-fade-up text-center">
          <div class="card mb-16" style="border-left:4px solid var(--indigo)">
            <div class="card-body">
              <div class="font-bold" style="font-size:2rem;color:var(--gray-800)">${score}/${words.length}</div>
              <div class="text-sm text-gray">Writing Complete · +${xpEarned} XP</div>
            </div>
          </div>
          <button class="btn btn-primary btn-block" onclick="renderWritingPage(container)">🔄 Try Again</button>
        </div>
      `;
      return;
    }

    const w = words[currentIdx];
    let answered = false;

    container.innerHTML = `
      <div class="anim-scale">
        <div class="flex items-center gap-8 mb-16">
          <span class="text-sm text-gray">Word ${currentIdx + 1}/${words.length}</span>
          <div class="progress-bar-bg flex-1">
            <div class="progress-bar-fill" style="width:${(currentIdx / words.length) * 100}%"></div>
          </div>
          <span class="font-bold text-indigo">${score} ✓</span>
        </div>
        <div class="card mb-16">
          <div class="card-body text-center" style="padding:32px">
            <div class="text-sm text-gray uppercase mb-8" style="letter-spacing:0.06em">Write in French</div>
            <div class="font-bold" style="font-size:1.3rem;color:var(--gray-800);margin-bottom:24px">${w.meaning}</div>
            <div class="flex gap-8">
              <input type="text" class="input" id="writeInput" placeholder="Type French..." ${answered ? 'disabled' : ''}
                onkeydown="if(event.key==='Enter'&&!this.disabled) window.__checkWrite()">
              <button class="btn btn-primary" id="writeSubmit" ${answered ? 'disabled' : ''}
                onclick="window.__checkWrite()">Check</button>
            </div>
            <div id="writeFeedback" class="mt-16 text-center font-bold" style="min-height:28px"></div>
          </div>
        </div>
        ${answered ? '<button class="btn btn-primary btn-block" onclick="window.__nextWrite()">Next →</button>' : ''}
      </div>
    `;

    window.__checkWrite = () => {
      const inp = container.querySelector('#writeInput');
      const val = inp.value.trim().toLowerCase();
      const expected = w.word.toLowerCase();
      const correct = val === expected;
      answered = true;
      if (correct) { score++; xpEarned += XP_RULES.WRITING; }
      inp.className = 'input ' + (correct ? 'correct' : 'wrong');
      inp.disabled = true;
      container.querySelector('#writeSubmit').disabled = true;
      const fb = container.querySelector('#writeFeedback');
      fb.innerHTML = correct
        ? `${icons.check} Correct! <span class="text-xs text-gray">+${XP_RULES.WRITING} XP</span>`
        : `${icons.x} Answer: <strong>${expected}</strong> <button class="btn btn-sm btn-ghost" onclick="window.__speak('${expected}')">${icons.volume}</button>`;
      fb.className = 'mt-16 text-center font-bold flex items-center justify-center gap-4 ' + (correct ? 'text-indigo' : 'text-gray');
      if (correct) addXP(XP_RULES.WRITING, `Writing: ${w.word}`);
      render();
    };

    window.__nextWrite = () => { currentIdx++; render(); };
  }

  render();
}

window.__speak = (text) => speak(text, 'fr');
