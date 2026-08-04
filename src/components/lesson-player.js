import { LESSONS, VOCABULARY } from '../data/lessons.js';
import { createCard } from '../lib/sm2.js';
import { put, getAll, get } from '../lib/db.js';
import { addXP, XP_RULES, recordActivity, getProgress } from '../lib/progress.js';
import { speak, speakWord } from '../lib/tts.js';
import { getWordImage, imgFallback } from '../lib/images.js';
import { icons } from '../lib/icons.js';

export async function renderLessonPage(container) {
  const p = await getProgress();
  const wordsStudied = p.wordsStudied || {};
  const levels = ['A0', 'A1', 'A2', 'B1', 'B2'];
  let activeLevel = 'all';

  function render() {
    const filtered = activeLevel === 'all' ? LESSONS : LESSONS.filter(l => l.cefr === activeLevel);
    container.innerHTML = `
      <div class="anim-fade-up">
        <div class="flex items-center gap-8 mb-16" style="overflow-x:auto;scrollbar-width:none">
          <button class="btn btn-sm ${activeLevel === 'all' ? 'btn-primary' : 'btn-outline'}" 
            onclick="window.__filterLessons('all')">All</button>
          ${levels.map(l => `
            <button class="btn btn-sm ${activeLevel === l ? 'btn-primary' : 'btn-outline'}"
              onclick="window.__filterLessons('${l}')">
              <span class="badge badge-${l.toLowerCase()}">${l}</span>
            </button>
          `).join('')}
        </div>
        <div class="stagger">
          ${filtered.map(lesson => {
            const done = Object.keys(wordsStudied).filter(k => k.startsWith(lesson.id)).length;
            const total = (lesson.vocab || []).length;
            const pct = total > 0 ? Math.round((done / total) * 100) : 0;
            return `
              <div class="card mb-12" onclick="window.__openLesson('${lesson.id}')" style="cursor:pointer">
                <div class="card-body">
                  <div class="flex items-center justify-between mb-8">
                    <span class="badge badge-${lesson.cefr.toLowerCase()}">${lesson.cefr}</span>
                    <span class="text-xs text-gray">Ch.${lesson.chapter}</span>
                  </div>
                  <div class="font-bold mb-4" style="font-size:0.95rem">${lesson.title}</div>
                  <div class="flex items-center gap-8 text-xs text-gray">
                    <span>${lesson.sections.filter(s => s.type === 'present').length} lessons</span>
                    <span>·</span>
                    <span>${lesson.exercises.length} exercises</span>
                    <span>·</span>
                    <span>${total} words</span>
                  </div>
                  ${total > 0 ? `
                    <div class="progress-bar-bg mt-8">
                      <div class="progress-bar-fill" style="width:${pct}%"></div>
                    </div>
                  ` : ''}
                </div>
              </div>
            `;
          }).join('')}
          ${filtered.length === 0 ? '<div class="empty-state"><div class="icon">📚</div><h3>No lessons found</h3></div>' : ''}
        </div>
      </div>
    `;
  }

  window.__filterLessons = (l) => { activeLevel = l; render(); };
  window.__openLesson = (id) => {
    import('./lesson-player.js').then(m => m.renderLessonView(container, id));
  };
  render();
}

export async function renderChapterList(container, cefrFilter) {
  const filtered = LESSONS.filter(l => !cefrFilter || l.cefr === cefrFilter);
  container.innerHTML = filtered.map(l => `
    <div class="card mb-12" onclick="window.__openLesson('${l.id}')" style="cursor:pointer">
      <div class="card-body">
        <div class="font-bold">${l.title}</div>
        <div class="text-xs text-gray">${l.cefr} · Ch.${l.chapter}</div>
      </div>
    </div>
  `).join('');
}

export async function renderLessonView(container, lessonId) {
  const lesson = LESSONS.find(l => l.id === lessonId);
  if (!lesson) { container.innerHTML = '<div class="empty-state"><h3>Lesson not found</h3></div>'; return; }

  let phase = 'present';
  let sectionIdx = 0;
  let exerciseIdx = 0;
  let xpEarned = 0;

  async function render() {
    if (phase === 'present') {
      const section = lesson.sections[sectionIdx];
      if (!section) {
        phase = 'practice';
        exerciseIdx = 0;
        render();
        return;
      }
      container.innerHTML = `
        <div class="anim-fade-up">
          <div class="flex items-center gap-8 mb-16">
            <button class="btn btn-sm btn-outline" onclick="window.__backToLessons()">${icons.arrowLeft}</button>
            <span class="badge badge-${lesson.cefr.toLowerCase()}">${lesson.cefr}</span>
            <span class="text-sm text-gray">Ch.${lesson.chapter}</span>
          </div>
          <div class="card mb-16">
            <div class="card-body">
              <div class="text-xs text-gray uppercase mb-4" style="letter-spacing:0.06em">
                ${section.title}
              </div>
              <div class="lesson-content">${section.content}</div>
              <div class="mt-16 text-xs text-gray">
                ${sectionIdx + 1} / ${lesson.sections.length}
              </div>
            </div>
          </div>
          <div class="flex gap-8">
            ${sectionIdx > 0 ? `<button class="btn btn-outline" onclick="window.__prevSection()">${icons.arrowLeft}</button>` : ''}
            <button class="btn btn-primary" onclick="window.__nextSection()">
              ${sectionIdx < lesson.sections.length - 1 ? 'Next' : 'Practice'} →
            </button>
          </div>
        </div>
      `;
      container.querySelectorAll('.lesson-content .french-text, .lesson-content td:first-child, .lesson-content li strong').forEach(el => {
        if (!el.dataset.listening) {
          el.dataset.listening = '1';
          el.style.cursor = 'pointer';
          el.title = 'Click to hear pronunciation';
          el.addEventListener('click', () => speak(el.textContent.trim(), 'fr'));
        }
      });
    } else if (phase === 'practice') {
      const exercises = lesson.exercises || [];
      if (exerciseIdx >= exercises.length) {
        phase = 'produce';
        render();
        return;
      }
      const ex = exercises[exerciseIdx];
      let answered = false;

      function renderExercise() {
        const total = exercises.length;
        container.innerHTML = `
          <div class="anim-scale">
            <div class="flex items-center gap-8 mb-16">
              <button class="btn btn-sm btn-outline" onclick="window.__backToLessons()">${icons.arrowLeft}</button>
              <span class="text-sm text-gray">Exercise ${exerciseIdx + 1}/${total}</span>
            </div>
            <div class="progress-bar-bg mb-16">
              <div class="progress-bar-fill" style="width:${((exerciseIdx) / total) * 100}%"></div>
            </div>
            <div class="card mb-16">
              <div class="card-body">
                <div id="exArea"></div>
              </div>
            </div>
            ${answered ? '<button class="btn btn-primary btn-block" onclick="window.__nextExercise()">Next →</button>' : ''}
          </div>
        `;
        const area = container.querySelector('#exArea');
        if (ex.type === 'mc') {
          area.innerHTML = `
            <div class="font-bold mb-16" style="font-size:1.05rem">${ex.question}</div>
            <div class="flex flex-col gap-8">
              ${ex.options.map((opt, i) => `
                <button class="btn btn-outline btn-block exercise-option" data-idx="${i}" ${answered ? 'disabled' : ''}>
                  ${opt}
                </button>
              `).join('')}
            </div>
            <div id="exFeedback" class="mt-16 text-center font-bold" style="min-height:28px"></div>
          `;
          if (!answered) {
            area.querySelectorAll('.exercise-option').forEach(btn => {
              btn.addEventListener('click', () => {
                const idx = parseInt(btn.dataset.idx);
                answered = true;
                const correct = idx === ex.answer;
                if (correct) { xpEarned += XP_RULES.QUIZ_CORRECT; }
                area.querySelectorAll('.exercise-option').forEach(b => {
                  b.disabled = true;
                  const i = parseInt(b.dataset.idx);
                  if (i === ex.answer) b.className = 'btn btn-block btn-success';
                  else if (i === idx && !correct) b.className = 'btn btn-block btn-danger';
                  else b.className = 'btn btn-block btn-outline';
                });
                const fb = area.querySelector('#exFeedback');
                fb.innerHTML = correct 
                  ? `${icons.check} Correct! <span class="text-xs text-gray">+' + XP_RULES.QUIZ_CORRECT + ' XP</span>`
                  : `${icons.x} The answer was: <strong>' + ex.options[ex.answer] + '</strong>`;
                fb.className = 'mt-16 text-center font-bold flex items-center justify-center gap-4 ' + (correct ? 'text-indigo' : 'text-gray');
                renderExercise();
              });
            });
          }
        } else if (ex.type === 'fill') {
          area.innerHTML = `
            <div class="font-bold mb-16" style="font-size:1.05rem">${ex.question}</div>
            <div class="flex gap-8">
              <input type="text" class="input" id="fillInput" placeholder="Type your answer..." ${answered ? 'disabled' : ''}
                onkeydown="if(event.key==='Enter' && !this.disabled) window.__checkFill()">
              <button class="btn btn-primary" id="fillSubmit" ${answered ? 'disabled' : ''}
                onclick="window.__checkFill()">Check</button>
            </div>
            ${ex.hints && !answered ? `<div class="text-xs text-gray mt-8">💡 ${ex.hints.join(' · ')}</div>` : ''}
            <div id="exFeedback" class="mt-16 text-center font-bold" style="min-height:28px"></div>
          `;
          window.__checkFill = () => {
            const input = area.querySelector('#fillInput');
            const val = input.value.trim().toLowerCase();
            const expected = ex.answer.toLowerCase();
            const correct = val === expected;
            answered = true;
            if (correct) { xpEarned += XP_RULES.QUIZ_CORRECT; }
            input.className = 'input ' + (correct ? 'correct' : 'wrong');
            input.disabled = true;
            area.querySelector('#fillSubmit').disabled = true;
            const fb = area.querySelector('#exFeedback');
            fb.innerHTML = correct 
              ? `${icons.check} Correct! <span class="text-xs text-gray">+' + XP_RULES.QUIZ_CORRECT + ' XP</span>`
              : `${icons.x} The answer was: <strong>' + ex.answer + '</strong>`;
            fb.className = 'mt-16 text-center font-bold flex items-center justify-center gap-4 ' + (correct ? 'text-indigo' : 'text-gray');
            renderExercise();
          };
        }
      }

      window.__nextExercise = () => { exerciseIdx++; render(); };
      renderExercise();
    } else if (phase === 'produce') {
      const vocab = (lesson.vocab || []).filter((v, i, a) => a.findIndex(x => x.word === v.word) === i);
      const vocabHtml = await Promise.all(vocab.map(async v => {
        const imageUrl = await getWordImage(v.word, v.category);
        return `
          <div class="vocab-item card mb-8">
            <div class="card-body">
              <div class="flex items-center gap-12">
                ${imageUrl ? `<img src="${imageUrl}" style="width:60px;height:60px;border-radius:8px;object-fit:cover;" onerror="this.style.display='none'">` : ''}
                <div class="flex-1">
                  <div class="flex items-center gap-8">
                    <span class="word-font" style="font-size:1.1rem;font-weight:700;">${v.word}</span>
                    <button class="btn btn-icon btn-sm" onclick="window.__speak('${v.word}')">
                      ${icons.volume}
                    </button>
                  </div>
                  ${v.ipa ? `<div class="text-sm text-gray">${v.ipa}</div>` : ''}
                  <div class="text-sm">${v.meaning}</div>
                </div>
              </div>
              ${v.examples?.length > 0 ? `
                <div class="mt-8">
                  <div class="text-xs text-gray mb-4">Examples:</div>
                  ${v.examples.slice(0, 2).map(ex => `
                    <div class="text-sm" style="padding:4px 0;border-bottom:1px solid var(--gray-100);">
                      ${typeof ex === 'string' ? ex : `${ex.fr} — ${ex.en}`}
                    </div>
                  `).join('')}
                </div>
              ` : ''}
            </div>
          </div>
        `;
      }));
      
      container.innerHTML = `
        <div class="anim-fade-up">
          <div class="card mb-16" style="border-left:4px solid var(--emerald)">
            <div class="card-body text-center">
              <div class="empty-icon">${icons.award}</div>
              <div class="font-bold" style="font-size:1.2rem;color:var(--gray-800)">Lesson Complete!</div>
              <div class="text-sm text-gray mt-8">+${xpEarned + XP_RULES.LESSON_COMPLETE} XP earned</div>
            </div>
          </div>
          <div class="card mb-16">
            <div class="card-header">Vocabulary</div>
            <div class="card-body">
              ${vocabHtml.join('')}
            </div>
          </div>
          <button class="btn btn-success btn-block" onclick="window.__completeLesson()">
            Complete & Save
          </button>
        </div>
      `;

      window.__completeLesson = async () => {
        const btn = container.querySelector('.btn-success');
        btn.disabled = true;
        btn.textContent = 'Saving...';
        for (const v of vocab) {
          const card = createCard(`${lesson.id}-${v.word}`);
          await put('cards', card);
        }
        await addXP(xpEarned + XP_RULES.LESSON_COMPLETE, `Lesson: ${lesson.title}`);
        await recordActivity('lesson');
        const p = await getProgress();
        if (!p.wordsStudied) p.wordsStudied = {};
        vocab.forEach(v => { p.wordsStudied[`${lesson.id}-${v.word}`] = { count: 1, lastSeen: new Date().toISOString().split('T')[0], mastery: 'learned' }; });
        await put('progress', p);
        window.__backToLessons();
      };
    }
  }

  window.__backToLessons = () => renderLessonPage(container);
  window.__prevSection = () => { sectionIdx--; render(); };
  window.__nextSection = () => { sectionIdx++; render(); };
  render();
}
