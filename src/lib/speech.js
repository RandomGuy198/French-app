export function startListening(lang = 'fr-FR', continuous = false) {
  return new Promise((resolve, reject) => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      reject(new Error('Speech recognition not supported'));
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = lang;
    recognition.continuous = continuous;
    recognition.interimResults = false;
    recognition.maxAlternatives = 3;

    let transcript = '';
    recognition.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        transcript += e.results[i][0].transcript;
      }
    };
    recognition.onend = () => resolve(transcript.trim());
    recognition.onerror = (e) => reject(e.error);
    recognition.start();
  });
}

export function scorePronunciation(spoken, expected) {
  const s = spoken.toLowerCase().trim();
  const e = expected.toLowerCase().trim();
  const dist = levenshtein(s, e);
  const maxLen = Math.max(s.length, e.length);
  const accuracy = maxLen > 0 ? 1 - (dist / maxLen) : 1;
  const score = Math.round(Math.max(0, accuracy) * 10);
  return {
    score: Math.min(10, score),
    accuracy: Math.round(accuracy * 100),
    spoken: s,
    expected: e,
    errors: dist,
  };
}

function levenshtein(a, b) {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = a[i-1] === b[j-1] ? dp[i-1][j-1] : 1 + Math.min(dp[i-1][j], dp[i][j-1], dp[i-1][j-1]);
    }
  }
  return dp[m][n];
}
