// === FRENCH VOICE SELECTION (pure, testable) ===
// Tiered scoring so the best French voice wins consistently across devices.

export const VOICE_TIERS = [
  { name: 'Google', score: 100 },
  { name: 'Microsoft', score: 80 },
  { name: 'Apple', score: 60 },
  { name: '(french', score: 55 },   // macOS native format, e.g. "Amelie (French (France))"
  { name: '(français', score: 55 }, // macOS native, French-language format
];

export function voiceScore(v) {
  if (!v || !v.name) return 0;
  const n = v.name.toLowerCase();
  let score = 30; // any French voice
  for (const tier of VOICE_TIERS) {
    if (n.includes(tier.name.toLowerCase())) {
      score = tier.score;
      break;
    }
  }
  if (n.includes('natural')) score += 5;
  if (n.includes('premium')) score += 5;
  if (/fr[-_](fr|ca)/i.test(v.lang || '')) score += 3;
  return score;
}

// Pick the best French voice: higher score wins; ties fall back to order.
export function findBestFrenchVoice(voices) {
  if (!Array.isArray(voices)) return null;
  const frVoices = voices.filter(v => v && v.lang && v.lang.toLowerCase().startsWith('fr'));
  if (!frVoices.length) return null;
  let best = null;
  let bestScore = -1;
  for (const v of frVoices) {
    const s = voiceScore(v);
    if (s > bestScore) {
      bestScore = s;
      best = v;
    }
  }
  return best;
}
