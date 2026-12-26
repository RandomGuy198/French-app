// === DATA (inlined at build time via Vite) ===
import vocabularyData from './data/vocabulary.json';
import courseChaptersData from './data/course-chapters.json';
import courseExercisesData from './data/course-exercises.json';
import audioMap from './data/audio-map.json';
import { findBestFrenchVoice } from './lib/voice.js';
import { UI_ICONS, getCategorySVG, renderWordPosterSVG } from './lib/coroq-icons.js';
import {
  initCoroqFX,
  setNavActive,
  updateDockSpirit,
  applySceneSettings,
  getSceneSettings,
  applyThemeMode,
} from './lib/coroq-fx.js';
import { isSpeechRecognitionSupported, startListening, scorePronunciation } from './lib/speech.js';
import { clampRate, formatRate, nextPresetRate, verifyCourseFill } from './lib/playback-speed.js';

// === XSS SANITIZATION ===
function sanitizeHTML(str) {
  if (str == null) return '';
  const div = document.createElement('div');
  div.textContent = String(str);
  return div.innerHTML;
}

// === SAFE LOCAL STORAGE ===
let _storageWarnShown = false;
function safeSetLocalStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch (e) {
    if (!_storageWarnShown) {
      _storageWarnShown = true;
      showToast('Storage full — some progress may not save', 'warn');
    }
  }
}
function safeGetLocalStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch (e) {
    return null;
  }
}
function safeParseJSON(str, fallback) {
  try {
    return JSON.parse(str);
  } catch (e) {
    return fallback;
  }
}

let _toastTimer = null;
let _toastRemoveTimer = null;
function showToast(message, type = 'ok') {
  clearTimeout(_toastTimer);
  clearTimeout(_toastRemoveTimer);
  document.querySelectorAll('.coroq-toast').forEach(el => el.remove());
  const toast = document.createElement('div');
  toast.className = 'coroq-toast';
  toast.dataset.type = type;
  toast.textContent = message;
  document.body.appendChild(toast);
  _toastTimer = setTimeout(() => { toast.style.opacity = '0'; }, 2400);
  _toastRemoveTimer = setTimeout(() => { toast.remove(); }, 2900);
}

// === GLOBAL ERROR HANDLER ===
let errorLog = [];
function logError(source, msg, line, stack) {
  errorLog.push({ time: new Date().toISOString(), source, msg: String(msg), line: line || 0, stack: stack || '' });
  if (errorLog.length > 100) errorLog = errorLog.slice(-100);
  safeSetLocalStorage('errorLog', JSON.stringify(errorLog));
}
const savedErrorLog = safeGetLocalStorage('errorLog');
if (savedErrorLog) errorLog = safeParseJSON(savedErrorLog, []);
window.onerror = function (msg, url, line, col, err) {
  logError('window.onerror', msg, line, err && err.stack);
  return false;
};
window.addEventListener('unhandledrejection', e => {
  logError('unhandledrejection', e.reason ? e.reason.message || String(e.reason) : 'Unknown', 0, '');
});

// === AUDIO FEEDBACK ===
let _audioCtx = null;
function getAudioCtx() {
  if (!_audioCtx) {
    try { _audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {}
  }
  return _audioCtx;
}
function playCorrectSound() {
  if (!getSettings().soundFx) return;
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + i * 0.075);
      gain.gain.setValueAtTime(0.001, t + i * 0.075);
      gain.gain.exponentialRampToValueAtTime(0.14, t + i * 0.075 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.075 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t + i * 0.075);
      osc.stop(t + i * 0.075 + 0.26);
    });
  } catch (e) {}
}
function playWrongSound() {
  if (!getSettings().soundFx) return;
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.linearRampToValueAtTime(165, t + 0.22);
    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.28);
  } catch (e) {}
}

// === STATE ===
let VOCABULARY = [];
let COURSE_CHAPTERS = [];
let COURSE_EXERCISES = new Map();
let filteredVocab = [];
let currentIdx = 0;
let currentCategory = 'All';
const $ = id => document.getElementById(id);

const FRENCH_ACCENTS = ['é', 'è', 'ê', 'ë', 'à', 'â', 'ç', 'ù', 'û', 'ô', 'î', 'ï', 'œ'];

function insertAtCursor(input, char) {
  if (!input) return;
  const start = input.selectionStart != null ? input.selectionStart : input.value.length;
  const end = input.selectionEnd != null ? input.selectionEnd : input.value.length;
  input.value = input.value.slice(0, start) + char + input.value.slice(end);
  input.focus();
  try { input.setSelectionRange(start + char.length, start + char.length); } catch (e) {}
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

function buildAccentBar(container, targetInput) {
  if (!container || !targetInput) return;
  container.innerHTML = '';
  FRENCH_ACCENTS.forEach(ch => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'accent-key';
    btn.textContent = ch;
    btn.setAttribute('aria-label', `Insert ${ch}`);
    btn.onmousedown = e => e.preventDefault();
    btn.onclick = () => insertAtCursor(targetInput, ch);
    container.appendChild(btn);
  });
}

// === WORD IMAGES (Unsplash API optional progressive enhancement over Coroq poster SVG) ===
const imageCache = {};
const UNSPLASH_KEY = '-uDM4QQrwC-1cJ3Nt0sDMQzaDstPx0P5mtkGRiML1lM';

function updateAllImageElements(word, url) {
  if (!url) return;
  document.querySelectorAll('[data-word-img]').forEach(el => {
    if (el.dataset.wordImg === word && !el.querySelector('img.word-photo')) {
      const img = document.createElement('img');
      img.className = 'word-photo';
      img.src = url;
      img.alt = word;
      img.loading = 'lazy';
      img.onload = () => img.classList.add('loaded');
      img.onerror = () => img.remove();
      el.appendChild(img);
    }
  });
}

async function fetchImage(keyword, word) {
  if (imageCache[keyword] !== undefined) return imageCache[keyword];
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    imageCache[keyword] = '';
    return '';
  }
  try {
    const res = await fetch('https://api.unsplash.com/search/photos?query=' + encodeURIComponent(keyword) + '&per_page=1&client_id=' + UNSPLASH_KEY);
    if (!res.ok) { imageCache[keyword] = ''; return ''; }
    const data = await res.json();
    if (data.results && data.results.length > 0) {
      const url = data.results[0].urls.small;
      imageCache[keyword] = url;
      updateAllImageElements(word, url);
      return url;
    }
  } catch (e) {}
  imageCache[keyword] = '';
  return '';
}

function getKeywordMap() {
  return {
    bonjour: 'sunrise greeting', bonsoir: 'sunset evening', merci: 'thank you gratitude',
    salut: 'wave hello friend', aurevoir: 'goodbye departure', bonnenuit: 'sleep goodnight',
    famille: 'family together portrait', mere: 'mother woman', pere: 'father man',
    frere: 'brothers siblings', soeur: 'sisters family', enfant: 'child happy kids',
    pain: 'bread bakery baguette', fromage: 'cheese board tasting', vin: 'wine glass red',
    cafe: 'coffee cup espresso', the: 'tea cup hot', eau: 'water glass bottle',
    croissant: 'croissant bakery breakfast', baguette: 'baguette bread french',
    maison: 'house home exterior', voiture: 'car driving road', train: 'train railway station',
    avion: 'airplane sky flying', bateau: 'boat water sailing', velo: 'bicycle cycling road',
    ecole: 'school building education', livre: 'book reading pages', musique: 'music headphones',
    chien: 'dog puppy pet', chat: 'cat kitten pet', oiseau: 'bird flying sky',
    soleil: 'sun sunshine bright', lune: 'moon night crescent', pluie: 'rain raindrops window',
    neige: 'snow winter cold', plage: 'beach sand ocean', montagne: 'mountain peak snow',
    coeur: 'heart love red', heureux: 'happy smile joy', triste: 'sad tears',
    restaurant: 'french cafe restaurant', voyage: 'paris travel tourism', fleur: 'flower bloom',
  };
}

function getWordImage(w) {
  const norm = w.word.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^a-z]/gi, '');
  const meaning = (w.meaning || '').split('/')[0].split(' (')[0].trim().toLowerCase();
  const M = getKeywordMap();
  const kw = M[norm] || M[meaning];
  if (!kw) return '';
  if (imageCache[kw] !== undefined) return imageCache[kw];
  fetchImage(kw, w.word);
  return '';
}

function prefetchImagesForWords(words) {
  return Promise.allSettled(words.slice(0, 6).map(w => {
    const url = getWordImage(w);
    return Promise.resolve(url);
  }));
}

// === AUDIO ENGINE (Android Native -> Local MP3 audioMap -> Google TTS -> Web Speech) ===
let _ttsId = 0;
const _ttsCb = {};
let androidReady = !!(window.AndroidTTS && window.AndroidTTS.isReady && window.AndroidTTS.isReady());
let _activeAudioBtn = null;
let _activeCleanup = null;
let _speakTimer = null;

window._onAndroidTTSReady = function () { androidReady = true; };
window._onAndroidTTSStart = function (id) { const c = _ttsCb[id]; if (c && c.start) c.start(); };
window._onAndroidTTSDone = function (id) { const c = _ttsCb[id]; if (c && c.done) c.done(); delete _ttsCb[id]; };
window._onAndroidTTSFail = function (id) { const c = _ttsCb[id]; if (c && c.fail) c.fail(); delete _ttsCb[id]; };

const _trimmedAudioMap = new Map();
for (const [k, v] of Object.entries(audioMap)) {
  const tk = k.trim().toLowerCase();
  if (!_trimmedAudioMap.has(tk)) _trimmedAudioMap.set(tk, v);
  const np = tk.replace(/[.!?]+$/g, '').trim();
  if (np && !_trimmedAudioMap.has(np)) _trimmedAudioMap.set(np, v);
}

function lookupAudioFile(text) {
  if (!text) return null;
  if (audioMap[text]) return audioMap[text];
  const trimmed = text.trim();
  if (audioMap[trimmed]) return audioMap[trimmed];
  const cap = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
  if (audioMap[cap]) return audioMap[cap];
  const low = trimmed.toLowerCase();
  if (audioMap[low]) return audioMap[low];
  if (_trimmedAudioMap.has(low)) return _trimmedAudioMap.get(low);
  const noPunct = low.replace(/[.!?]+$/g, '').trim();
  if (noPunct && _trimmedAudioMap.has(noPunct)) return _trimmedAudioMap.get(noPunct);
  return null;
}

function _clearPlayingClasses() {
  if (_activeAudioBtn) {
    _activeAudioBtn.classList.remove('playing');
    _activeAudioBtn = null;
  }
  document.querySelectorAll('.playing').forEach(el => el.classList.remove('playing'));
}

function stopAudio() {
  ++_ttsId;
  if (_speakTimer) {
    clearTimeout(_speakTimer);
    _speakTimer = null;
  }
  if (window.currentAudio) {
    try {
      window.currentAudio.onended = null;
      window.currentAudio.onerror = null;
      window.currentAudio.pause();
    } catch (e) {}
    window.currentAudio = null;
  }
  _ttsPlaying = false;
  _ttsQueue = [];
  if (window.speechSynthesis) {
    try { window.speechSynthesis.cancel(); } catch (e) {}
  }
  const cleanupFn = _activeCleanup;
  _activeCleanup = null;
  _clearPlayingClasses();
  if (cleanupFn) {
    try { cleanupFn(); } catch (e) {}
  }
}

let _ttsQueue = [];
let _ttsPlaying = false;

function _ttsRate() {
  const saved = parseFloat(getSettings().ttsRate);
  if (Number.isFinite(saved) && saved >= 0.5 && saved <= 1.2) return clampRate(saved);
  const el = $('voiceRate');
  const rate = el && el.value ? parseFloat(el.value) : NaN;
  if (Number.isFinite(rate) && rate >= 0.5 && rate <= 1.2) return clampRate(rate);
  return 1.0;
}

function syncPlaybackRateUI(rateInput) {
  const rate = clampRate(rateInput);
  const label = formatRate(rate);
  const slowBtn = $('audioSlowBtn');
  if (slowBtn) {
    slowBtn.textContent = label;
    slowBtn.classList.toggle('is-custom-speed', Math.abs(rate - 1.0) > 0.02);
    slowBtn.title = `Playback speed ${label} — click to cycle (1.0× → 0.7× → 0.85× → 1.15×)`;
    slowBtn.setAttribute('aria-label', `Playback speed ${label}`);
  }
  const slider = $('voiceRate');
  if (slider) slider.value = String(rate);
  const rateVal = $('rateVal');
  if (rateVal) rateVal.textContent = label;
  const select = $('settingTTSRate');
  if (select) {
    select.querySelectorAll('option[data-custom="1"]').forEach(o => o.remove());
    const match = Array.from(select.options).find(opt => Math.abs(parseFloat(opt.value) - rate) < 0.01);
    if (match) {
      select.value = match.value;
    } else {
      const customOpt = document.createElement('option');
      customOpt.value = String(rate);
      customOpt.dataset.custom = '1';
      customOpt.textContent = `Custom (${label})`;
      select.appendChild(customOpt);
      select.value = customOpt.value;
    }
  }
  if (window.currentAudio) {
    try {
      window.currentAudio.defaultPlaybackRate = rate;
      window.currentAudio.playbackRate = rate;
    } catch (e) {}
  }
}

function setPlaybackRate(rateInput, { preview = false } = {}) {
  const rate = clampRate(rateInput);
  const s = getSettings();
  s.ttsRate = rate;
  saveSettings(s);
  syncPlaybackRateUI(rate);
  if (preview) {
    if (window.currentAudio && !window.currentAudio.paused) {
      showToast(`Speed: ${formatRate(rate)}`);
    } else {
      speakWord(null, rate, $('audioSlowBtn'));
      showToast(`Speed: ${formatRate(rate)}`);
    }
  }
}

function speak(text, opts = {}) {
  if (!text) return;
  const btn = opts.btn || null;
  const rateOverride = opts.rate != null ? clampRate(opts.rate) : null;
  const onDone = opts.onEnd || null;

  // Clicking the same active audio button again stops playback cleanly
  if (btn && btn === _activeAudioBtn && (_ttsPlaying || _speakTimer) && !opts.forceRestart) {
    stopAudio();
    return;
  }

  stopAudio();
  const token = _ttsId;
  const id = 't' + token;
  const effectiveRate = rateOverride != null ? rateOverride : _ttsRate();
  _activeAudioBtn = btn;
  if (btn) btn.classList.add('playing');

  const cleanup = () => {
    if (token !== _ttsId) return;
    _activeCleanup = null;
    if (_activeAudioBtn === btn) {
      if (btn) btn.classList.remove('playing');
      _activeAudioBtn = null;
    } else if (btn) {
      btn.classList.remove('playing');
    }
    if (onDone) onDone();
  };
  _activeCleanup = onDone ? () => onDone() : null;

  androidReady = !!(window.AndroidTTS && window.AndroidTTS.isReady && window.AndroidTTS.isReady());
  if (androidReady && Math.abs(effectiveRate - 1.0) < 0.03) {
    _ttsCb[id] = {
      start() {},
      done: cleanup,
      fail() {
        if (token === _ttsId) _googleTTSSpeak(text, cleanup, effectiveRate, token);
      },
    };
    try {
      window.AndroidTTS.speak(text, id);
      return;
    } catch (e) {}
  }
  _googleTTSSpeak(text, cleanup, effectiveRate, token);
}

function _googleTTSSpeak(text, onEnd, rateOverride = null, token = _ttsId) {
  if (!text || token !== _ttsId) { if (onEnd) onEnd(); return; }
  if (_ttsPlaying) {
    _ttsQueue.push({ text, onEnd, rateOverride, token });
    return;
  }
  _ttsPlaying = true;
  const localSrc = lookupAudioFile(text);
  const url = localSrc || ('https://translate.google.com/translate_tts?ie=UTF-8&q=' + encodeURIComponent(text) + '&tl=fr&client=gtx');
  const rate = Math.max(0.5, Math.min(1.5, Number(rateOverride != null ? rateOverride : _ttsRate()) || 1.0));

  if (window.currentAudio) {
    try {
      window.currentAudio.onended = null;
      window.currentAudio.onerror = null;
      window.currentAudio.pause();
    } catch (e) {}
  }

  const audio = new Audio();
  audio.referrerPolicy = 'no-referrer';
  audio.preservesPitch = true;
  audio.mozPreservesPitch = true;
  audio.webkitPreservesPitch = true;
  audio.defaultPlaybackRate = rate;
  audio.playbackRate = rate;
  const enforceRate = () => {
    try {
      audio.defaultPlaybackRate = rate;
      audio.playbackRate = rate;
    } catch (e) {}
  };
  audio.addEventListener('loadedmetadata', enforceRate, { once: true });
  audio.addEventListener('play', enforceRate, { once: true });
  audio.src = url;
  enforceRate();
  window.currentAudio = audio;

  audio.onended = () => {
    if (token !== _ttsId) return;
    window.currentAudio = null;
    _ttsPlaying = false;
    _drainTTSQueue();
    if (onEnd) onEnd();
  };
  const fallback = () => {
    if (token !== _ttsId) return;
    window.currentAudio = null;
    _ttsPlaying = false;
    _drainTTSQueue();
    _ttsFallbackWebSpeech(text, onEnd, rate, token);
  };
  audio.onerror = fallback;
  const p = audio.play();
  if (p) p.catch(fallback);
}

function _drainTTSQueue() {
  if (!_ttsQueue.length) return;
  const next = _ttsQueue.shift();
  if (next.token === _ttsId) _googleTTSSpeak(next.text, next.onEnd, next.rateOverride, next.token);
}

function _ttsFallbackWebSpeech(text, onEnd, rateOverride = null, token = _ttsId) {
  if (!('speechSynthesis' in window) || token !== _ttsId) { if (onEnd) onEnd(); return; }
  window.speechSynthesis.cancel();
  const utt = new SpeechSynthesisUtterance(text);
  utt.lang = 'fr-FR';
  try { utt.rate = rateOverride != null ? clampRate(rateOverride) : _ttsRate(); } catch (e) { utt.rate = 1.0; }
  utt.pitch = 1.0;
  if (window._frVoice) utt.voice = window._frVoice;
  else if (window._bestFrVoice) utt.voice = window._bestFrVoice;
  utt.onend = () => { if (token === _ttsId && onEnd) onEnd(); };
  utt.onerror = () => { if (token === _ttsId && onEnd) onEnd(); };
  window.speechSynthesis.speak(utt);
}

function speakWord(text, rateOverride = null, btnEl = null) {
  const t = text || (filteredVocab[currentIdx] ? filteredVocab[currentIdx].word : '');
  const targetBtn = btnEl || (!text ? $('audioBtn') : null);
  speak(t, { btn: targetBtn, rate: rateOverride, forceRestart: rateOverride != null && btnEl === $('audioSlowBtn') });
}

function speakEnglish(text, btnEl = null) {
  if (!text || !('speechSynthesis' in window)) return;
  if (btnEl && btnEl === _activeAudioBtn && _ttsPlaying) {
    stopAudio();
    return;
  }
  stopAudio();
  const token = _ttsId;
  _ttsPlaying = true;
  _activeAudioBtn = btnEl;
  if (btnEl) btnEl.classList.add('playing');
  const utt = new SpeechSynthesisUtterance(text);
  utt.lang = 'en-US';
  utt.rate = _ttsRate();
  const finish = () => {
    if (token !== _ttsId) return;
    _ttsPlaying = false;
    if (_activeAudioBtn === btnEl && btnEl) {
      btnEl.classList.remove('playing');
      _activeAudioBtn = null;
    }
  };
  utt.onend = finish;
  utt.onerror = finish;
  window.speechSynthesis.speak(utt);
}

// === VOICE SELECTION ===
let voicesLoaded = false;
function initVoices() {
  if (voicesLoaded || typeof speechSynthesis === 'undefined') { voicesLoaded = true; return; }
  const voices = speechSynthesis.getVoices();
  const select = $('voiceSelect');
  if (!select) { voicesLoaded = true; return; }
  select.innerHTML = '';
  const frVoices = voices.filter(v => v.lang.toLowerCase().startsWith('fr'));
  window._bestFrVoice = findBestFrenchVoice(voices);
  const savedVoiceName = getSettings().voiceName || '';
  if (frVoices.length) {
    const savedMatch = savedVoiceName ? frVoices.find(v => v.name === savedVoiceName) : null;
    const initialVoice = savedMatch || window._bestFrVoice || frVoices[0];
    window._frVoice = initialVoice;
    frVoices.forEach((v, i) => {
      const opt = document.createElement('option');
      opt.value = i;
      opt.textContent = `${v.name} (${v.lang})` + (window._bestFrVoice && v.name === window._bestFrVoice.name ? ' *' : '');
      if (v === initialVoice) opt.selected = true;
      select.appendChild(opt);
    });
    select.onchange = () => {
      const picked = frVoices[parseInt(select.value, 10)];
      if (picked) {
        window._frVoice = picked;
        const s = getSettings();
        s.voiceName = picked.name;
        saveSettings(s);
      }
    };
  } else {
    const opt = document.createElement('option');
    opt.textContent = 'Offline MP3 audio active (no system French voice)';
    select.appendChild(opt);
  }
  voicesLoaded = true;
}

if (typeof speechSynthesis !== 'undefined') {
  initVoices();
  speechSynthesis.onvoiceschanged = () => { voicesLoaded = false; initVoices(); };
}

// === CATEGORIES & ATELIER RENDERING ===
function updateCatArrows() {
  const bar = $('categoriesBar');
  const left = $('catScrollLeft');
  const right = $('catScrollRight');
  if (!bar || !left || !right) return;
  left.disabled = bar.scrollLeft <= 2;
  right.disabled = bar.scrollLeft + bar.clientWidth >= bar.scrollWidth - 2;
}

function scrollCategories(dir) {
  const bar = $('categoriesBar');
  if (bar) {
    bar.scrollBy({ left: dir * 220, behavior: 'smooth' });
    setTimeout(updateCatArrows, 280);
  }
}

function selectCategory(cat) {
  stopAudio();
  currentCategory = cat;
  const bar = $('categoriesBar');
  if (bar) {
    bar.querySelectorAll('.pill').forEach(p => {
      p.classList.toggle('active', p.dataset.cat === cat);
    });
    const activePill = bar.querySelector('.pill.active');
    if (activePill) activePill.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }
  filterWords();
  currentIdx = 0;
  renderWord(0);
  setTimeout(updateCatArrows, 280);
}

function renderCategories() {
  const cats = ['All', ...new Set(VOCABULARY.map(v => v.category))];
  const bar = $('categoriesBar');
  if (!bar) return;
  const frag = document.createDocumentFragment();
  cats.forEach(c => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pill' + (c === currentCategory ? ' active' : '');
    btn.dataset.cat = c;
    btn.innerHTML = `${getCategorySVG(c)}<span>${sanitizeHTML(c)}</span>`;
    btn.onclick = () => selectCategory(c);
    frag.appendChild(btn);
  });
  bar.innerHTML = '';
  bar.appendChild(frag);
  requestAnimationFrame(updateCatArrows);
}

function renderTopicsGrid() {
  const grid = $('topicsGrid');
  if (!grid) return;
  const counts = {};
  VOCABULARY.forEach(v => { counts[v.category] = (counts[v.category] || 0) + 1; });
  const cats = ['All', ...Object.keys(counts)];
  grid.innerHTML = '';
  const frag = document.createDocumentFragment();
  cats.forEach(c => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'topic-chip' + (c === currentCategory ? ' active' : '');
    const count = c === 'All' ? VOCABULARY.length : counts[c];
    btn.innerHTML = `${getCategorySVG(c)}<span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${sanitizeHTML(c)}</span><span class="tabular" style="font-family:var(--font-mono);font-size:11px;opacity:.7">${count}</span>`;
    btn.onclick = () => {
      selectCategory(c);
      closeOverlay('topicsOverlay');
    };
    frag.appendChild(btn);
  });
  grid.appendChild(frag);
}

function filterWords() {
  filteredVocab = currentCategory === 'All'
    ? [...VOCABULARY]
    : VOCABULARY.filter(v => v.category === currentCategory);
  if ($('activeCatTag')) $('activeCatTag').textContent = currentCategory === 'All' ? 'All Topics' : currentCategory;
  if ($('wordCounter')) $('wordCounter').textContent = `Word ${filteredVocab.length ? currentIdx + 1 : 0} of ${filteredVocab.length}`;
}

function getWordSRSBadge(word) {
  const s = srsData[word];
  if (!s || s.reviewCount === 0) return { label: 'New', cls: 'tag' };
  if (s.mastered) return { label: 'Mastered', cls: 'tag tag-ok' };
  return { label: `Review ${s.interval}d`, cls: 'tag tag-verdigris' };
}

function renderWord(dirImpulse = 0) {
  if (!filteredVocab.length) return;
  const w = filteredVocab[currentIdx];
  recordWordStudied(w.word);

  const catBadge = $('catBadge');
  if (catBadge) catBadge.innerHTML = `${getCategorySVG(w.category)}<span>${sanitizeHTML(w.category)}</span>`;
  if ($('cefrBadge')) $('cefrBadge').textContent = w.cefr || 'A1';
  const srsInfo = getWordSRSBadge(w.word);
  if ($('srsBadge')) {
    $('srsBadge').className = srsInfo.cls;
    $('srsBadge').textContent = srsInfo.label;
  }

  $('wordMain').textContent = w.word;
  $('wordIpa').textContent = w.ipa || '';
  $('wordMeaning').textContent = w.meaning || '';

  if (w.note) {
    $('wordNote').style.display = '';
    $('wordNote').textContent = w.note;
  } else {
    $('wordNote').style.display = 'none';
  }

  // Coroq procedural poster artwork always renders instantly + Unsplash progressive cross-fade
  const imgEl = $('wordImage');
  imgEl.dataset.wordImg = w.word;
  imgEl.innerHTML = renderWordPosterSVG(w);
  const imgUrl = getWordImage(w);
  if (imgUrl) {
    const img = document.createElement('img');
    img.className = 'word-photo loaded';
    img.src = imgUrl;
    img.alt = w.word;
    img.loading = 'lazy';
    img.onerror = () => img.remove();
    imgEl.appendChild(img);
  }

  // Bilingual Examples
  const exList = $('examplesList');
  if (w.examples && w.examples.length) {
    $('examplesSection').style.display = '';
    exList.innerHTML = '';
    w.examples.forEach((ex, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'example-item';
      const en = Array.isArray(w.examples_en) && w.examples_en[i] ? w.examples_en[i] : '';
      btn.innerHTML = `<span class="example-play-icon">${UI_ICONS.play}</span><span class="example-texts"><span class="example-fr"></span>${en ? '<span class="example-en"></span>' : ''}</span>`;
      btn.querySelector('.example-fr').textContent = ex;
      if (en) btn.querySelector('.example-en').textContent = en;
      btn.onclick = () => {
        speak(ex, { btn });
      };
      exList.appendChild(btn);
    });
  } else {
    $('examplesSection').style.display = 'none';
  }

  // Progress & Spirit Level Meniscus
  const ratio = (currentIdx + 1) / filteredVocab.length;
  $('mainProgress').style.width = (ratio * 100).toFixed(2) + '%';
  $('wordCounter').textContent = `Word ${currentIdx + 1} of ${filteredVocab.length}`;
  updateDockSpirit(ratio, dirImpulse);

  $('btnPrev').disabled = currentIdx === 0;
  $('btnNext').disabled = currentIdx >= filteredVocab.length - 1;

  // Directional entrance animation
  const card = $('wordCard');
  card.classList.remove('animating-left', 'animating-right');
  void card.offsetWidth;
  if (dirImpulse > 0) card.classList.add('animating-left');
  else if (dirImpulse < 0) card.classList.add('animating-right');

  updateStats();
}

function goPrevWord() {
  if (currentIdx > 0) {
    stopAudio();
    currentIdx--;
    renderWord(-0.9);
  }
}
function goNextWord() {
  if (currentIdx < filteredVocab.length - 1) {
    stopAudio();
    currentIdx++;
    renderWord(0.9);
  }
}

// === OVERLAY MANAGEMENT (Unified Escape, inert, focus restore) ===
const OVERLAY_IDS = [
  'topicsOverlay', 'addOverlay', 'quizOverlay', 'wbOverlay',
  'flashcardOverlay', 'courseOverlay', 'dashOverlay', 'analyticsOverlay', 'settingsOverlay',
];
const DOCK_KEY_MAP = {
  dashboard: 'dashboard',
  course: 'course',
  flashcards: 'study',
  board: 'board',
  quiz: 'quiz',
};
let _focusReturnMap = new Map();

function syncWorkspaceNav(key) {
  const navKey = key || 'atelier';
  setNavActive(navKey);
  document.querySelectorAll('[data-dock-action]').forEach(btn => {
    const mapped = DOCK_KEY_MAP[btn.dataset.dockAction];
    if (mapped === navKey) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });
}

function closeAllOverlays() {
  closeMobileNav();
  toggleDockPopover(false);
  stopAudio();
  OVERLAY_IDS.forEach(oid => {
    const el = $(oid);
    if (el && el.classList.contains('active')) {
      el.classList.remove('active');
      if (oid === 'quizOverlay') {
        if (_quizTimer) { clearInterval(_quizTimer); _quizTimer = null; }
        quizState = null;
      }
      _focusReturnMap.delete(oid);
    }
  });
  document.body.classList.remove('overlay-open');
  const mainEl = $('main');
  if (mainEl) mainEl.inert = false;
  syncWorkspaceNav('atelier');
}

function openOverlay(id, navKey) {
  // Close mobile menu, dock popover, stale audio, and any other open overlay
  closeMobileNav();
  toggleDockPopover(false);
  stopAudio();
  OVERLAY_IDS.forEach(oid => {
    if (oid === id) return;
    const other = $(oid);
    if (other && other.classList.contains('active')) {
      other.classList.remove('active');
      if (oid === 'quizOverlay') {
        if (_quizTimer) { clearInterval(_quizTimer); _quizTimer = null; }
        quizState = null;
      }
      _focusReturnMap.delete(oid);
    }
  });
  const el = $(id);
  if (!el) return;
  _focusReturnMap.set(id, document.activeElement);
  el.classList.add('active');
  document.body.classList.add('overlay-open');
  const mainEl = $('main');
  if (mainEl) mainEl.inert = true;
  if (navKey) syncWorkspaceNav(navKey);
  const firstFocus = el.querySelector('input, button, select, [tabindex="0"]');
  if (firstFocus && typeof firstFocus.focus === 'function') {
    setTimeout(() => firstFocus.focus({ preventScroll: true }), 40);
  }
}

function closeOverlay(id) {
  const el = $(id);
  if (!el) return;
  el.classList.remove('active');
  stopAudio();
  if (id === 'quizOverlay') {
    if (_quizTimer) { clearInterval(_quizTimer); _quizTimer = null; }
    quizState = null;
  }
  const anyOpen = OVERLAY_IDS.some(oid => $(oid) && $(oid).classList.contains('active'));
  if (!anyOpen) {
    document.body.classList.remove('overlay-open');
    const mainEl = $('main');
    if (mainEl) mainEl.inert = false;
    syncWorkspaceNav('atelier');
  }
  const prev = _focusReturnMap.get(id);
  _focusReturnMap.delete(id);
  if (prev && typeof prev.focus === 'function') {
    try { prev.focus({ preventScroll: true }); } catch (e) {}
  }
}

function closeTopOverlay() {
  const pop = $('dockPopover');
  if (pop && pop.classList.contains('open')) { toggleDockPopover(false); return true; }
  const dd = $('hamburgerDropdown');
  if (dd && dd.classList.contains('show')) { closeMobileNav(); return true; }
  for (let i = OVERLAY_IDS.length - 1; i >= 0; i--) {
    const id = OVERLAY_IDS[i];
    if ($(id) && $(id).classList.contains('active')) {
      closeOverlay(id);
      return true;
    }
  }
  return false;
}

// === MOBILE NAV & DOCK POPOVER ===
function toggleHamburger() {
  const btn = $('hamburgerBtn');
  const dd = $('hamburgerDropdown');
  const bd = $('navSheetBackdrop');
  if (!btn || !dd) return;
  const open = !dd.classList.contains('show');
  btn.classList.toggle('open', open);
  btn.setAttribute('aria-expanded', String(open));
  dd.classList.toggle('show', open);
  if (bd) bd.classList.toggle('show', open);
}
function closeMobileNav() {
  const btn = $('hamburgerBtn');
  const dd = $('hamburgerDropdown');
  const bd = $('navSheetBackdrop');
  if (btn) { btn.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); }
  if (dd) dd.classList.remove('show');
  if (bd) bd.classList.remove('show');
}

function toggleDockPopover(force) {
  const pop = $('dockPopover');
  const btn = $('dockStudioBtn');
  if (!pop || !btn) return;
  const next = typeof force === 'boolean' ? force : !pop.classList.contains('open');
  pop.classList.toggle('open', next);
  btn.setAttribute('aria-expanded', String(next));
  btn.setAttribute('aria-pressed', String(next));
}

// === QUIZ (6 Modes + Accent Bar + Keyboard 1-4 + Speaking) ===
let quizState = null;
let _quizTimer = null;

function openQuiz() {
  openOverlay('quizOverlay', 'quiz');
  $('quizStart').style.display = '';
  $('quizActive').style.display = 'none';
  $('quizEnd').style.display = 'none';
}

function startQuiz(type) {
  if (_quizTimer) { clearInterval(_quizTimer); _quizTimer = null; }
  const count = type === 'timed' ? 20 : 10;
  const shuffled = shuffle([...VOCABULARY]).slice(0, count);
  quizState = {
    type,
    words: shuffled,
    idx: 0,
    score: 0,
    streak: 0,
    maxStreak: 0,
    answered: false,
    results: [],
    timeLeft: type === 'timed' ? 60 : null,
  };
  $('quizStart').style.display = 'none';
  $('quizActive').style.display = '';
  $('quizEnd').style.display = 'none';

  if (type === 'timed') {
    $('qTimer').textContent = '60s';
    _quizTimer = setInterval(() => {
      if (!quizState) { clearInterval(_quizTimer); _quizTimer = null; return; }
      quizState.timeLeft--;
      $('qTimer').textContent = `${Math.max(0, quizState.timeLeft)}s`;
      if (quizState.timeLeft <= 0) {
        clearInterval(_quizTimer);
        _quizTimer = null;
        endQuiz();
      }
    }, 1000);
  } else {
    $('qTimer').textContent = '';
  }

  prefetchImagesForWords(shuffled).then(() => renderQuizQuestion());
}

function renderQuizQuestion() {
  const q = quizState;
  if (!q) return;
  if (q.idx >= q.words.length) { endQuiz(); return; }
  const w = q.words[q.idx];
  q.answered = false;

  const existingNext = $('quizNextBtn');
  if (existingNext) existingNext.remove();

  $('qCount').textContent = `${q.idx + 1} / ${q.words.length}`;
  $('qScore').textContent = `Score ${q.score}/${q.words.length}`;
  $('qStreak').textContent = q.streak > 1 ? `Streak ${q.streak}` : '';
  $('qProgress').style.width = ((q.idx / q.words.length) * 100) + '%';
  $('qFeedback').textContent = '';
  $('qFeedback').className = 'quiz-feedback';
  $('qHint').style.display = '';

  const promptEl = $('qPrompt');
  const inputArea = $('qInputArea');
  promptEl.innerHTML = '';
  inputArea.innerHTML = '';

  if (q.type === 'listen') {
    q.currentDir = 'listen';
    const lbl = document.createElement('div');
    lbl.className = 'label';
    lbl.textContent = 'Listen & Type';
    promptEl.appendChild(lbl);
    const play = document.createElement('button');
    play.type = 'button';
    play.className = 'quiz-play-btn';
    play.innerHTML = UI_ICONS.headphones;
    play.setAttribute('aria-label', 'Play audio');
    play.onclick = () => speakWord(w.word, null, play);
    promptEl.appendChild(play);
    const ipa = document.createElement('div');
    ipa.className = 'ipa';
    ipa.style.marginTop = '10px';
    ipa.textContent = w.ipa || '';
    promptEl.appendChild(ipa);
    const mean = document.createElement('div');
    mean.style.cssText = 'font-size:13.5px;color:var(--color-vapor-2);margin-top:4px';
    mean.textContent = w.meaning;
    promptEl.appendChild(mean);

    const wrap = document.createElement('div');
    wrap.className = 'quiz-input-wrap';
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.className = 'quiz-input';
    inp.id = 'quizInput';
    inp.placeholder = 'Type the French word...';
    inp.autocomplete = 'off';
    inp.spellcheck = false;
    wrap.appendChild(inp);
    const sub = document.createElement('button');
    sub.type = 'button';
    sub.className = 'quiz-submit';
    sub.textContent = 'Check';
    sub.onclick = checkListenAnswer;
    wrap.appendChild(sub);
    inputArea.appendChild(wrap);

    const accentBar = document.createElement('div');
    accentBar.className = 'accent-bar';
    buildAccentBar(accentBar, inp);
    inputArea.appendChild(accentBar);

    inp.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        if (!q.answered) checkListenAnswer();
        else if ($('quizNextBtn')) $('quizNextBtn').click();
      }
    });
    setTimeout(() => { inp.focus(); speakWord(w.word, null, play); }, 100);
  } else if (q.type === 'speak') {
    q.currentDir = 'speak';
    const lbl = document.createElement('div');
    lbl.className = 'label';
    lbl.textContent = 'Pronounce Aloud (fr-FR)';
    promptEl.appendChild(lbl);
    const wd = document.createElement('div');
    wd.className = 'word';
    wd.textContent = w.word;
    promptEl.appendChild(wd);
    const ipa = document.createElement('div');
    ipa.className = 'ipa';
    ipa.textContent = w.ipa || '';
    promptEl.appendChild(ipa);
    const mean = document.createElement('div');
    mean.style.cssText = 'font-size:14px;color:var(--color-vapor-2);margin-top:4px';
    mean.textContent = w.meaning;
    promptEl.appendChild(mean);

    const controls = document.createElement('div');
    controls.style.cssText = 'display:flex;justify-content:center;gap:12px;margin-top:14px;flex-wrap:wrap';
    const hearBtn = document.createElement('button');
    hearBtn.type = 'button';
    hearBtn.className = 'btn btn-outline';
    hearBtn.innerHTML = `${UI_ICONS.volume}<span>Hear Model</span>`;
    hearBtn.onclick = () => speakWord(w.word, null, hearBtn);
    controls.appendChild(hearBtn);

    const micBtn = document.createElement('button');
    micBtn.type = 'button';
    micBtn.className = 'btn btn-primary';
    micBtn.innerHTML = `${UI_ICONS.mic}<span>Record Speech</span>`;
    controls.appendChild(micBtn);
    inputArea.appendChild(controls);

    if (!isSpeechRecognitionSupported()) {
      $('qFeedback').textContent = 'Microphone speech recognition requires Chrome/Edge. Tap Skip or hear model.';
      $('qFeedback').className = 'quiz-feedback';
      micBtn.disabled = true;
    } else {
      micBtn.onclick = async () => {
        if (q.answered) return;
        micBtn.disabled = true;
        micBtn.innerHTML = `${UI_ICONS.mic}<span>Listening...</span>`;
        try {
          const spoken = await startListening('fr-FR');
          const result = scorePronunciation(spoken, w.word);
          q.answered = true;
          const ok = result.score >= 6;
          recordAnswer(ok, `Heard "${result.spoken || 'nothing'}" — ${result.accuracy}% match`);
        } catch (err) {
          micBtn.disabled = false;
          micBtn.innerHTML = `${UI_ICONS.mic}<span>Try Again</span>`;
          $('qFeedback').textContent = err.message || 'Microphone access denied.';
          $('qFeedback').className = 'quiz-feedback wrong';
        }
      };
    }
    const skipBtn = document.createElement('button');
    skipBtn.type = 'button';
    skipBtn.className = 'quiz-next-btn';
    skipBtn.id = 'quizNextBtn';
    skipBtn.textContent = q.idx + 1 >= q.words.length ? 'Finish Quiz' : 'Skip Word';
    skipBtn.onclick = () => { q.idx++; renderQuizQuestion(); };
    inputArea.after(skipBtn);
  } else {
    const dir = q.type === 'fr2en' ? 'fr2en' : q.type === 'en2fr' ? 'en2fr' : (Math.random() < 0.5 ? 'fr2en' : 'en2fr');
    q.currentDir = dir;
    const lbl = document.createElement('div');
    lbl.className = 'label';
    lbl.textContent = dir === 'fr2en' ? `${w.category} · Translate to English` : `${w.category} · Translate to French`;
    promptEl.appendChild(lbl);

    const play = document.createElement('button');
    play.type = 'button';
    play.className = 'quiz-play-btn';
    play.innerHTML = UI_ICONS.volume;
    play.setAttribute('aria-label', 'Play pronunciation');
    play.onclick = () => (dir === 'fr2en' ? speakWord(w.word, null, play) : speakEnglish(w.meaning, play));
    promptEl.appendChild(play);

    const wd = document.createElement('div');
    wd.className = 'word';
    wd.textContent = dir === 'fr2en' ? w.word : w.meaning;
    promptEl.appendChild(wd);

    if (dir === 'fr2en' && w.ipa) {
      const ipa = document.createElement('div');
      ipa.className = 'ipa';
      ipa.textContent = w.ipa;
      promptEl.appendChild(ipa);
    }
    renderMCOptions(w, dir);
  }
}

function renderMCOptions(correct, dir) {
  const pool = VOCABULARY.filter(v => v.word !== correct.word);
  const wrong = shuffle(pool).slice(0, 3);
  const options = shuffle([correct, ...wrong]);
  const container = document.createElement('div');
  container.className = 'mc-options';

  options.forEach((o, idx) => {
    const val = dir === 'fr2en' ? o.meaning : o.word;
    const correctVal = dir === 'fr2en' ? correct.meaning : correct.word;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mc-option';
    btn.dataset.val = val;
    btn.dataset.mcKey = String(idx + 1);
    btn.onclick = () => checkMC(btn, correctVal);

    const key = document.createElement('span');
    key.className = 'mc-option-key';
    key.textContent = String(idx + 1);
    btn.appendChild(key);

    const txt = document.createElement('span');
    txt.className = 'mc-option-text';
    txt.textContent = val;
    btn.appendChild(txt);

    const playBtn = document.createElement('span');
    playBtn.className = 'mc-play-btn';
    playBtn.innerHTML = UI_ICONS.volume;
    playBtn.onclick = e => {
      e.stopPropagation();
      if (dir === 'fr2en') speakEnglish(o.meaning, playBtn);
      else speakWord(o.word, null, playBtn);
    };
    btn.appendChild(playBtn);

    container.appendChild(btn);
  });

  $('qInputArea').innerHTML = '';
  $('qInputArea').appendChild(container);
}

function checkMC(btn, correctVal) {
  if (!quizState || quizState.answered) return;
  quizState.answered = true;
  const correct = btn.dataset.val === correctVal;
  btn.classList.add(correct ? 'correct' : 'wrong');
  document.querySelectorAll('.mc-option').forEach(b => {
    b.classList.add('locked');
    b.setAttribute('aria-disabled', 'true');
    if (b.dataset.val === correctVal) b.classList.add('correct');
  });
  recordAnswer(correct);
}

function checkListenAnswer() {
  if (!quizState || quizState.answered) return;
  const w = quizState.words[quizState.idx];
  const inp = $('quizInput');
  const raw = inp ? inp.value.trim() : '';
  if (!raw) {
    if (inp) inp.focus();
    $('qFeedback').textContent = 'Type the French word first';
    $('qFeedback').className = 'quiz-feedback';
    return;
  }
  const clean = s => String(s || '').toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim();
  const correct = clean(raw) === clean(w.word);
  quizState.answered = true;
  inp.classList.add(correct ? 'correct' : 'wrong');
  inp.disabled = true;
  document.querySelectorAll('#qInputArea .quiz-submit, #qInputArea .accent-key').forEach(el => { el.disabled = true; });
  recordAnswer(correct, correct ? 'Correct!' : `Answer: ${w.word}`);
}

function recordAnswer(correct, customFeedback = '') {
  const q = quizState;
  const w = q.words[q.idx];
  q.results.push({ word: w, correct });
  if (correct) {
    q.score++;
    q.streak++;
    if (q.streak > q.maxStreak) q.maxStreak = q.streak;
    playCorrectSound();
    addXP(GAMIFICATION.XP_PER_CORRECT);
    $('qFeedback').textContent = customFeedback || 'Correct! +10 XP';
    $('qFeedback').className = 'quiz-feedback correct';
    if (q.streak >= 3) fireConfetti();
  } else {
    q.streak = 0;
    playWrongSound();
    const target = (q.currentDir || q.type) === 'fr2en' ? w.meaning : w.word;
    $('qFeedback').textContent = customFeedback || `Correct answer: ${target}`;
    $('qFeedback').className = 'quiz-feedback wrong';
  }
  $('qHint').style.display = 'none';
  if (!$('quizNextBtn')) {
    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.id = 'quizNextBtn';
    nextBtn.className = 'quiz-next-btn';
    nextBtn.textContent = q.idx + 1 >= q.words.length ? 'Finish Quiz' : 'Next Question';
    nextBtn.onclick = () => { q.idx++; renderQuizQuestion(); };
    $('qInputArea').after(nextBtn);
    nextBtn.focus({ preventScroll: true });
  }
  $('qProgress').style.width = (((q.idx + 1) / q.words.length) * 100) + '%';
  $('qScore').textContent = `Score ${q.score}/${q.words.length}`;
  $('qStreak').textContent = q.streak > 1 ? `Streak ${q.streak}` : '';
}

function endQuiz() {
  if (_quizTimer) { clearInterval(_quizTimer); _quizTimer = null; }
  $('quizActive').style.display = 'none';
  $('quizEnd').style.display = '';
  const q = quizState;
  const answeredTotal = Math.max(1, q.words.length);
  const pct = Math.round((q.score / answeredTotal) * 100);
  const wrong = q.results.filter(r => !r.correct);
  recordQuizScore(q.score, answeredTotal, q.type);
  gamState.dailyQuestsDone[1] = true;
  if (pct === 100) addXP(GAMIFICATION.XP_PER_QUIZ_PERFECT);
  else saveGamState();
  updateStats();

  const endEl = $('quizEnd');
  endEl.innerHTML = '';
  const big = document.createElement('div');
  big.className = 'score-big';
  big.textContent = `${q.score}/${answeredTotal}`;
  endEl.appendChild(big);
  const lbl = document.createElement('div');
  lbl.className = 'score-label';
  lbl.textContent = 'Correct Answers';
  endEl.appendChild(lbl);
  const pctEl = document.createElement('div');
  pctEl.className = 'score-pct ' + (pct >= 80 ? 'great' : pct >= 50 ? 'ok' : 'bad');
  pctEl.textContent = `${pct}%`;
  endEl.appendChild(pctEl);
  const streak = document.createElement('p');
  streak.style.cssText = 'color:var(--color-vapor-2);font-size:14px';
  streak.textContent = `Max streak: ${q.maxStreak}`;
  endEl.appendChild(streak);

  if (wrong.length) {
    const rl = document.createElement('div');
    rl.className = 'review-list';
    const rlh = document.createElement('h4');
    rlh.textContent = 'Review these words';
    rl.appendChild(rlh);
    wrong.forEach(r => {
      const ri = document.createElement('div');
      ri.className = 'review-item';
      const fr = document.createElement('span');
      fr.className = 'fr';
      fr.textContent = r.word.word;
      const en = document.createElement('span');
      en.className = 'en';
      en.textContent = r.word.meaning;
      ri.appendChild(fr);
      ri.appendChild(en);
      rl.appendChild(ri);
    });
    endEl.appendChild(rl);
  }
  const acts = document.createElement('div');
  acts.className = 'actions';
  const retryBtn = document.createElement('button');
  retryBtn.type = 'button';
  retryBtn.className = 'btn btn-primary';
  retryBtn.textContent = 'Try Again';
  retryBtn.onclick = () => startQuiz(q.type);
  const modesBtn = document.createElement('button');
  modesBtn.type = 'button';
  modesBtn.className = 'btn btn-outline';
  modesBtn.textContent = 'All Modes';
  modesBtn.onclick = () => openQuiz();
  const doneBtn = document.createElement('button');
  doneBtn.type = 'button';
  doneBtn.className = 'btn btn-outline';
  doneBtn.textContent = 'Done';
  doneBtn.onclick = () => closeOverlay('quizOverlay');
  acts.appendChild(retryBtn);
  acts.appendChild(modesBtn);
  acts.appendChild(doneBtn);
  endEl.appendChild(acts);
  if (pct >= 80) fireConfetti();
}

// === MOLTEN EMBER CONFETTI ===
function fireConfetti() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || getSceneSettings().motion === 'paused') return;
  const colors = ['#ffa667', '#ff8a3d', '#d07a3e', '#d9b66b', '#6fc2ae', '#f1e9df'];
  for (let i = 0; i < 42; i++) {
    const el = document.createElement('div');
    el.className = 'confetti-piece';
    el.style.left = Math.random() * 100 + 'vw';
    el.style.top = '-10px';
    el.style.width = (Math.random() * 8 + 5) + 'px';
    el.style.height = (Math.random() * 8 + 5) + 'px';
    el.style.background = colors[Math.floor(Math.random() * colors.length)];
    el.style.borderRadius = Math.random() > 0.45 ? '50%' : '2px';
    el.style.setProperty('--dx', (Math.random() * 220 - 110) + 'px');
    el.style.setProperty('--dy', (window.innerHeight * 0.85) + 'px');
    el.style.setProperty('--rot', (Math.random() * 720 - 360) + 'deg');
    el.style.setProperty('--dur', (Math.random() * 0.55 + 0.65) + 's');
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1400);
  }
}

// === WORD BOARD / LEXICON (60fps DocumentFragment + CEFR filters + Audio chip) ===
let wbCefrFilter = 'all';

function openWordBoard() {
  openOverlay('wbOverlay', 'board');
  renderWordBoard();
}

function normText(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function renderWordBoard() {
  const search = normText($('wbSearch') ? $('wbSearch').value.trim() : '');
  const byCategory = {};
  let total = 0;
  VOCABULARY.forEach(w => {
    if (wbCefrFilter !== 'all' && w.cefr !== wbCefrFilter) return;
    if (search && !normText(w.word).includes(search) && !normText(w.meaning).includes(search)) return;
    if (!byCategory[w.category]) byCategory[w.category] = [];
    byCategory[w.category].push(w);
    total++;
  });
  if ($('wbCount')) $('wbCount').textContent = `${total} word${total === 1 ? '' : 's'}`;
  const body = $('wbBody');
  body.innerHTML = '';
  if (!total) {
    const p = document.createElement('p');
    p.style.cssText = 'text-align:center;color:var(--color-vapor-3);padding:48px 16px';
    p.textContent = 'No matching words found.';
    body.appendChild(p);
    return;
  }
  const frag = document.createDocumentFragment();
  Object.keys(byCategory).forEach(cat => {
    const catDiv = document.createElement('div');
    catDiv.className = 'wb-category';
    const h = document.createElement('h3');
    h.textContent = `${cat} (${byCategory[cat].length})`;
    catDiv.appendChild(h);
    const wrap = document.createElement('div');
    wrap.className = 'wb-words';
    byCategory[cat].forEach(w => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'wb-word' + (srsData[w.word] && srsData[w.word].mastered ? ' mastered' : '');
      const lbl = document.createElement('span');
      lbl.textContent = w.word;
      chip.appendChild(lbl);
      const sp = document.createElement('span');
      sp.className = 'wb-word-play';
      sp.innerHTML = UI_ICONS.volume;
      sp.title = `Listen to ${w.word}`;
      sp.onclick = e => { e.stopPropagation(); speakWord(w.word, null, sp); };
      chip.appendChild(sp);
      chip.onclick = () => goToWord(w.word);
      wrap.appendChild(chip);
    });
    catDiv.appendChild(wrap);
    frag.appendChild(catDiv);
  });
  body.appendChild(frag);
}

function goToWord(word) {
  let idx = filteredVocab.findIndex(v => v.word === word);
  if (idx === -1) {
    selectCategory('All');
    idx = filteredVocab.findIndex(v => v.word === word);
  }
  if (idx !== -1) {
    currentIdx = idx;
    renderWord(0.5);
  }
  closeOverlay('wbOverlay');
}

// === UTILITIES ===
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function todayStr() { return new Date().toISOString().slice(0, 10); }
function daysFromNow(n) { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
function dateDiffDays(a, b) { return Math.round((new Date(a) - new Date(b)) / 86400000); }

// === SRS / FLASHCARDS (SM-2) ===
let srsData = {};
function saveSRS() { safeSetLocalStorage('srsData', JSON.stringify(srsData)); }
function loadSRS() {
  const d = safeGetLocalStorage('srsData');
  if (d) srsData = safeParseJSON(d, {});
}
function sm2(card, quality) {
  const q = quality;
  let { ef, interval, rep } = card;
  if (q < 3) { rep = 0; interval = 1; }
  else {
    if (rep === 0) interval = 1;
    else if (rep === 1) interval = 6;
    else interval = Math.round(interval * ef);
    rep++;
  }
  ef = Math.max(1.3, ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
  return {
    ef: Math.round(ef * 100) / 100,
    interval,
    rep,
    nextReview: daysFromNow(interval),
    lastReview: todayStr(),
    reviewCount: (card.reviewCount || 0) + 1,
    mastered: interval >= 30,
  };
}
function getSRS(word) {
  if (!srsData[word]) {
    srsData[word] = { ef: 2.5, interval: 0, rep: 0, nextReview: todayStr(), lastReview: null, reviewCount: 0, mastered: false };
  }
  return srsData[word];
}
function getDueCount() {
  const today = todayStr();
  return VOCABULARY.filter(w => {
    const s = srsData[w.word];
    return !s || (!s.mastered && s.nextReview <= today);
  }).length;
}
function getNewCount() {
  return VOCABULARY.filter(w => !srsData[w.word] || srsData[w.word].reviewCount === 0).length;
}
function getMasteredCount() {
  return Object.values(srsData).filter(s => s.mastered).length;
}
function getOverdueCount() {
  const today = todayStr();
  return VOCABULARY.filter(w => {
    const s = srsData[w.word];
    return s && !s.mastered && s.lastReview && s.nextReview < today;
  }).length;
}
function buildFCQueue() {
  const today = todayStr();
  const overdue = [], dueToday = [], newCards = [];
  VOCABULARY.forEach(w => {
    const s = srsData[w.word];
    if (!s || s.reviewCount === 0 || !s.lastReview) newCards.push(w);
    else if (s.nextReview < today) overdue.push(w);
    else if (s.nextReview === today) dueToday.push(w);
  });
  return [...shuffle(overdue), ...shuffle(dueToday), ...shuffle(newCards)];
}

let fcSession = { queue: [], idx: 0, studied: 0, correct: 0, word: '', transitioning: false };
function openFlashcards() {
  openOverlay('flashcardOverlay', 'study');
  $('fcStart').style.display = '';
  $('fcActive').style.display = 'none';
  $('fcEnd').style.display = 'none';
  renderFCOverview();
}
function renderFCOverview() {
  const total = VOCABULARY.length;
  const due = getDueCount();
  const newCount = getNewCount();
  const overdue = getOverdueCount();
  const mastered = getMasteredCount();
  const limit = Math.max(5, Math.min(50, parseInt(getSettings().newCardsPerDay, 10) || 20));
  $('fcOverview').innerHTML = `
    <div class="fc-overview-grid">
      <div class="fc-ov-box"><div class="fc-ov-num">${total}</div><div class="fc-ov-lbl">Total</div></div>
      <div class="fc-ov-box"><div class="fc-ov-num" style="color:var(--color-ok)">${mastered}</div><div class="fc-ov-lbl">Mastered</div></div>
      <div class="fc-ov-box"><div class="fc-ov-num" style="color:var(--color-flame-bright)">${due}</div><div class="fc-ov-lbl">Due</div></div>
      <div class="fc-ov-box"><div class="fc-ov-num" style="color:var(--color-danger)">${overdue}</div><div class="fc-ov-lbl">Overdue</div></div>
    </div>
    <p style="font-size:13.5px;color:var(--color-vapor-2)">${newCount} new cards ready &middot; Session cap: ${limit}</p>
  `;
  const btn = $('btnStartReview');
  if (due + newCount === 0) {
    btn.textContent = 'All caught up';
    btn.disabled = true;
  } else {
    btn.textContent = `Start Review (${Math.min(due + newCount, limit)} cards)`;
    btn.disabled = false;
  }
}
function startFCReview() {
  const limit = Math.max(5, Math.min(50, parseInt(getSettings().newCardsPerDay, 10) || 20));
  const queue = buildFCQueue().slice(0, limit);
  if (!queue.length) return;
  fcSession = { queue, idx: 0, studied: 0, correct: 0, word: '', transitioning: false };
  $('fcStart').style.display = 'none';
  $('fcActive').style.display = '';
  $('fcEnd').style.display = 'none';
  renderFCQuestion();
}
function renderFCQuestion() {
  const { queue, idx } = fcSession;
  if (idx >= queue.length) { endFCReview(); return; }
  const w = queue[idx];
  fcSession.word = w.word;
  fcSession.transitioning = false;
  document.querySelectorAll('#fcRatingBar button').forEach(b => { b.disabled = false; });
  const card = getSRS(w.word);

  $('fcCount').textContent = `Card ${idx + 1} / ${queue.length}`;
  $('fcScore').textContent = fcSession.studied > 0 ? `${Math.round(fcSession.correct / fcSession.studied * 100)}% accuracy` : '';
  $('fcProgress').style.width = ((idx / queue.length) * 100) + '%';

  const pGood = sm2({ ...card }, 3);
  const pEasy = sm2({ ...card }, 4);
  const pPerfect = sm2({ ...card }, 5);
  const fmt = d => (d >= 30 ? `${Math.round(d / 30)}mo` : `${d}d`);
  $('fcGoodInterval').textContent = fmt(pGood.interval);
  $('fcEasyInterval').textContent = fmt(pEasy.interval);
  $('fcPerfectInterval').textContent = fmt(pPerfect.interval);

  const examplesHTML = (w.examples && w.examples.length)
    ? `<div class="fc-examples"><div class="fc-examples-title">Examples</div>${w.examples.map(ex => `<div class="fc-example" data-speak="${sanitizeHTML(ex)}">${sanitizeHTML(ex)}</div>`).join('')}</div>`
    : '';
  const showFrFront = Math.random() < 0.6;
  const frontHTML = showFrFront
    ? `<div class="fc-cat">${sanitizeHTML(w.cefr || 'A1')} &middot; ${sanitizeHTML(w.category)}</div><div class="fc-word">${sanitizeHTML(w.word)}</div><div class="fc-ipa">${sanitizeHTML(w.ipa || '')}</div><div class="fc-hint">Tap or press Space to reveal</div>`
    : `<div class="fc-cat">${sanitizeHTML(w.cefr || 'A1')} &middot; ${sanitizeHTML(w.category)}</div><div class="fc-word" style="font-size:1.55rem">${sanitizeHTML(w.meaning)}</div><div class="fc-hint">Recall in French, then flip</div>`;
  const backHTML = showFrFront
    ? `<div class="fc-meaning">${sanitizeHTML(w.meaning)}</div><div class="fc-note">${sanitizeHTML(w.note || '')}</div>${examplesHTML}`
    : `<div class="fc-meaning">${sanitizeHTML(w.word)}</div><div class="fc-ipa">${sanitizeHTML(w.ipa || '')}</div><div class="fc-note">${sanitizeHTML(w.note || '')}</div>${examplesHTML}`;

  const area = $('fcCardArea');
  area.innerHTML = `
    <div class="fc-card-container" id="fcCardContainer">
      <div class="fc-card-inner" id="fcCardInner">
        <div class="fc-face fc-front">${frontHTML}</div>
        <div class="fc-face fc-back">${backHTML}</div>
      </div>
    </div>
    <div style="text-align:center">
      <button class="fc-speak-btn" id="fcSpeakBtn" type="button">${UI_ICONS.volume}<span>Listen</span></button>
    </div>
  `;
  area.querySelectorAll('.fc-example').forEach(el => {
    el.onclick = e => { e.stopPropagation(); speakWord(el.dataset.speak, null, el); };
  });
  $('fcRatingBar').style.display = 'none';
  updateFCStats();

  const container = $('fcCardContainer');
  container.onclick = () => flipFCCard();
  let touchStartY = 0;
  container.addEventListener('touchstart', e => { touchStartY = e.touches[0].clientY; }, { passive: true });
  container.addEventListener('touchend', e => {
    const dy = touchStartY - e.changedTouches[0].clientY;
    const inner = $('fcCardInner');
    if (!inner) return;
    if (!inner.classList.contains('flipped')) { if (dy > 48) flipFCCard(); }
    else { if (dy > 48) rateFCCard(3); else if (dy < -48) rateFCCard(0); }
  }, { passive: true });
}
function flipFCCard() {
  const inner = $('fcCardInner');
  if (!inner) return;
  inner.classList.toggle('flipped');
  $('fcRatingBar').style.display = inner.classList.contains('flipped') ? 'grid' : 'none';
}
function rateFCCard(quality) {
  if (fcSession.transitioning) return;
  const w = fcSession.queue[fcSession.idx];
  if (!w) return;
  fcSession.transitioning = true;
  document.querySelectorAll('#fcRatingBar button').forEach(b => { b.disabled = true; });
  srsData[w.word] = sm2(getSRS(w.word), quality);
  saveSRS();
  gamState.wordsStudiedToday++;
  fcSession.studied++;
  if (quality >= 3) {
    fcSession.correct++;
    playCorrectSound();
    addXP(GAMIFICATION.XP_PER_FLASHCARD);
  } else {
    playWrongSound();
  }
  updateStats();
  fcSession.idx++;
  setTimeout(() => renderFCQuestion(), 180);
}
function updateFCStats() {
  const { studied, correct } = fcSession;
  $('fcSessionStats').innerHTML = studied > 0
    ? `Studied <span>${studied}</span> &middot; Correct <span>${correct}</span> &middot; Accuracy <span>${Math.round(correct / studied * 100)}%</span>`
    : 'Tap the card or press Space to flip';
}
function endFCReview() {
  $('fcActive').style.display = 'none';
  $('fcEnd').style.display = '';
  const { studied, correct } = fcSession;
  const pct = studied > 0 ? Math.round(correct / studied * 100) : 0;
  const endEl = $('fcEnd');
  endEl.innerHTML = `
    <div class="score-big">${correct}/${studied}</div>
    <div class="score-label">Cards Recalled</div>
    <div class="score-pct ${pct >= 80 ? 'great' : pct >= 50 ? 'ok' : 'bad'}">${pct}%</div>
    <p style="color:var(--color-vapor-2);font-size:14px">${getMasteredCount()} total words mastered via SM-2.</p>
    <div class="actions">
      <button class="btn btn-primary" id="fcRetryBtn" type="button">Review More</button>
      <button class="btn btn-outline" id="fcDoneBtn" type="button">Done</button>
    </div>
  `;
  $('fcRetryBtn').onclick = () => { $('fcEnd').style.display = 'none'; $('fcStart').style.display = ''; renderFCOverview(); };
  $('fcDoneBtn').onclick = () => closeOverlay('flashcardOverlay');
  if (pct >= 80) fireConfetti();
}

// === COURSE MODULE (38 Chapters + Search + Completion + Interactive Exercises) ===
let courseState = { view: 'list', level: 'all', currentChapter: 0 };

function openCourse() {
  openOverlay('courseOverlay', 'course');
  courseRenderList();
}
function courseFilterLevel(lvl) {
  stopAudio();
  courseState.level = lvl;
  document.querySelectorAll('.course-level-pill').forEach(p => {
    p.classList.toggle('active', p.dataset.level === lvl);
  });
  courseRenderList();
}
function courseRenderList() {
  stopAudio();
  courseState.view = 'list';
  $('courseHeaderTitle').textContent = 'French Course (A0 to A2)';
  const q = normText($('courseSearchInput') ? $('courseSearchInput').value.trim() : '');
  const completed = Array.isArray(progress.completedChapters) ? progress.completedChapters : [];
  const filtered = COURSE_CHAPTERS.filter(ch => {
    if (courseState.level !== 'all' && ch.level !== courseState.level) return false;
    if (q && !normText(ch.title).includes(q) && !normText(ch.description || '').includes(q)) return false;
    return true;
  });
  const body = $('courseBody');
  body.innerHTML = '';
  const listDiv = document.createElement('div');
  listDiv.className = 'course-chapter-list';
  filtered.forEach(ch => {
    const realIdx = COURSE_CHAPTERS.indexOf(ch);
    const done = completed.includes(ch.id);
    const item = document.createElement('div');
    item.className = 'course-chapter-item' + (done ? ' completed' : '');
    item.onclick = () => courseShowChapter(realIdx);
    const num = document.createElement('div');
    num.className = 'course-chapter-num';
    num.innerHTML = done ? UI_ICONS.check : String(ch.id);
    const info = document.createElement('div');
    info.className = 'course-chapter-info';
    const title = document.createElement('div');
    title.className = 'course-chapter-title';
    title.textContent = ch.title;
    info.appendChild(title);
    if (ch.description) {
      const desc = document.createElement('div');
      desc.className = 'course-chapter-desc';
      desc.textContent = ch.description;
      info.appendChild(desc);
    }
    const badge = document.createElement('span');
    badge.className = `course-level-badge cl-${ch.level.toLowerCase()}`;
    badge.textContent = ch.level;
    item.appendChild(num);
    item.appendChild(info);
    item.appendChild(badge);
    listDiv.appendChild(item);
  });
  if (!filtered.length) {
    listDiv.innerHTML = '<p style="color:var(--color-vapor-3);padding:28px">No chapters match your search.</p>';
  }
  body.appendChild(listDiv);
}
function courseShowChapter(idx) {
  stopAudio();
  courseState.view = 'lesson';
  courseState.currentChapter = idx;
  const ch = COURSE_CHAPTERS[idx];
  if (!ch) return;
  $('courseHeaderTitle').textContent = `Ch ${ch.id}: ${ch.title}`;
  const body = $('courseBody');
  body.innerHTML = '';

  const headerDiv = document.createElement('div');
  headerDiv.className = 'course-lesson-header';
  const backBtn = document.createElement('button');
  backBtn.type = 'button';
  backBtn.className = 'course-back-btn';
  backBtn.innerHTML = UI_ICONS.chevronLeft;
  backBtn.setAttribute('aria-label', 'Back to chapters');
  backBtn.onclick = courseRenderList;
  const titleDiv = document.createElement('div');
  titleDiv.className = 'course-lesson-title';
  titleDiv.textContent = ch.title;
  const badge = document.createElement('span');
  badge.className = `course-level-badge cl-${ch.level.toLowerCase()}`;
  badge.textContent = ch.level;
  headerDiv.appendChild(backBtn);
  headerDiv.appendChild(titleDiv);
  headerDiv.appendChild(badge);

  const contentDiv = document.createElement('div');
  contentDiv.className = 'course-lesson-content';
  ch.sections.forEach(s => {
    if (s.html) {
      const wrapper = document.createElement('div');
      wrapper.innerHTML = s.html;
      contentDiv.appendChild(wrapper);
    }
  });

  // Mark chapter complete button
  const doneList = Array.isArray(progress.completedChapters) ? progress.completedChapters : (progress.completedChapters = []);
  const isDone = doneList.includes(ch.id);
  const completeWrap = document.createElement('div');
  completeWrap.style.cssText = 'max-width:74ch;margin:0 auto 24px;padding:0 20px;display:flex;justify-content:flex-end';
  const markBtn = document.createElement('button');
  markBtn.type = 'button';
  markBtn.className = isDone ? 'btn btn-outline' : 'btn btn-success';
  markBtn.textContent = isDone ? 'Chapter Completed' : 'Mark Complete (+25 XP)';
  markBtn.onclick = () => {
    if (!doneList.includes(ch.id)) {
      doneList.push(ch.id);
      saveProgress();
      addXP(GAMIFICATION.XP_PER_LESSON);
      markBtn.className = 'btn btn-outline';
      markBtn.textContent = 'Chapter Completed';
      showToast(`Chapter ${ch.id} completed!`);
    }
  };
  completeWrap.appendChild(markBtn);

  // Interactive Chapter Practice from recovered course-exercises.json
  const exSet = COURSE_EXERCISES.get(ch.id) || [];
  let exBox = null;
  if (exSet.length) {
    exBox = document.createElement('section');
    exBox.className = 'course-exercises-box';
    const exH = document.createElement('div');
    exH.className = 'dash-section-title';
    exH.textContent = `Interactive Practice (${exSet.length})`;
    exBox.appendChild(exH);
    exSet.slice(0, 6).forEach((ex, i) => {
      const row = document.createElement('div');
      row.className = 'course-ex-item';
      const qP = document.createElement('p');
      qP.style.cssText = 'font-weight:600;color:var(--color-vapor);margin-bottom:8px;font-size:14.5px';
      qP.textContent = `${i + 1}. ${ex.question}`;
      row.appendChild(qP);
      const fb = document.createElement('div');
      fb.style.cssText = 'font-size:13px;margin-top:6px;min-height:18px';
      if (ex.type === 'mc' && Array.isArray(ex.options)) {
        const opts = document.createElement('div');
        opts.style.cssText = 'display:grid;gap:6px';
        ex.options.forEach((opt, oi) => {
          const ob = document.createElement('button');
          ob.type = 'button';
          ob.className = 'mc-option';
          ob.style.minHeight = '42px';
          ob.textContent = opt;
          ob.onclick = () => {
            opts.querySelectorAll('button').forEach(b => b.disabled = true);
            const ok = oi === ex.answer;
            ob.classList.add(ok ? 'correct' : 'wrong');
            if (!ok && opts.children[ex.answer]) opts.children[ex.answer].classList.add('correct');
            fb.style.color = ok ? 'var(--color-ok)' : 'var(--color-danger)';
            fb.textContent = ok ? 'Correct!' : `Answer: ${ex.options[ex.answer]}`;
            if (ok) { playCorrectSound(); addXP(5); } else playWrongSound();
          };
          opts.appendChild(ob);
        });
        row.appendChild(opts);
      } else {
        const wrap = document.createElement('div');
        wrap.className = 'quiz-input-wrap';
        const inp = document.createElement('input');
        inp.type = 'text';
        inp.className = 'quiz-input';
        inp.style.height = '40px';
        inp.placeholder = 'Type answer...';
        const checkBtn = document.createElement('button');
        checkBtn.type = 'button';
        checkBtn.className = 'quiz-submit';
        checkBtn.style.height = '40px';
        checkBtn.textContent = 'Check';
        const verify = () => {
          if (!inp.value.trim()) {
            inp.focus();
            fb.style.color = 'var(--color-vapor-2)';
            fb.textContent = 'Type an answer first.';
            return;
          }
          const ok = verifyCourseFill(inp.value, ex.answer);
          inp.disabled = true;
          checkBtn.disabled = true;
          inp.classList.add(ok ? 'correct' : 'wrong');
          fb.style.color = ok ? 'var(--color-ok)' : 'var(--color-danger)';
          fb.textContent = ok ? 'Correct!' : `Answer: ${ex.answer}`;
          if (ok) { playCorrectSound(); addXP(5); } else playWrongSound();
        };
        checkBtn.onclick = verify;
        inp.onkeydown = e => { if (e.key === 'Enter' && !inp.disabled) verify(); };
        wrap.appendChild(inp);
        wrap.appendChild(checkBtn);
        row.appendChild(wrap);
      }
      row.appendChild(fb);
      exBox.appendChild(row);
    });
  }

  const navDiv = document.createElement('div');
  navDiv.className = 'course-lesson-nav';
  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.className = 'course-nav-btn';
  prevBtn.textContent = 'Previous';
  prevBtn.disabled = idx === 0;
  prevBtn.onclick = () => courseShowChapter(Math.max(0, idx - 1));
  const progressText = document.createElement('span');
  progressText.className = 'course-progress-text';
  progressText.textContent = `${idx + 1} / ${COURSE_CHAPTERS.length}`;
  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'course-nav-btn';
  nextBtn.textContent = 'Next';
  nextBtn.disabled = idx === COURSE_CHAPTERS.length - 1;
  nextBtn.onclick = () => courseShowChapter(Math.min(COURSE_CHAPTERS.length - 1, idx + 1));
  navDiv.appendChild(prevBtn);
  navDiv.appendChild(progressText);
  navDiv.appendChild(nextBtn);

  body.appendChild(headerDiv);
  body.appendChild(contentDiv);
  body.appendChild(completeWrap);
  if (exBox) body.appendChild(exBox);
  body.appendChild(navDiv);
  body.scrollTop = 0;
  courseAddAudio();
}

function courseAddAudio() {
  const body = $('courseBody');
  if (!body) return;
  body.querySelectorAll('.course-lesson-content em, .course-lesson-content strong').forEach(el => {
    const text = el.textContent.trim();
    if (!text || text.length < 2 || /^[()\d\s.,:;!?-]+$/.test(text) || el.querySelector('.course-audio-btn')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'course-audio-btn';
    btn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>`;
    btn.title = 'Listen: ' + text;
    btn.onclick = e => {
      e.stopPropagation();
      speak(text, { btn });
    };
    el.appendChild(btn);
  });
  body.querySelectorAll('.course-lesson-content tr').forEach(row => {
    if (row.querySelector('th') || row.dataset.audioBound) return;
    const cells = row.querySelectorAll('td');
    let bestText = '';
    cells.forEach(c => {
      const t = c.textContent.trim();
      if (t.length > bestText.length && !/^[\d\s.,:;!?()\-]+$/.test(t)) bestText = t;
    });
    if (bestText.length >= 2) {
      row.dataset.audioBound = '1';
      row.classList.add('course-sentence-row');
      row.onclick = e => {
        if (e.target.closest('.course-audio-btn')) return;
        speak(bestText, { btn: row });
      };
    }
  });
}

// === PROGRESS & GAMIFICATION (Preserves exact localStorage keys) ===
let progress = {
  quizScores: [],
  streak: 0,
  longestStreak: 0,
  lastStudyDate: null,
  wordsStudied: {},
  totalStudyDays: 0,
  completedChapters: [],
};
function saveProgress() { safeSetLocalStorage('frenchProgress', JSON.stringify(progress)); }
function loadProgress() {
  const d = safeGetLocalStorage('frenchProgress');
  if (d) progress = { ...progress, ...safeParseJSON(d, {}) };
  const today = todayStr();
  if (progress.lastStudyDate) {
    const diff = dateDiffDays(today, progress.lastStudyDate);
    if (diff > 1) progress.streak = 0;
    else if (diff === 1) progress.streak = (progress.streak || 0) + 1;
  }
  progress.longestStreak = Math.max(progress.longestStreak || 0, progress.streak || 0);
}
function recordQuizScore(score, total, type) {
  progress.quizScores.push({ score, total, type, date: todayStr(), pct: Math.round((score / total) * 100) });
  if (progress.quizScores.length > 50) progress.quizScores = progress.quizScores.slice(-50);
  progress.lastStudyDate = todayStr();
  progress.longestStreak = Math.max(progress.longestStreak || 0, progress.streak || 0);
  saveProgress();
}
function recordWordStudied(word) {
  if (!progress.wordsStudied[word]) progress.wordsStudied[word] = { count: 0, lastSeen: null };
  progress.wordsStudied[word].count++;
  progress.wordsStudied[word].lastSeen = todayStr();
  progress.lastStudyDate = todayStr();
  if (Object.keys(progress.wordsStudied).length % 5 === 0) saveProgress();
}
function updateStats() {
  if ($('statStreak')) $('statStreak').textContent = progress.streak || 0;
  if ($('statWords')) $('statWords').textContent = Object.keys(progress.wordsStudied || {}).length;
  if ($('statQuizzes')) $('statQuizzes').textContent = progress.quizScores.length;
  if ($('statMastered')) $('statMastered').textContent = getMasteredCount();
  updateHeaderBadges();
  const dueBadge = $('dockDueBadge');
  if (dueBadge) {
    const due = getDueCount();
    dueBadge.textContent = due > 99 ? '99+' : String(due);
    dueBadge.hidden = due === 0;
  }
}

const GAMIFICATION = {
  XP_PER_CORRECT: 10,
  XP_PER_FLASHCARD: 5,
  XP_PER_LESSON: 25,
  XP_PER_QUIZ_PERFECT: 50,
  LEVEL_XP: [0, 50, 150, 300, 500, 800, 1200, 1800, 2500, 3500, 5000, 7000, 10000, 14000, 20000],
};
let gamState = {
  xp: 0, level: 1, gems: 0, dailyXP: 0, dailyGoal: 20,
  dailyQuestsDone: [false, false, false], wordsStudiedToday: 0, questsCompleted: 0, achievements: [],
};
function loadGamState() {
  const d = safeGetLocalStorage('gamState');
  if (d) {
    const parsed = safeParseJSON(d, null);
    if (parsed) {
      Object.assign(gamState, parsed);
      if (gamState._lastDay !== todayStr()) {
        gamState.dailyXP = 0;
        gamState.wordsStudiedToday = 0;
        gamState.dailyQuestsDone = [false, false, false];
        gamState._lastDay = todayStr();
      }
    }
  }
  gamState.dailyGoal = getSettings().dailyGoal || 20;
}
function saveGamState() {
  gamState._lastDay = todayStr();
  safeSetLocalStorage('gamState', JSON.stringify(gamState));
}
function getLevelForXP(xp) {
  for (let i = GAMIFICATION.LEVEL_XP.length - 1; i >= 0; i--) {
    if (xp >= GAMIFICATION.LEVEL_XP[i]) return i + 1;
  }
  return 1;
}
function addXP(amount) {
  gamState.xp += amount;
  gamState.dailyXP += amount;
  const oldLvl = gamState.level;
  gamState.level = getLevelForXP(gamState.xp);
  if (gamState.level > oldLvl) showToast(`Level up! You reached Lv ${gamState.level}`);
  saveGamState();
  updateHeaderBadges();
  const el = document.createElement('div');
  el.className = 'xp-float';
  el.textContent = `+${amount} XP`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1300);
}
function updateHeaderBadges() {
  if ($('hdrLevel')) $('hdrLevel').textContent = `Lv ${gamState.level}`;
  if ($('hdrStreakN')) $('hdrStreakN').textContent = String(progress.streak || 0);
  if ($('hdrStreak')) $('hdrStreak').classList.toggle('zero', !(progress.streak > 0));
}

// === DASHBOARD & 7-DAY STREAK CALENDAR ===
function getWordOfTheDay() {
  const day = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 86400000);
  return VOCABULARY[day % VOCABULARY.length] || VOCABULARY[0];
}
function getTodayNewWords() {
  const today = todayStr();
  return Object.keys(progress.wordsStudied || {}).filter(k => {
    const w = progress.wordsStudied[k];
    return w && w.lastSeen === today && (!srsData[k] || srsData[k].reviewCount <= 1);
  }).length;
}
function openDashboard() {
  loadGamState();
  openOverlay('dashOverlay', 'dashboard');
  renderDashboard();
}
function renderDashboard() {
  const h = new Date().getHours();
  $('dashGreeting').textContent = h < 12 ? 'Bonjour!' : h < 18 ? 'Bon après-midi!' : 'Bonsoir!';
  $('dashName').textContent = getSettings().name || 'French Learner';
  const mastered = getMasteredCount();
  const due = getDueCount();
  $('dashXP').textContent = String(gamState.xp);
  $('dashWords').textContent = String(Object.keys(progress.wordsStudied || {}).length);
  $('dashMastered').textContent = String(mastered);
  $('dashDue').textContent = String(due);
  $('dashLevel').textContent = `Lv ${gamState.level}`;
  $('dashStreakNum').textContent = String(progress.streak || 0);
  $('dashStreakBadge').className = 'streak-badge' + (progress.streak ? '' : ' zero');

  const pct = Math.min(gamState.dailyXP / Math.max(1, gamState.dailyGoal), 1);
  const circ = 2 * Math.PI * 52;
  $('dashGoalRing').style.strokeDashoffset = String(circ * (1 - pct));
  $('dashGoalRing').style.stroke = pct >= 1 ? 'var(--color-ok)' : 'var(--color-flame)';
  $('dashGoalText').textContent = `${gamState.dailyXP} / ${gamState.dailyGoal} XP today`;

  // Populate 7-day Streak Calendar
  const cal = $('streakCalendar');
  if (cal) {
    cal.innerHTML = '';
    const today = new Date();
    const dayLetters = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const ds = d.toISOString().slice(0, 10);
      const studiedCount = Object.values(progress.wordsStudied || {}).filter(w => w && w.lastSeen === ds).length;
      const cell = document.createElement('div');
      cell.className = 'streak-day' + (studiedCount > 0 ? ' active' : '') + (i === 0 ? ' today' : '');
      cell.title = `${ds}: ${studiedCount} words`;
      cell.innerHTML = `<span>${dayLetters[d.getDay()]}</span><span class="streak-day-dot">${studiedCount > 0 ? UI_ICONS.check : ''}</span>`;
      cal.appendChild(cell);
    }
  }

  const wotd = getWordOfTheDay();
  if (wotd) {
    $('dashWodFr').textContent = wotd.word;
    $('dashWodIpa').textContent = wotd.ipa || '';
    $('dashWodEn').textContent = wotd.meaning;
    const ex = wotd.examples && wotd.examples[0] ? wotd.examples[0] : '';
    $('dashWodEx').textContent = ex ? `"${ex}"` : '';
  }

  const quests = [
    { title: 'Review 10 flashcards', icon: UI_ICONS.flashcards, target: 10, current: Math.min(gamState.wordsStudiedToday, 10) },
    { title: 'Complete 1 quiz', icon: UI_ICONS.quiz, target: 1, current: gamState.dailyQuestsDone[1] ? 1 : 0 },
    { title: 'Explore 5 words today', icon: UI_ICONS.sparkles, target: 5, current: Math.min(getTodayNewWords(), 5) },
  ];
  $('dashQuests').innerHTML = quests.map(q => {
    const done = q.current >= q.target;
    const pctq = Math.min(q.current / q.target, 1) * 100;
    return `<div class="dash-quest"><div class="dash-quest-icon ${done ? 'done' : ''}">${done ? UI_ICONS.check : q.icon}</div><div class="dash-quest-text"><div class="dash-quest-title">${sanitizeHTML(q.title)}</div><div class="dash-quest-bar"><div class="dash-quest-fill" style="width:${pctq}%"></div></div></div><span class="tabular" style="font-family:var(--font-mono);font-size:11px;color:var(--color-vapor-3)">${q.current}/${q.target}</span></div>`;
  }).join('');

  $('dashStartBtn').textContent = due > 0 ? `Start Review (${due} due)` : 'Continue Learning';
}

// === ANALYTICS ===
function openAnalytics() {
  openOverlay('analyticsOverlay', 'analytics');
  renderAnalytics();
}
function renderAnalytics() {
  const grid = $('heatmapGrid');
  grid.innerHTML = '';
  const today = new Date();
  for (let i = 89; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const ds = d.toISOString().slice(0, 10);
    const studied = Object.values(progress.wordsStudied || {}).filter(w => w && w.lastSeen === ds).length;
    let level = '';
    if (studied >= 20) level = 'l4';
    else if (studied >= 10) level = 'l3';
    else if (studied >= 5) level = 'l2';
    else if (studied >= 1) level = 'l1';
    const cell = document.createElement('div');
    cell.className = 'heatmap-cell' + (level ? ' ' + level : '');
    cell.title = `${ds}: ${studied} words`;
    grid.appendChild(cell);
  }
  const studied = Object.keys(progress.wordsStudied || {}).length;
  const totalReviews = Object.values(srsData).reduce((s, v) => s + (v.reviewCount || 0), 0);
  $('anTotalStudied').textContent = String(studied);
  $('anMastered').textContent = String(getMasteredCount());
  $('anAvgAccuracy').textContent = progress.quizScores.length > 0
    ? Math.round(progress.quizScores.reduce((s, q) => s + q.pct, 0) / progress.quizScores.length) + '%'
    : '0%';
  $('anLongestStreak').textContent = String(Math.max(progress.longestStreak || 0, progress.streak || 0));
  $('anTotalXP').textContent = String(gamState.xp);
  $('anTotalReviews').textContent = String(totalReviews);

  const levels = ['A0', 'A1', 'A2', 'B1', 'B2'];
  $('anCEFR').innerHTML = levels.map(l => {
    const total = VOCABULARY.filter(w => w.cefr === l).length;
    const learned = VOCABULARY.filter(w => w.cefr === l && progress.wordsStudied[w.word]).length;
    const pct = total > 0 ? Math.round((learned / total) * 100) : 0;
    return `<div style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;font-size:13px;font-family:var(--font-mono)"><span>${l}</span><span style="color:var(--color-vapor-3)">${learned} / ${total} (${pct}%)</span></div><div class="cefr-bar"><div class="cefr-fill" style="width:${pct}%"></div></div></div>`;
  }).join('');
}

// === ADD WORD ===
let _addTranslateDebounce = null;
let _addCloseToken = 0;
function loadCustomWords() {
  const saved = safeParseJSON(safeGetLocalStorage('customFrenchWords') || '[]', []);
  saved.forEach(w => VOCABULARY.push(w));
}
function saveCustomWord(wordObj) {
  const saved = safeParseJSON(safeGetLocalStorage('customFrenchWords') || '[]', []);
  saved.push(wordObj);
  safeSetLocalStorage('customFrenchWords', JSON.stringify(saved));
}
function isDuplicateWord(word) {
  const lower = word.trim().toLowerCase();
  return VOCABULARY.some(v => v.word.trim().toLowerCase() === lower);
}
function translateFRtoEN(text) {
  return fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=fr&tl=en&dt=t&q=' + encodeURIComponent(text))
    .then(r => r.json())
    .then(data => (data && data[0] && data[0][0] && data[0][0][0]) ? data[0][0][0] : '')
    .catch(() => '');
}
function buildAddOverlay() {
  const container = $('addCategoryOptions');
  container.innerHTML = '';
  const cats = [...new Set(VOCABULARY.map(v => v.category))];
  const allCats = cats.includes('My Words') ? cats : ['My Words', ...cats];
  allCats.forEach((c, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cat-opt' + (c === 'My Words' || i === 0 ? ' selected' : '');
    btn.dataset.cat = c;
    btn.innerHTML = `${getCategorySVG(c)}<span>${sanitizeHTML(c)}</span>`;
    btn.onclick = () => {
      container.querySelectorAll('.cat-opt').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
    };
    container.appendChild(btn);
  });
}
function openAddOverlay() {
  openOverlay('addOverlay', null);
  $('addWordInput').value = '';
  $('addMeaningInput').value = '';
  $('addNoteInput').value = '';
  $('autoMeaningBadge').style.display = 'none';
  $('addExistingHint').style.display = 'none';
  $('addStatus').textContent = '';
  $('addStatus').className = '';
  $('addBtn').disabled = false;
  buildAddOverlay();
  buildAccentBar($('addAccentBar'), $('addWordInput'));
}
function handleAddWordInput() {
  const val = $('addWordInput').value.trim();
  if (!val) {
    $('addMeaningInput').value = '';
    $('autoMeaningBadge').style.display = 'none';
    $('addExistingHint').style.display = 'none';
    return;
  }
  $('addExistingHint').style.display = isDuplicateWord(val) ? 'block' : 'none';
  clearTimeout(_addTranslateDebounce);
  _addTranslateDebounce = setTimeout(() => {
    translateFRtoEN(val).then(meaning => {
      if (meaning && !$('addMeaningInput').value.trim()) {
        $('addMeaningInput').value = meaning;
        $('autoMeaningBadge').style.display = 'inline-flex';
      }
    });
  }, 550);
}
function handleAddWord() {
  const word = $('addWordInput').value.trim();
  const meaning = $('addMeaningInput').value.trim();
  const note = $('addNoteInput').value.trim();
  if (!word) { $('addStatus').textContent = 'Enter a French word first.'; $('addStatus').className = 'error'; return; }
  if (!meaning) { $('addStatus').textContent = 'Enter the English meaning.'; $('addStatus').className = 'error'; return; }
  if (isDuplicateWord(word)) { $('addStatus').textContent = 'This word already exists.'; $('addStatus').className = 'error'; return; }
  const selBtn = $('addCategoryOptions').querySelector('.cat-opt.selected');
  const selectedCat = selBtn ? selBtn.dataset.cat : 'My Words';
  const newWord = {
    word,
    ipa: '',
    category: selectedCat,
    cefr: 'A1',
    meaning,
    examples: [`C'est ${word}.`, `J'utilise ${word} tous les jours.`],
    examples_en: ['', ''],
    note: note || 'User-added word',
  };
  VOCABULARY.push(newWord);
  saveCustomWord(newWord);
  renderCategories();
  selectCategory('All');
  currentIdx = Math.max(0, filteredVocab.indexOf(newWord));
  renderWord(0.8);
  $('addStatus').textContent = 'Added to vocabulary!';
  $('addStatus').className = 'success';
  $('addBtn').disabled = true;
  showToast(`Added "${word}"`);
  const closeToken = ++_addCloseToken;
  setTimeout(() => {
    if (closeToken === _addCloseToken && $('addOverlay') && $('addOverlay').classList.contains('active')) {
      closeOverlay('addOverlay');
    }
  }, 900);
}

// === SETTINGS, LOOK SWATCHES & BACKUP ===
function getSettings() {
  const d = safeGetLocalStorage('appSettings');
  if (d) {
    const parsed = safeParseJSON(d, null);
    if (parsed) return { darkMode: true, soundFx: true, dailyGoal: 20, newCardsPerDay: 20, ttsRate: 1.0, name: 'French Learner', ...parsed };
  }
  return { darkMode: true, soundFx: true, dailyGoal: 20, newCardsPerDay: 20, ttsRate: 1.0, name: 'French Learner' };
}
function saveSettings(s) { safeSetLocalStorage('appSettings', JSON.stringify(s)); }

function syncLookMotionUI() {
  const { look, motion } = getSceneSettings();
  document.querySelectorAll('[data-look]').forEach(el => {
    if (el.tagName === 'BUTTON') el.classList.toggle('active', el.dataset.look === look);
  });
  document.querySelectorAll('[data-motion]').forEach(el => {
    if (el.tagName === 'BUTTON') el.classList.toggle('active', el.dataset.motion === motion);
  });
  const isDark = getSettings().darkMode !== false;
  const dmBtn = $('settingDarkMode');
  if (dmBtn) dmBtn.classList.toggle('on', isDark);
  const sw = $('dockThemeSwitch');
  if (sw) sw.setAttribute('aria-checked', String(isDark));
}

function openSettings() {
  openOverlay('settingsOverlay', null);
  const s = getSettings();
  $('settingDailyGoal').value = s.dailyGoal || 20;
  $('settingNewCards').value = s.newCardsPerDay || 20;
  $('settingName').value = s.name || 'French Learner';
  $('settingSoundFx').classList.toggle('on', s.soundFx !== false);
  syncPlaybackRateUI(s.ttsRate || 1.0);
  syncLookMotionUI();
}

function exportBackup() {
  const payload = {
    version: 2,
    exportedAt: new Date().toISOString(),
    srsData: safeParseJSON(safeGetLocalStorage('srsData') || '{}', {}),
    frenchProgress: safeParseJSON(safeGetLocalStorage('frenchProgress') || '{}', {}),
    gamState: safeParseJSON(safeGetLocalStorage('gamState') || '{}', {}),
    appSettings: getSettings(),
    customFrenchWords: safeParseJSON(safeGetLocalStorage('customFrenchWords') || '[]', []),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `french-mastery-backup-${todayStr()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  showToast('Backup exported');
}

function importBackup(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(String(reader.result));
      if (data.srsData) safeSetLocalStorage('srsData', JSON.stringify(data.srsData));
      if (data.frenchProgress) safeSetLocalStorage('frenchProgress', JSON.stringify(data.frenchProgress));
      if (data.gamState) safeSetLocalStorage('gamState', JSON.stringify(data.gamState));
      if (data.appSettings) safeSetLocalStorage('appSettings', JSON.stringify(data.appSettings));
      if (data.customFrenchWords) safeSetLocalStorage('customFrenchWords', JSON.stringify(data.customFrenchWords));
      showToast('Backup restored — reloading...');
      setTimeout(() => location.reload(), 650);
    } catch (e) {
      showToast('Invalid backup JSON file', 'error');
    }
  };
  reader.readAsText(file);
}

// === SWIPE GESTURE ON MAIN WORD CARD ===
function initCardSwipe() {
  const card = $('wordCard');
  if (!card) return;
  let sx = 0, sy = 0;
  card.addEventListener('touchstart', e => {
    sx = e.touches[0].clientX;
    sy = e.touches[0].clientY;
  }, { passive: true });
  card.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - sx;
    const dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0) goNextWord();
      else goPrevWord();
    }
  }, { passive: true });
}

// === EVENT WIRING ===
function bindUI() {
  if ($('brandHomeBtn')) $('brandHomeBtn').onclick = () => { closeAllOverlays(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  if ($('btnAtelier')) $('btnAtelier').onclick = () => { closeAllOverlays(); };
  if ($('btnDash')) $('btnDash').onclick = openDashboard;
  if ($('btnCourse')) $('btnCourse').onclick = openCourse;
  if ($('btnFlashcards')) $('btnFlashcards').onclick = openFlashcards;
  if ($('btnWordBoard')) $('btnWordBoard').onclick = openWordBoard;
  if ($('btnQuiz')) $('btnQuiz').onclick = openQuiz;
  if ($('btnAddWord')) $('btnAddWord').onclick = openAddOverlay;
  if ($('btnTopics')) $('btnTopics').onclick = () => { renderTopicsGrid(); openOverlay('topicsOverlay', null); };
  if ($('topicsClose')) $('topicsClose').onclick = () => closeOverlay('topicsOverlay');

  if ($('btnPrev')) $('btnPrev').onclick = goPrevWord;
  if ($('btnNext')) $('btnNext').onclick = goNextWord;
  if ($('audioBtn')) $('audioBtn').onclick = () => speakWord();
  if ($('audioSlowBtn')) $('audioSlowBtn').onclick = () => {
    setPlaybackRate(nextPresetRate(_ttsRate()), { preview: true });
  };
  if ($('catScrollLeft')) $('catScrollLeft').onclick = () => scrollCategories(-1);
  if ($('catScrollRight')) $('catScrollRight').onclick = () => scrollCategories(1);
  if ($('categoriesBar')) $('categoriesBar').addEventListener('scroll', updateCatArrows, { passive: true });
  window.addEventListener('resize', updateCatArrows, { passive: true });

  if ($('voiceToggle')) {
    $('voiceToggle').onclick = () => {
      const panel = $('voicePanel');
      const open = panel.classList.toggle('open');
      $('voiceToggle').setAttribute('aria-expanded', String(open));
      if (open) setTimeout(() => panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60);
    };
  }
  if ($('voiceRate')) {
    $('voiceRate').oninput = () => {
      setPlaybackRate(parseFloat($('voiceRate').value) || 1.0, { preview: false });
    };
  }

  // Mobile nav
  if ($('hamburgerBtn')) $('hamburgerBtn').onclick = toggleHamburger;
  if ($('navSheetBackdrop')) $('navSheetBackdrop').onclick = closeMobileNav;

  // Dock buttons & studio popover
  if ($('dockStudioBtn')) $('dockStudioBtn').onclick = () => toggleDockPopover();
  if ($('dockPopClose')) $('dockPopClose').onclick = () => toggleDockPopover(false);
  if ($('dockOpenSettings')) $('dockOpenSettings').onclick = () => { toggleDockPopover(false); openSettings(); };
  document.querySelectorAll('[data-dock-action]').forEach(btn => {
    btn.onclick = () => {
      const act = btn.dataset.dockAction;
      if (act === 'dashboard') openDashboard();
      else if (act === 'course') openCourse();
      else if (act === 'flashcards') openFlashcards();
      else if (act === 'board') openWordBoard();
      else if (act === 'quiz') openQuiz();
    };
  });

  // Look swatches & motion selectors (both Dock & Settings)
  document.querySelectorAll('button[data-look]').forEach(btn => {
    btn.onclick = () => { applySceneSettings({ look: btn.dataset.look }); syncLookMotionUI(); };
  });
  document.querySelectorAll('button[data-motion]').forEach(btn => {
    btn.onclick = () => { applySceneSettings({ motion: btn.dataset.motion }); syncLookMotionUI(); };
  });
  const toggleDark = () => {
    const s = getSettings();
    s.darkMode = !(s.darkMode !== false);
    saveSettings(s);
    applyThemeMode(s.darkMode);
    syncLookMotionUI();
  };
  if ($('dockThemeSwitch')) $('dockThemeSwitch').onclick = toggleDark;
  if ($('settingDarkMode')) $('settingDarkMode').onclick = toggleDark;

  // Overlay close buttons & backdrop clicks
  if ($('addOverlayClose')) $('addOverlayClose').onclick = () => closeOverlay('addOverlay');
  if ($('quizClose')) $('quizClose').onclick = () => closeOverlay('quizOverlay');
  if ($('wbClose')) $('wbClose').onclick = () => closeOverlay('wbOverlay');
  if ($('fcClose')) $('fcClose').onclick = () => closeOverlay('flashcardOverlay');
  if ($('analyticsClose')) $('analyticsClose').onclick = () => closeOverlay('analyticsOverlay');
  if ($('settingsClose')) $('settingsClose').onclick = () => closeOverlay('settingsOverlay');

  OVERLAY_IDS.forEach(oid => {
    const el = $(oid);
    if (!el) return;
    el.addEventListener('click', e => {
      if (e.target === el) closeOverlay(oid);
    });
  });

  // Add Word
  if ($('addWordInput')) {
    $('addWordInput').oninput = handleAddWordInput;
    $('addWordInput').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); handleAddWord(); } };
  }
  if ($('addMeaningInput')) {
    $('addMeaningInput').oninput = () => { if ($('autoMeaningBadge')) $('autoMeaningBadge').style.display = 'none'; };
    $('addMeaningInput').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); handleAddWord(); } };
  }
  if ($('addNoteInput')) {
    $('addNoteInput').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); handleAddWord(); } };
  }
  if ($('addBtn')) $('addBtn').onclick = handleAddWord;

  // Quiz modes
  document.querySelectorAll('.quiz-type-card').forEach(card => {
    card.onclick = () => startQuiz(card.dataset.type);
  });

  // Word board search & CEFR filter
  if ($('wbSearch')) $('wbSearch').oninput = renderWordBoard;
  document.querySelectorAll('#wbCefrFilters .wb-filter-pill').forEach(pill => {
    pill.onclick = () => {
      wbCefrFilter = pill.dataset.cefr;
      document.querySelectorAll('#wbCefrFilters .wb-filter-pill').forEach(p => p.classList.toggle('active', p === pill));
      renderWordBoard();
    };
  });

  // Flashcards
  if ($('btnStartReview')) $('btnStartReview').onclick = startFCReview;
  if ($('fcRatingBar')) {
    $('fcRatingBar').addEventListener('click', e => {
      const btn = e.target.closest('button[data-q]');
      if (btn) rateFCCard(parseInt(btn.dataset.q, 10));
    });
  }
  document.addEventListener('click', e => {
    const fcBtn = e.target.closest('#fcSpeakBtn');
    if (fcBtn) {
      if (fcSession.queue[fcSession.idx]) speakWord(fcSession.queue[fcSession.idx].word, null, fcBtn);
    }
  });

  // Course
  if ($('courseSearchInput')) $('courseSearchInput').oninput = () => {
    courseRenderList();
  };

  // Dashboard CTAs
  if ($('dashStartBtn')) $('dashStartBtn').onclick = () => {
    const due = getDueCount();
    closeOverlay('dashOverlay');
    if (due > 0) openFlashcards();
  };
  if ($('dashReviewBtn')) $('dashReviewBtn').onclick = () => {
    closeOverlay('dashOverlay');
    openFlashcards();
    if ($('btnStartReview') && !$('btnStartReview').disabled) startFCReview();
  };
  if ($('dashQuizBtn')) $('dashQuizBtn').onclick = () => { closeOverlay('dashOverlay'); openQuiz(); };
  if ($('dashWodSpeak')) $('dashWodSpeak').onclick = () => { const w = getWordOfTheDay(); if (w) speakWord(w.word, null, $('dashWodSpeak')); };

  // Settings controls
  if ($('settingSoundFx')) {
    $('settingSoundFx').onclick = function () {
      const s = getSettings();
      s.soundFx = !(s.soundFx !== false);
      saveSettings(s);
      this.classList.toggle('on', s.soundFx);
      if (s.soundFx) playCorrectSound();
    };
  }
  if ($('settingDailyGoal')) $('settingDailyGoal').onchange = function () {
    const clamped = Math.max(5, Math.min(200, parseInt(this.value, 10) || 20));
    this.value = String(clamped);
    const s = getSettings(); s.dailyGoal = clamped; saveSettings(s);
    gamState.dailyGoal = clamped; saveGamState();
    updateStats();
  };
  if ($('settingNewCards')) $('settingNewCards').onchange = function () {
    const clamped = Math.max(5, Math.min(50, parseInt(this.value, 10) || 20));
    this.value = String(clamped);
    const s = getSettings(); s.newCardsPerDay = clamped; saveSettings(s);
    updateStats();
  };
  if ($('settingTTSRate')) $('settingTTSRate').onchange = function () {
    setPlaybackRate(parseFloat(this.value) || 1.0, { preview: false });
  };
  if ($('settingName')) {
    $('settingName').oninput = function () {
      const s = getSettings(); s.name = this.value.trim() || 'French Learner'; saveSettings(s);
    };
    $('settingName').onchange = function () {
      const clean = this.value.trim() || 'French Learner';
      this.value = clean;
      const s = getSettings(); s.name = clean; saveSettings(s);
    };
  }
  if ($('settingExport')) $('settingExport').onclick = exportBackup;
  if ($('settingImport')) $('settingImport').onclick = () => $('settingImportFile').click();
  if ($('settingImportFile')) $('settingImportFile').onchange = function () {
    if (this.files && this.files[0]) importBackup(this.files[0]);
    this.value = '';
  };
  if ($('settingReset')) $('settingReset').onclick = () => {
    if (confirm('Reset ALL progress? This cannot be undone.')) {
      ['srsData', 'frenchProgress', 'gamState', 'appSettings', 'customFrenchWords', 'errorLog', 'coroq:scene-settings'].forEach(k => localStorage.removeItem(k));
      location.reload();
    }
  };

  // Delegated data-action clicks
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-action]');
    if (el) {
      const action = el.dataset.action;
      if (action === 'open-dashboard') openDashboard();
      else if (action === 'open-course') openCourse();
      else if (action === 'open-flashcards') openFlashcards();
      else if (action === 'open-word-board') openWordBoard();
      else if (action === 'open-quiz') openQuiz();
      else if (action === 'open-analytics') openAnalytics();
      else if (action === 'open-add-word') openAddOverlay();
      else if (action === 'open-settings') openSettings();
      else if (action === 'close-course') closeOverlay('courseOverlay');
      else if (action === 'close-dashboard') closeOverlay('dashOverlay');
      else if (action === 'close-analytics' && e.target === el) closeOverlay('analyticsOverlay');
      else if (action === 'close-settings' && e.target === el) closeOverlay('settingsOverlay');
      return;
    }
    const levelPill = e.target.closest('.course-level-pill');
    if (levelPill) courseFilterLevel(levelPill.dataset.level);

    // Close dock popover when clicking outside
    const pop = $('dockPopover');
    const studioBtn = $('dockStudioBtn');
    if (pop && pop.classList.contains('open') && !pop.contains(e.target) && (!studioBtn || !studioBtn.contains(e.target))) {
      toggleDockPopover(false);
    }
  });

  // Unified Keyboard Shortcuts
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (closeTopOverlay()) e.preventDefault();
      return;
    }
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    // Flashcard active shortcuts
    if ($('flashcardOverlay') && $('flashcardOverlay').classList.contains('active') && $('fcActive').style.display !== 'none') {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flipFCCard(); return; }
      const inner = $('fcCardInner');
      if (inner && inner.classList.contains('flipped')) {
        const keyMap = { '1': 0, '2': 2, '3': 3, '4': 4, '5': 5 };
        if (keyMap[e.key] !== undefined) { e.preventDefault(); rateFCCard(keyMap[e.key]); return; }
      }
      return;
    }

    // Quiz active shortcuts
    if ($('quizOverlay') && $('quizOverlay').classList.contains('active') && quizState) {
      if (!quizState.answered && ['1', '2', '3', '4'].includes(e.key)) {
        const opt = document.querySelector(`.mc-option[data-mc-key="${e.key}"]`);
        if (opt && !opt.disabled && !opt.classList.contains('locked')) { e.preventDefault(); opt.click(); return; }
      }
      if (quizState.answered && e.key === 'Enter' && $('quizNextBtn')) {
        e.preventDefault();
        $('quizNextBtn').click();
        return;
      }
      return;
    }

    // Don't hijack navigation when another overlay is open
    if (OVERLAY_IDS.some(oid => $(oid) && $(oid).classList.contains('active'))) return;

    switch (e.key) {
      case 'ArrowLeft': e.preventDefault(); goPrevWord(); break;
      case 'ArrowRight': e.preventDefault(); goNextWord(); break;
      case ' ': e.preventDefault(); speakWord(); break;
      case 'f': case 'F': openFlashcards(); break;
      case 'q': case 'Q': openQuiz(); break;
      case 'a': case 'A': openAddOverlay(); break;
    }
  });
}

// === BOOT ===
let _bootStarted = false;
function _boot() {
  if (_bootStarted) return;
  _bootStarted = true;
  VOCABULARY = Array.isArray(vocabularyData) ? [...vocabularyData] : [];
  COURSE_CHAPTERS = Array.isArray(courseChaptersData) ? courseChaptersData : [];
  COURSE_EXERCISES = new Map();
  if (Array.isArray(courseExercisesData)) {
    courseExercisesData.forEach(item => {
      COURSE_EXERCISES.set(item.chapter, Array.isArray(item.exercises) ? item.exercises : []);
    });
  }

  const s = getSettings();
  applyThemeMode(s.darkMode !== false);
  syncPlaybackRateUI(s.ttsRate || 1.0);

  loadCustomWords();
  loadSRS();
  loadProgress();
  loadGamState();
  bindUI();
  initCardSwipe();
  initCoroqFX();
  syncLookMotionUI();
  filterWords();
  renderCategories();
  renderWord(0);
  updateStats();
}

export function initApp() {
  _boot();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', _boot);
} else {
  _boot();
}
