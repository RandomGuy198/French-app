let ctx = null;

function getCtx() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function playNote(freq, type, duration, startTime) {
  const c = getCtx();
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.3, startTime);
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(startTime);
  osc.stop(startTime + duration);
}

export function playCorrect() {
  const c = getCtx();
  const t = c.currentTime;
  const notes = [523, 659, 784];
  notes.forEach((f, i) => playNote(f, 'sine', 0.1, t + i * 0.1));
}

export function playWrong() {
  const c = getCtx();
  const t = c.currentTime;
  const notes = [311, 233];
  notes.forEach((f, i) => playNote(f, 'sawtooth', 0.15, t + i * 0.15));
}

export function playLevelUp() {
  const c = getCtx();
  const t = c.currentTime;
  const notes = [523, 659, 784, 1047];
  notes.forEach((f, i) => playNote(f, 'sine', 0.12, t + i * 0.12));
}

export function playConfetti() {
  const c = getCtx();
  const t = c.currentTime;
  for (let i = 0; i < 5; i++) {
    const f = 1000 + Math.random() * 2000;
    playNote(f, 'sine', 0.05, t + i * 0.05);
  }
}

export function playClick() {
  playNote(800, 'sine', 0.05, getCtx().currentTime);
}

export function resumeAudio() {
  getCtx();
}
