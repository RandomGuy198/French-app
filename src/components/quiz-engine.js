import { VOCABULARY } from '../data/lessons.js';
import { createCard } from '../lib/sm2.js';
import { put } from '../lib/db.js';
import { addXP, XP_RULES, recordQuiz } from '../lib/progress.js';
import { speak, stop } from '../lib/tts.js';
import { icons } from '../lib/icons.js';
import { getWordImage } from '../lib/images.js';

async function renderMCOption(word, index, isCorrect) {
  const imageUrl = await getWordImage(word.word, word.category || 'General');

  return `
    <button class="quiz-option" data-index="${index}" data-correct="${isCorrect}">
      <div class="flex items-center gap-12">
        ${imageUrl ? `
          <img src="${imageUrl}" alt="${word.word}"
            style="width:50px;height:50px;border-radius:8px;object-fit:cover;"
            onerror="this.style.display='none'">
        ` : ''}
        <div class="flex-1 text-left">
          <div class="font-bold">${word.meaning}</div>
          <div class="text-sm text-gray">${word.word}</div>
        </div>
      </div>
    </button>
  `;
}

const QUIZ_MODES = [
  { id: 'standard', icon: 'penTool', title: 'Standard Quiz', desc: '10 random questions, mixed types', questionCount: 10, timed: false },
  { id: 'timed', icon: 'clock', title: 'Timed Challenge', desc: '20 questions, 60 seconds!', questionCount: 20, timed: true },
  { id: 'dictation', icon: 'volume', title: 'Dictation', desc: 'Hear French, type what you hear', questionCount: 5, timed: false },
  { id: 'pronunciation', icon: 'mic', title: 'Pronunciation', desc: 'Speak words, get scored', questionCount: 5, timed: false },
  { id: 'daily', icon: 'zap', title: 'Daily Vocab Workout', desc: 'Quick 5-min review of weak words', questionCount: 10, timed: false },
  { id: 'recap', icon: 'refresh', title: 'Unit Recap', desc: 'End-of-unit assessment', questionCount: 15, timed: false },
  { id: 'audio-only', icon: 'volume', title: 'Audio-Only Quiz', desc: 'Listen only, no text prompts', questionCount: 8, timed: false },
  { id: 'phrase-builder', icon: 'penTool', title: 'Phrase Builder', desc: 'Build French from English prompts', questionCount: 6, timed: false },
];

export function renderQuizPage(container) {
  container.innerHTML = `
    <div class="anim-fade-up">
      <div class="font-bold mb-16" style="font-size:1.15rem;color:var(--gray-800)">Choose Quiz Mode</div>
      <div class="stagger">
        ${QUIZ_MODES.map(mode => `
          <div class="card mb-12" onclick="window.__startQuiz('${mode.id}')" style="cursor:pointer">
            <div class="card-body">
              <div class="flex items-center gap-12">
                <span class="quiz-mode-icon">${icons[mode.icon]}</span>
                <div>
                  <div class="font-bold">${mode.title}</div>
                  <div class="text-xs text-gray">${mode.desc}</div>
                </div>
              </div>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  window.__startQuiz = (modeId) => {
    const mode = QUIZ_MODES.find(m => m.id === modeId);
    if (mode) startQuiz(container, mode);
  };
}

export function startQuiz(container, mode) {
  const questions = generateQuestions(mode);
  let currentIdx = 0;
  let score = 0;
  let xpEarned = 0;
  let timeLeft = mode.timed ? 60 : null;
  let timerInterval = null;
  const results = [];

  function render() {
    if (currentIdx >= questions.length || (timeLeft !== null && timeLeft <= 0)) {
      finish();
      return;
    }
    const q = questions[currentIdx];
    let answered = false;

    async function renderQuestion() {
      const total = questions.length;
      container.innerHTML = `
        <div class="anim-scale">
          <div class="flex items-center justify-between mb-8">
            <button class="btn btn-sm btn-outline" onclick="window.__backToQuizMenu()">${icons.arrowLeft}</button>
            ${timeLeft !== null ? `<div class="font-bold ${timeLeft <= 10 ? 'text-gray' : ''}" id="quizTimer">
              ${icons.clock} ${timeLeft}s</div>` : ''}
            <span class="font-bold" id="quizScore">${icons.star} ${score}/${total}</span>
          </div>
          <div class="progress-bar-bg mb-16">
            <div class="progress-bar-fill" style="width:${(currentIdx / total) * 100}%"></div>
          </div>
          <div class="card mb-16">
            <div class="card-body">
              <div class="text-xs text-gray mb-8">Question ${currentIdx + 1}/${total}</div>
              <div id="qArea"></div>
            </div>
          </div>
          ${answered ? '<button class="btn btn-primary btn-block" onclick="window.__nextQuestion()">Next →</button>' : ''}
        </div>
      `;

      const area = container.querySelector('#qArea');
      if (q.type === 'mc') {
        const optionPromises = q.options.map((opt, i) =>
          renderMCOption(q.optionWords[i], i, i === q.answer)
        );
        const optionHtmls = await Promise.all(optionPromises);
        area.innerHTML = `
          <div class="font-bold mb-16" style="font-size:1.05rem">${q.question}</div>
          <div class="flex flex-col gap-8">
            ${optionHtmls.join('')}
          </div>
          <div id="qFeedback" class="mt-16 text-center font-bold" style="min-height:28px"></div>
        `;
        if (!answered) {
          area.querySelectorAll('.quiz-option').forEach(btn => {
            btn.addEventListener('click', () => {
              const idx = parseInt(btn.dataset.index);
              answered = true;
              const correct = idx === q.answer;
              if (correct) { score++; xpEarned += XP_RULES.QUIZ_CORRECT; }
              results.push({ question: q, selected: idx, correct });
              area.querySelectorAll('.quiz-option').forEach(b => {
                b.disabled = true;
                b.style.pointerEvents = 'none';
                const i = parseInt(b.dataset.index);
                if (i === q.answer) b.classList.add('correct');
                else if (i === idx && !correct) b.classList.add('wrong');
              });
              const fb = area.querySelector('#qFeedback');
              fb.innerHTML = correct
                ? `${icons.check} Correct! <span class="text-xs text-gray">+' + XP_RULES.QUIZ_CORRECT + ' XP</span>`
                : `${icons.x} Answer: <strong>' + q.options[q.answer] + '</strong>`;
              fb.className = 'mt-16 text-center font-bold flex items-center justify-center gap-4 ' + (correct ? 'text-indigo' : 'text-gray');
              const timerEl = container.querySelector('#quizTimer');
              if (timerEl) timerEl.innerHTML = `${icons.clock} ${timeLeft}s`;
              const scoreEl = container.querySelector('#quizScore');
              if (scoreEl) scoreEl.innerHTML = `${icons.star} ${score}/${total}`;
              renderQuestion();
            });
          });
        }
      } else if (q.type === 'fill') {
        area.innerHTML = `
          <div class="font-bold mb-16" style="font-size:1.05rem">${q.question}</div>
          <div class="flex gap-8">
            <input type="text" class="input" id="qInput" placeholder="Type answer..." ${answered ? 'disabled' : ''}
              onkeydown="if(event.key==='Enter'&&!this.disabled) window.__checkQFill()">
            <button class="btn btn-primary" id="qSubmit" ${answered ? 'disabled' : ''}
              onclick="window.__checkQFill()">Check</button>
          </div>
          <div id="qFeedback" class="mt-16 text-center font-bold" style="min-height:28px"></div>
        `;
        window.__checkQFill = () => {
          const inp = area.querySelector('#qInput');
          const val = inp.value.trim().toLowerCase();
          const expected = q.answer.toLowerCase();
          const correct = val === expected;
          answered = true;
          if (correct) { score++; xpEarned += XP_RULES.QUIZ_CORRECT; }
          results.push({ question: q, selected: val, correct });
          inp.className = 'input ' + (correct ? 'correct' : 'wrong');
          inp.disabled = true;
          area.querySelector('#qSubmit').disabled = true;
          const fb = area.querySelector('#qFeedback');
          fb.innerHTML = correct 
            ? `${icons.check} Correct! +${XP_RULES.QUIZ_CORRECT} XP`
            : `${icons.x} Answer: <strong>${q.answer}</strong>`;
          fb.className = 'mt-16 text-center font-bold flex items-center justify-center gap-4 ' + (correct ? 'text-indigo' : 'text-gray');
          renderQuestion();
        };
      } else if (q.type === 'listen') {
        area.innerHTML = `
          <div class="text-center mb-16">
            <button class="btn btn-primary" onclick="window.__speak('${q.audioText || q.question}')" style="width:64px;height:64px;border-radius:50%">${icons.volume}</button>
            <div class="text-sm text-gray mt-8">Click to hear, then type</div>
          </div>
          <div class="flex gap-8">
            <input type="text" class="input" id="qInput" placeholder="Type what you heard..." ${answered ? 'disabled' : ''}
              onkeydown="if(event.key==='Enter'&&!this.disabled) window.__checkQFill()">
            <button class="btn btn-primary" id="qSubmit" ${answered ? 'disabled' : ''}
              onclick="window.__checkQFill()">Check</button>
          </div>
          <div id="qFeedback" class="mt-16 text-center font-bold" style="min-height:28px"></div>
        `;
        window.__checkQFill = () => {
          const inp = area.querySelector('#qInput');
          const val = inp.value.trim().toLowerCase();
          const expected = q.answer.toLowerCase();
          const correct = val === expected;
          answered = true;
          if (correct) { score++; xpEarned += XP_RULES.QUIZ_CORRECT; }
          results.push({ question: q, selected: val, correct });
          inp.className = 'input ' + (correct ? 'correct' : 'wrong');
          inp.disabled = true;
          area.querySelector('#qSubmit').disabled = true;
          const fb = area.querySelector('#qFeedback');
          fb.innerHTML = correct 
            ? `${icons.check} Correct! +${XP_RULES.QUIZ_CORRECT} XP`
            : `${icons.x} Answer: <strong>${q.answer}</strong>`;
          fb.className = 'mt-16 text-center font-bold flex items-center justify-center gap-4 ' + (correct ? 'text-indigo' : 'text-gray');
          renderQuestion();
        };
      }
    }

    window.__nextQuestion = () => { currentIdx++; render(); };
    renderQuestion();
  }

  function finish() {
    if (timerInterval) clearInterval(timerInterval);
    const pct = Math.round((score / questions.length) * 100);
    let grade = 'F';
    if (pct === 100) grade = 'S';
    else if (pct >= 90) grade = 'A';
    else if (pct >= 80) grade = 'B';
    else if (pct >= 70) grade = 'C';
    else if (pct >= 60) grade = 'D';

    addXP(xpEarned, `Quiz: ${mode.title}`);
    recordQuiz(score, questions.length, mode.title);

    container.innerHTML = `
      <div class="anim-fade-up text-center">
        <div class="card mb-16" style="border-left:4px solid ${pct >= 90 ? 'var(--emerald)' : pct >= 60 ? 'var(--amber)' : 'var(--red)'}">
          <div class="card-body">
            <div class="font-bold" style="font-size:2.5rem;color:var(--gray-800)">${score}/${questions.length}</div>
            <div class="text-sm text-gray">${pct}% · Grade ${grade}</div>
            <div class="font-bold mt-8" style="font-size:1.5rem;color:${pct >= 90 ? 'var(--emerald)' : pct >= 60 ? 'var(--amber)' : 'var(--red)'}">
              ${pct >= 90 ? 'Excellent!' : pct >= 60 ? 'Good effort!' : 'Keep practicing!'}
            </div>
            <div class="text-sm text-gray mt-8">+${xpEarned} XP earned</div>
          </div>
        </div>
        ${results.filter(r => !r.correct).length > 0 ? `
        <div class="card mb-16 text-left">
          <div class="card-header">Mistakes Review</div>
          <div class="card-body">
            ${results.filter(r => !r.correct).map(r => `
              <div style="padding:8px 0;border-bottom:1px solid var(--gray-100)">
                <div class="text-sm font-bold">${r.question.question || r.question.audioText || ''}</div>
                <div class="text-xs text-gray">You: ${r.selected} · Correct: ${r.question.answer || r.question.options?.[r.question.answer] || ''}</div>
              </div>
            `).join('')}
          </div>
        </div>` : ''}
        <div class="flex flex-col gap-8">
          <button class="btn btn-primary btn-block" onclick="window.__startQuiz('${mode.id}')">Retry</button>
          <button class="btn btn-outline btn-block" onclick="window.__backToQuizMenu()">Back to Menu</button>
        </div>
        ${pct >= 90 ? '<div id="confettiArea"></div>' : ''}
      </div>
    `;

    if (pct >= 90) {
      for (let i = 0; i < 30; i++) {
        const piece = document.createElement('div');
        piece.className = 'confetti-piece';
        piece.style.cssText = `left:${Math.random()*100}%;top:-10px;--dx:${(Math.random()-0.5)*200}px;--dy:${300+Math.random()*300}px;--rot:${Math.random()*720}deg;width:${6+Math.random()*6}px;height:${6+Math.random()*6}px;background:hsl(${Math.random()*360},80%,60%);position:fixed;border-radius:2px;z-index:9999;pointer-events:none;animation:confettiFall ${0.6+Math.random()*0.6}s var(--ease-out) forwards`;
        document.body.appendChild(piece);
        setTimeout(() => piece.remove(), 1500);
      }
    }
  }

  if (mode.timed && timeLeft !== null) {
    timerInterval = setInterval(() => {
      timeLeft--;
      const el = container.querySelector('#quizTimer');
      if (el) el.textContent = '⏱️ ' + timeLeft + 's';
      if (timeLeft <= 0) finish();
    }, 1000);
  }

  render();
}

function generateQuestions(mode) {
  const count = mode.questionCount || 10;
  const shuffled = [...VOCABULARY].sort(() => Math.random() - 0.5).slice(0, count * 2);
  const questions = [];

  for (let i = 0; i < count && i < shuffled.length; i++) {
    const w = shuffled[i];
    const type = mode.id === 'audio-only' ? 'listen' : (Math.random() > 0.5 ? 'mc' : 'fill');
    if (type === 'mc') {
      const wrong = VOCABULARY.filter(v => v.meaning !== w.meaning).sort(() => Math.random() - 0.5).slice(0, 3);
      const allWords = [...wrong, w].sort(() => Math.random() - 0.5);
      const options = allWords.map(v => v.meaning);
      questions.push({
        type: 'mc',
        question: `What does "${w.word}" mean?`,
        options,
        optionWords: allWords,
        answer: options.indexOf(w.meaning),
        audioText: w.word,
      });
    } else if (type === 'fill') {
      questions.push({
        type: 'fill',
        question: `French for "${w.meaning}":`,
        answer: w.word,
        audioText: w.word,
      });
    } else {
      questions.push({
        type: 'listen',
        question: 'Type what you hear:',
        answer: w.word,
        audioText: w.word,
      });
    }
  }
  return questions;
}

window.__backToQuizMenu = () => {
  stop();
  renderQuizPage(document.querySelector('#page-quiz'));
};
window.__speak = (text) => speak(text, 'fr');
