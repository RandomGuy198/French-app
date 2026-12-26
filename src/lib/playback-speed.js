// === PLAYBACK SPEED & EXERCISE CHECK HELPERS (pure, testable) ===

export const SPEED_PRESETS = [1.0, 0.7, 0.85, 1.15];

export function clampRate(rate) {
  const n = Number(rate);
  if (!Number.isFinite(n)) return 1.0;
  return Math.max(0.5, Math.min(1.2, Math.round(n * 100) / 100));
}

export function formatRate(rate) {
  const r = clampRate(rate);
  return (Math.round(r * 100) % 10 === 0 ? r.toFixed(1) : r.toFixed(2)) + '×';
}

export function nextPresetRate(currentRate) {
  const cur = clampRate(currentRate);
  const idx = SPEED_PRESETS.findIndex(p => Math.abs(p - cur) < 0.02);
  if (idx === -1) return SPEED_PRESETS[0];
  return SPEED_PRESETS[(idx + 1) % SPEED_PRESETS.length];
}

export function normalizeExerciseText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\*/g, '')
    .replace(/[.!?,;:]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function verifyCourseFill(userVal, expected) {
  const userNorm = normalizeExerciseText(userVal);
  if (!userNorm) return false;
  const expRaw = String(expected || '');
  const expNorm = normalizeExerciseText(expRaw);
  if (userNorm === expNorm) return true;

  // Accept right-hand side of equations such as "à + les = aux" -> "aux"
  if (expRaw.includes('=')) {
    const rhs = normalizeExerciseText(expRaw.split('=').pop());
    if (rhs && userNorm === rhs) return true;
  }

  // Accept single vowel letters for Ch 1 phonetic prompts ("e e", "i i", "u u")
  const pairMatch = /^([a-z])\s+\1$/.exec(expNorm);
  if (pairMatch && userNorm === pairMatch[1]) return true;

  return false;
}
