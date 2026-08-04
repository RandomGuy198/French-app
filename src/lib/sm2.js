export const RATING = {
  AGAIN: 0,
  HARD: 1,
  GOOD: 3,
  EASY: 4,
  PERFECT: 5
};

export const RATING_LABELS = {
  0: { label: 'Again', interval: '1d', color: '#ef4444' },
  1: { label: 'Hard', interval: '3d', color: '#f59e0b' },
  3: { label: 'Good', interval: '7d', color: '#6366f1' },
  4: { label: 'Easy', interval: '15d', color: '#10b981' },
  5: { label: 'Perfect', interval: '30d', color: '#8b5cf6' },
};

export function createCard(wordId) {
  return {
    wordId,
    easiness: 2.5,
    interval: 0,
    repetitions: 0,
    due: new Date().toISOString().split('T')[0],
    lastReview: null,
    lapses: 0,
  };
}

export function sm2(card, quality) {
  const q = Math.max(0, Math.min(5, Math.round(quality)));
  if (q < 3) {
    card.lapses++;
    card.repetitions = 0;
    card.interval = 1;
  } else {
    if (card.repetitions === 0) card.interval = 1;
    else if (card.repetitions === 1) card.interval = 6;
    else card.interval = Math.round(card.interval * card.easiness);
    card.repetitions++;
  }
  card.easiness = Math.max(1.3, card.easiness + (0.1 - (5 - q) * 0.08));
  card.easiness = Math.min(2.5, card.easiness);
  const due = new Date();
  due.setDate(due.getDate() + card.interval);
  card.due = due.toISOString().split('T')[0];
  card.lastReview = new Date().toISOString().split('T')[0];
  return card;
}

export function getDueCards(cards) {
  const today = new Date().toISOString().split('T')[0];
  return cards.filter(c => c.due <= today).sort((a, b) => a.due < b.due ? -1 : 1);
}

export function getStats(cards) {
  const today = new Date().toISOString().split('T')[0];
  const due = cards.filter(c => c.due <= today).length;
  const newCards = cards.filter(c => c.repetitions === 0).length;
  const mastered = cards.filter(c => c.interval >= 30).length;
  const learning = cards.filter(c => c.repetitions > 0 && c.interval < 21).length;
  return { due, new: newCards, mastered, learning, total: cards.length };
}
