import audioMap from '../data/audio-map.json';

let currentAudio = null;
let currentSource = null; // 'speech' or 'google'
const audioCache = new Map();

function clampRate(rate) {
  return Math.min(2, Math.max(0.5, rate || 1));
}

function sanitize(text) {
  if (!text || !text.trim()) return '';
  return text.trim().replace(/[<>]/g, '').replace(/\s+/g, ' ');
}

function getGoogleTTSUrl(text, lang) {
  return `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(text)}&tl=${lang}&client=tw-ob`;
}

function getAudioFromCache(key) {
  if (audioCache.has(key)) {
    const audio = audioCache.get(key);
    audio.currentTime = 0;
    return audio;
  }
  return null;
}

function playGoogleTTS(text, lang, rate) {
  return new Promise((resolve, reject) => {
    const key = `${lang}:${text}`;
    let audio = getAudioFromCache(key);

    if (!audio) {
      audio = new Audio();
      audio.referrerPolicy = 'no-referrer';
      audio.src = audioMap[text] || getGoogleTTSUrl(text, lang);
      audio.preload = 'auto';
      audioCache.set(key, audio);

      if (audioCache.size > 50) {
        const firstKey = audioCache.keys().next().value;
        audioCache.delete(firstKey);
      }
    }

    audio.onended = () => {
      if (currentAudio === audio) {
        currentAudio = null;
        currentSource = null;
      }
      resolve();
    };

    audio.onerror = (e) => {
      if (currentAudio === audio) {
        currentAudio = null;
        currentSource = null;
      }
      reject(e);
    };

    audio.playbackRate = rate;
    currentAudio = audio;
    currentSource = 'google';
    audio.play().catch(reject);
  });
}

function trySpeechSynthesis(text, lang, rate) {
  return new Promise((resolve, reject) => {
    if (!('speechSynthesis' in window)) {
      reject(new Error('Speech synthesis not supported'));
      return;
    }

    speechSynthesis.cancel();

    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    u.rate = rate;
    u.volume = 1;

    const voices = speechSynthesis.getVoices();
    const voiceLang = lang === 'fr' ? 'fr' : 'en';
    const voice = voices.find(v => v.lang.startsWith(voiceLang));
    if (voice) u.voice = voice;

    u.onend = () => {
      if (currentAudio === u) {
        currentAudio = null;
        currentSource = null;
      }
      resolve();
    };

    u.onerror = (e) => {
      if (currentAudio === u) {
        currentAudio = null;
        currentSource = null;
      }
      reject(e);
    };

    currentAudio = u;
    currentSource = 'speech';
    speechSynthesis.speak(u);
  });
}

export async function speak(text, lang = 'fr', rate = 1, opts = {}) {
  const clean = sanitize(text);
  if (!clean) return;

  stop();
  const clampedRate = clampRate(rate);

  try {
    await trySpeechSynthesis(clean, lang, clampedRate);
  } catch {
    try {
      await playGoogleTTS(clean, lang, clampedRate);
    } catch (googleErr) {
      console.warn('TTS failed (both Web Speech and Google):', googleErr);
      currentAudio = null;
      currentSource = null;
    }
  }
}

export function speakWord(word, opts = {}) {
  return speak(word, opts.lang || 'fr', opts.rate || 0.8, opts);
}

export function speakEnglish(text, opts = {}) {
  return speak(text, 'en', opts.rate || 1, opts);
}

export function speakSentence(french, english = null, opts = {}) {
  const cleanFrench = sanitize(french.replace(/\(.*?\)/g, '').replace(/\[.*?\]/g, ''));
  if (!cleanFrench) return;

  return speak(cleanFrench, 'fr', opts.rate || 1, opts);
}

export function stop() {
  if ('speechSynthesis' in window) {
    speechSynthesis.cancel();
  }
  if (currentAudio && currentSource === 'google' && currentAudio.pause) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
  }
  currentAudio = null;
  currentSource = null;
}

export function isSpeaking() {
  if (currentSource === 'speech' && 'speechSynthesis' in window) {
    return speechSynthesis.speaking;
  }
  if (currentSource === 'google' && currentAudio && !currentAudio.paused) {
    return true;
  }
  return false;
}

export function getVoices() {
  if (!('speechSynthesis' in window)) return [];
  return speechSynthesis.getVoices().filter(v => v.lang.startsWith('fr'));
}

if (typeof window !== 'undefined') {
  window.__speak = speak;
}
