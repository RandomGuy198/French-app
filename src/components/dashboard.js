import { get, put, getAll } from '../lib/db.js';
import { getProgress, xpForLevel } from '../lib/progress.js';
import { getStats } from '../lib/sm2.js';
import { speak } from '../lib/tts.js';
import { VOCABULARY, LESSONS } from '../data/lessons.js';
import { icons } from '../lib/icons.js';
import { getWordImage } from '../lib/images.js';

export async function renderDashboard(container) {
  const p = await getProgress();
  const allCards = await getAll('cards');
  const stats = allCards.length ? getStats(allCards) : { due: 0, new: 0, mastered: 0, total: 0 };
  const today = new Date().toISOString().split('T')[0];
  const todayReviewed = Object.values(p.wordsStudied || {}).filter(w => w.lastSeen === today).length;
  const dailyGoal = p.dailyGoal || 10;
  const goalPct = Math.min(100, Math.round((todayReviewed / dailyGoal) * 100));
  const xpCur = p.totalXP;
  const xpMax = xpForLevel(p.level);
  const xpPct = Math.round((xpCur / xpMax) * 100);

  const quizResults = p.quizHistory || [];
  const totalQuiz = quizResults.length;
  const correctQuiz = quizResults.reduce((s, q) => s + q.score, 0);
  const totalQ = quizResults.reduce((s, q) => s + q.total, 0);
  const accuracy = totalQ > 0 ? Math.round((correctQuiz / totalQ) * 100) : 0;

  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 86400000);
  const wodIdx = dayOfYear % VOCABULARY.length;
  const wod = VOCABULARY[wodIdx];
  const wodImageUrl = await getWordImage(wod.word, wod.category || 'General');

  const nextLesson = LESSONS.find(l => {
    const done = Object.keys(p.wordsStudied || {}).filter(k => k.startsWith(l.id)).length;
    return done < (l.vocab ? l.vocab.length : 1);
  }) || LESSONS[0];

  container.innerHTML = `
    <div class="anim-fade-up">
      <div class="flex items-center justify-between mb-16">
        <div>
          <div class="text-xs text-gray flex items-center gap-4" style="margin-bottom:4px">${p.streak > 0 ? `<span class="streak-icon">${icons.fire}</span>` : ''} Day ${p.streak}</div>
          <h2 style="font-size:1.3rem;font-weight:800;color:var(--gray-800)">Bonjour !</h2>
        </div>
        <div class="flex items-center gap-8">
          <div class="badge badge-${p.level <= 5 ? 'a1' : p.level <= 10 ? 'a2' : 'b1'}" style="font-size:0.75rem">
            Lv.${p.level}
          </div>
        </div>
      </div>

      <div class="card mb-16">
        <div class="card-body">
          <div class="flex items-center gap-16">
            <svg width="72" height="72" viewBox="0 0 72 72">
              <circle cx="36" cy="36" r="32" fill="none" stroke="var(--gray-200)" stroke-width="6"/>
              <circle cx="36" cy="36" r="32" fill="none" stroke="var(--indigo)" stroke-width="6"
                stroke-dasharray="${2 * Math.PI * 32}"
                stroke-dashoffset="${2 * Math.PI * 32 * (1 - goalPct / 100)}"
                stroke-linecap="round" transform="rotate(-90 36 36)"
                style="transition: stroke-dashoffset 0.6s var(--ease-out)"/>
              <text x="36" y="36" text-anchor="middle" dominant-baseline="central"
                font-size="16" font-weight="700" fill="currentColor">${goalPct}%</text>
            </svg>
            <div>
              <div class="font-bold" style="font-size:1.1rem">Daily Goal</div>
              <div class="text-sm text-gray">${todayReviewed} / ${dailyGoal} words reviewed</div>
            </div>
          </div>
        </div>
      </div>

      <div class="card mb-16">
        <div class="card-body">
          <div style="margin-bottom:8px">
            <div class="flex justify-between text-sm mb-8">
              <span>Level ${p.level}</span>
              <span>${xpCur} / ${xpMax} XP</span>
            </div>
            <div class="progress-bar-bg">
              <div class="progress-bar-fill" style="width:${xpPct}%"></div>
            </div>
          </div>
          <div class="flex justify-between stagger" style="margin-top:12px">
            <div class="stat-item text-center">
              <div class="stat-icon">${icons.fire}</div>
              <div class="font-bold" style="font-size:1.2rem">${p.streak}</div>
              <div class="text-xs text-gray">Streak</div>
            </div>
            <div class="stat-item text-center">
              <div class="stat-icon">${icons.star}</div>
              <div class="font-bold" style="font-size:1.2rem">${stats.mastered}</div>
              <div class="text-xs text-gray">Mastered</div>
            </div>
            <div class="stat-item text-center">
              <div class="stat-icon">${icons.book}</div>
              <div class="font-bold" style="font-size:1.2rem">${stats.total}</div>
              <div class="text-xs text-gray">Total</div>
            </div>
            <div class="stat-item text-center">
              <div class="stat-icon">${icons.target}</div>
              <div class="font-bold" style="font-size:1.2rem">${accuracy}%</div>
              <div class="text-xs text-gray">Accuracy</div>
            </div>
          </div>
        </div>
      </div>

      <div class="card mb-16" style="border-left: 4px solid var(--indigo)">
        <div class="card-body">
          <div class="text-xs text-gray mb-8" style="text-transform:uppercase;letter-spacing:0.06em">Mot du Jour</div>
          <div class="flex items-center gap-12">
            ${wodImageUrl ? `
              <img src="${wodImageUrl}" alt="${wod.word}" 
                style="width:80px;height:80px;border-radius:12px;object-fit:cover;"
                onerror="this.style.display='none'">
            ` : ''}
            <div class="flex-1">
              <div class="word-font" style="font-size:1.4rem;font-weight:800;color:var(--gray-800)">${wod.word}</div>
              <div class="text-sm text-gray">${wod.ipa} · ${wod.meaning}</div>
              <button class="btn btn-icon btn-primary mt-8" onclick="window.__speak('${wod.word}')">
                ${icons.volume}
              </button>
            </div>
          </div>
        </div>
      </div>

      <button class="btn btn-primary btn-block mb-16" style="padding:16px;font-size:1rem"
        onclick="window.__navigate('learn')">
        ${stats.due > 0 ? `Continue (${stats.due} to review)` : 'Start Learning'}
      </button>

      <button class="btn btn-secondary btn-block mb-16" onclick="window.__showAddWord()">
        ${icons.plus} Add New Word
      </button>

      <div class="card mb-16">
        <div class="card-body">
          <div class="flex justify-between items-center mb-8">
            <div class="font-bold">Daily Quests</div>
            <div class="text-xs text-gray flex items-center gap-4">${p.streak > 0 ? `<span class="streak-icon-sm">${icons.fire}</span> ${p.streak} day streak` : 'Start today!'}</div>
          </div>
          <div class="stagger">
            ${[
              { icon: icons.book, label: 'Review 10 cards', xp: 20, done: todayReviewed >= 10 },
              { icon: icons.check, label: 'Complete 1 lesson', xp: 30, done: nextLesson ? false : true },
              { icon: icons.mic, label: 'Practice 1 quiz', xp: 25, done: false },
            ].map(q => `
              <div class="flex items-center justify-between" style="padding:10px 0;border-bottom:1px solid var(--gray-100)">
                <div class="flex items-center gap-8">
                  <span class="quest-icon ${q.done ? 'quest-done' : ''}">${q.done ? icons.check : q.icon}</span>
                  <span class="text-sm ${q.done ? 'text-gray' : ''}">${q.done ? '<s>' + q.label + '</s>' : q.label}</span>
                </div>
                ${q.done ? '<span class="text-xs text-indigo">Done</span>' : `<span class="text-xs text-gray">+${q.xp} XP</span>`}
              </div>
            `).join('')}
          </div>
        </div>
      </div>

      ${quizResults.length > 0 ? `
      <div class="card">
        <div class="card-body">
          <div class="font-bold mb-8">Recent Activity</div>
          ${quizResults.slice(-5).reverse().map(q => `
            <div class="flex items-center justify-between text-sm" style="padding:6px 0;border-bottom:1px solid var(--gray-100)">
              <span>${q.type || 'Quiz'}</span>
              <span>${q.pct >= 90 ? 'Excellent' : q.pct >= 70 ? 'Good' : 'Keep trying'} ${q.score}/${q.total} (${q.pct}%)</span>
            </div>
          `).join('')}
        </div>
      </div>` : ''}
    </div>
  `;
}
