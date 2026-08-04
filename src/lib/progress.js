import { get, put, getAll } from './db.js';

const XP_RULES = {
  LESSON_COMPLETE: 10,
  QUIZ_CORRECT: 5,
  STREAK_DAY: 50,
  ACHIEVEMENT: 100,
  NEW_WORD: 3,
  SPEAKING: 5,
  WRITING: 5,
  LISTENING: 5,
};

export function xpForLevel(level) {
  return Math.floor(100 * Math.pow(1.5, level - 1));
}

export async function getProgress() {
  let p = await get('progress', 'user');
  if (!p) {
    p = {
      id: 'user', streak: 0, longestStreak: 0, totalXP: 0,
      level: 1, dailyGoal: 10, lastActive: null,
      weeklyActivity: [0,0,0,0,0,0,0],
      achievements: [], wordsStudied: {},
      totalDays: 0, quizHistory: [],
    };
  }
  const today = new Date().toISOString().split('T')[0];
  const dayOfWeek = new Date().getDay();
  if (p.lastActive !== today) {
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
    if (p.lastActive === yesterday) {
      p.streak++;
    } else if (p.lastActive !== today) {
      p.streak = 0;
    }
    p.lastActive = today;
    if (!p.weeklyActivity) p.weeklyActivity = [0,0,0,0,0,0,0];
    p.weeklyActivity[dayOfWeek] = (p.weeklyActivity[dayOfWeek] || 0) + 1;
    p.totalDays = (p.totalDays || 0) + 1;
    if (p.streak > p.longestStreak) p.longestStreak = p.streak;
    await put('progress', p);
  }
  return p;
}

export async function addXP(amount, reason) {
  const p = await getProgress();
  p.totalXP += amount;
  while (p.totalXP >= xpForLevel(p.level)) {
    p.totalXP -= xpForLevel(p.level);
    p.level++;
  }
  await put('progress', p);
  return p;
}

export async function recordActivity(type) {
  const p = await getProgress();
  if (!p.weeklyActivity) p.weeklyActivity = [0,0,0,0,0,0,0];
  const day = new Date().getDay();
  p.weeklyActivity[day] = (p.weeklyActivity[day] || 0) + 1;
  await put('progress', p);
}

export async function addAchievement(name) {
  const p = await getProgress();
  if (!p.achievements.includes(name)) {
    p.achievements.push(name);
    await addXP(XP_RULES.ACHIEVEMENT, `Achievement: ${name}`);
  }
  return p;
}

export async function recordQuiz(score, total, type) {
  const p = await getProgress();
  if (!p.quizHistory) p.quizHistory = [];
  p.quizHistory.push({ date: new Date().toISOString(), score, total, type, pct: Math.round(score/total*100) });
  if (p.quizHistory.length > 100) p.quizHistory = p.quizHistory.slice(-100);
  await put('progress', p);
  return p;
}

export async function getAllCards() {
  return await getAll('cards');
}

export async function getStudyDays() {
  const p = await getProgress();
  const days = p.studyDays || {};
  const result = new Map();
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 90);
  const cutoffStr = cutoff.toISOString().split('T')[0];
  for (const [date, count] of Object.entries(days)) {
    if (date >= cutoffStr) {
      result.set(date, count);
    }
  }
  return result;
}

export async function recordStudyDay(date, count = 1) {
  const p = await getProgress();
  if (!p.studyDays) p.studyDays = {};
  p.studyDays[date] = (p.studyDays[date] || 0) + count;
  await put('progress', p);
  return p;
}

const CEFR_LEVELS = ['A0', 'A1', 'A2', 'B1', 'B2'];

export async function getAnalytics() {
  const p = await getProgress();
  const quiz = p.quizHistory || [];
  let totalReviewed = 0;
  let totalCorrect = 0;
  for (const q of quiz) {
    totalReviewed += q.total;
    totalCorrect += q.score;
  }
  const accuracy = totalReviewed > 0 ? Math.round(totalCorrect / totalReviewed * 100) : 0;
  const cefrProgress = {};
  for (const lvl of CEFR_LEVELS) {
    cefrProgress[lvl] = { studied: 0, mastered: 0 };
  }
  for (const [, info] of Object.entries(p.wordsStudied || {})) {
    const lvl = info.level || 'A0';
    if (cefrProgress[lvl]) {
      cefrProgress[lvl].studied++;
      if (info.mastered) cefrProgress[lvl].mastered++;
    }
  }
  const studyDays = await getStudyDays();
  return {
    totalStudyDays: Object.keys(p.studyDays || {}).length,
    totalReviewed,
    totalCorrect,
    accuracy,
    bestStreak: p.bestStreak || p.longestStreak || 0,
    totalXP: p.totalXP || 0,
    cefrProgress,
    studyDays,
  };
}

export { XP_RULES };
