// === COROQ MICRO-INTERACTION & ATMOSPHERE ENGINE (VANILLA JS) ===
// Ports pointer-tracked .glass specular spotlight, Chromium SVG bezel refraction,
// hover-intent delegation, scroll-condensing Nav + sliding indicator, Dock spirit-level
// slosh physics, and RisingParticles ember canvas (WebGL2 + 2D fallback).

const SETTINGS_KEY = 'coroq:scene-settings';
export const LOOKS = ['copper', 'brass', 'silver', 'verdigris'];
export const MOTIONS = ['full', 'reduced', 'paused'];

const DEFAULTS = { look: 'copper', motion: 'full' };

function readSceneSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULTS };
    const parsed = JSON.parse(raw);
    return {
      look: LOOKS.includes(parsed && parsed.look) ? parsed.look : DEFAULTS.look,
      motion: MOTIONS.includes(parsed && parsed.motion) ? parsed.motion : DEFAULTS.motion,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

let sceneState = readSceneSettings();
let particlesCtrl = null;
const listeners = new Set();

export function getSceneSettings() {
  return { ...sceneState };
}

export function onSceneChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function applySceneSettings(patch) {
  sceneState = { ...sceneState, ...patch };
  if (!LOOKS.includes(sceneState.look)) sceneState.look = 'copper';
  if (!MOTIONS.includes(sceneState.motion)) sceneState.motion = 'full';
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(sceneState));
  } catch {}
  const root = document.documentElement;
  if (sceneState.look === 'copper') delete root.dataset.sceneLook;
  else root.dataset.sceneLook = sceneState.look;
  root.dataset.motion = sceneState.motion;
  if (particlesCtrl) particlesCtrl.sync();
  listeners.forEach(fn => {
    try { fn(getSceneSettings()); } catch {}
  });
}

export function applyThemeMode(darkOn) {
  const root = document.documentElement;
  const isDark = !!darkOn;
  root.dataset.theme = isDark ? 'dark' : 'light';
  root.classList.toggle('dark', isDark);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', isDark ? '#14100d' : '#f3ece2');
  if (particlesCtrl) particlesCtrl.sync();
}

// === 1. HOVER-INTENT DELEGATION (mouse/pen only; avoids sticky touch hovers) ===
function initHoverIntent() {
  const SEL = '[data-hover-intent]';
  const ATTR = 'data-hover';
  let active = [];
  const isFine = e => e.pointerType === 'mouse' || e.pointerType === 'pen';
  const setChain = next => {
    for (const el of active) if (!next.includes(el)) el.removeAttribute(ATTR);
    for (const el of next) if (!active.includes(el)) el.setAttribute(ATTR, '');
    active = next;
  };
  const chainFrom = target => {
    const out = [];
    let el = target instanceof Element ? target.closest(SEL) : null;
    while (el) {
      out.push(el);
      el = el.parentElement ? el.parentElement.closest(SEL) : null;
    }
    return out;
  };
  document.addEventListener('pointerover', e => setChain(isFine(e) ? chainFrom(e.target) : []), { passive: true });
  document.addEventListener('pointerout', e => { if (!e.relatedTarget) setChain([]); }, { passive: true });
  document.addEventListener('pointercancel', () => setChain([]), { passive: true });
  window.addEventListener('blur', () => setChain([]));
}

// === 2. GLASS SPECULAR SPOTLIGHT + CHROMIUM SVG BEZEL REFRACTION ===
const SVG_NS = 'http://www.w3.org/2000/svg';
let defsEl = null;
let filterSeq = 0;
const refractMap = new WeakMap();
const dispCache = new Map();

function buildDisplacementMap(w, h, radius, bezel) {
  const step = w * h > 160000 ? 2 : 1;
  const cw = Math.ceil(w / step);
  const ch = Math.ceil(h / step);
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '';
  const img = ctx.createImageData(cw, ch);
  const hw = w / 2;
  const hh = h / 2;
  const r = Math.min(radius, hw, hh);
  let p = 0;
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++, p += 4) {
      const px = (x + 0.5) * step - hw;
      const py = (y + 0.5) * step - hh;
      const qx = Math.abs(px) - (hw - r);
      const qy = Math.abs(py) - (hh - r);
      let d = 0, nx = 0, ny = 0;
      if (qx > 0 && qy > 0) {
        const len = Math.hypot(qx, qy) || 1;
        d = r - len;
        nx = (qx / len) * Math.sign(px);
        ny = (qy / len) * Math.sign(py);
      } else if (qx > qy) {
        d = r - qx;
        nx = Math.sign(px);
      } else {
        d = r - qy;
        ny = Math.sign(py);
      }
      const g = d < 0 ? 0 : Math.max(0, 1 - d / bezel);
      const g2 = g * g;
      img.data[p] = 128 - 127 * nx * g2;
      img.data[p + 1] = 128 - 127 * ny * g2;
      img.data[p + 2] = 128;
      img.data[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL();
}

function getDefs() {
  if (defsEl) return defsEl;
  const svgEl = document.createElementNS(SVG_NS, 'svg');
  svgEl.setAttribute('width', '0');
  svgEl.setAttribute('height', '0');
  svgEl.setAttribute('aria-hidden', 'true');
  svgEl.style.position = 'absolute';
  svgEl.style.pointerEvents = 'none';
  defsEl = document.createElementNS(SVG_NS, 'defs');
  svgEl.appendChild(defsEl);
  document.body.appendChild(svgEl);
  return defsEl;
}

function applyRefraction(el) {
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  if (w < 8 || h < 8) return;
  const cs = getComputedStyle(el);
  const refr = parseFloat(cs.getPropertyValue('--_refr')) || 0;
  const bezel = parseFloat(cs.getPropertyValue('--_bezel')) || 22;
  const blur = parseFloat(cs.getPropertyValue('--_blur')) || 9;
  const sat = parseFloat(cs.getPropertyValue('--g-sat')) || 1.7;
  const radius = Math.min(parseFloat(cs.borderTopLeftRadius) || 0, h / 2, w / 2);
  const key = `${w}/${h}/${radius}/${refr}/${bezel}/${blur}/${sat}`;
  const prev = refractMap.get(el);
  if (prev && prev.key === key) return;
  if (refr <= 0 || w * h > 520000) {
    if (prev) prev.filter.remove();
    refractMap.delete(el);
    el.style.removeProperty('backdrop-filter');
    return;
  }
  const cacheKey = `${w}/${h}/${radius}/${bezel}`;
  let dataUrl = dispCache.get(cacheKey);
  if (dataUrl === undefined) {
    if (dispCache.size >= 48) dispCache.clear();
    dataUrl = buildDisplacementMap(w, h, radius, bezel);
    if (dataUrl) dispCache.set(cacheKey, dataUrl);
  }
  if (!dataUrl) return;
  const filter = prev ? prev.filter : document.createElementNS(SVG_NS, 'filter');
  if (!prev) {
    filter.id = `coroq-glass-${++filterSeq}`;
    filter.setAttribute('filterUnits', 'userSpaceOnUse');
    filter.setAttribute('primitiveUnits', 'userSpaceOnUse');
    filter.setAttribute('color-interpolation-filters', 'sRGB');
    getDefs().appendChild(filter);
  }
  filter.setAttribute('x', '0');
  filter.setAttribute('y', '0');
  filter.setAttribute('width', String(w));
  filter.setAttribute('height', String(h));
  filter.innerHTML = `<feImage href="${dataUrl}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/><feDisplacementMap in="SourceGraphic" in2="map" scale="${refr * 1.6}" xChannelSelector="R" yChannelSelector="G" result="bent"/><feGaussianBlur in="bent" stdDeviation="${blur}" result="soft"/><feColorMatrix in="soft" type="saturate" values="${sat}"/>`;
  el.style.setProperty('backdrop-filter', `url(#${filter.id})`);
  refractMap.set(el, { key, filter });
}

function initGlassFX() {
  let litEl = null;
  document.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    const target = e.target instanceof Element ? e.target.closest('.glass') : null;
    if (litEl && litEl !== target) litEl.removeAttribute('data-lit');
    litEl = target;
    if (!target) return;
    const rect = target.getBoundingClientRect();
    target.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    target.style.setProperty('--my', `${e.clientY - rect.top}px`);
    target.setAttribute('data-lit', '');
  }, { passive: true });
  document.addEventListener('pointerleave', () => {
    if (litEl) litEl.removeAttribute('data-lit');
    litEl = null;
  });

  const isChromium = /Chrome\/|Chromium\//.test(navigator.userAgent) && !/Edge\//.test(navigator.userAgent);
  const reducedT = window.matchMedia('(prefers-reduced-transparency: reduce)').matches;
  const moreC = window.matchMedia('(prefers-contrast: more)').matches;
  if (!isChromium || reducedT || moreC || typeof ResizeObserver === 'undefined') return;

  const observed = new WeakSet();
  const ro = new ResizeObserver(entries => {
    for (const entry of entries) applyRefraction(entry.target);
  });
  const scan = root => {
    const nodes = root.querySelectorAll('.glass[data-refract]');
    nodes.forEach(node => {
      if (!observed.has(node)) {
        observed.add(node);
        ro.observe(node);
      }
    });
  };
  scan(document);
  if (typeof MutationObserver !== 'undefined') {
    new MutationObserver(muts => {
      for (const m of muts) {
        m.addedNodes.forEach(n => {
          if (n instanceof HTMLElement) {
            if (n.matches('.glass[data-refract]') && !observed.has(n)) {
              observed.add(n);
              ro.observe(n);
            }
            scan(n);
          }
        });
      }
    }).observe(document.body, { childList: true, subtree: true });
  }
}

// === 3. NAV CONDENSE + SPRING-SLIDING INDICATOR ===
let navIndicatorEl = null;
let navLinksMap = new Map();
let currentNavKey = 'atelier';

export function setNavActive(key) {
  currentNavKey = key || 'atelier';
  navLinksMap.forEach((btn, k) => {
    if (k === currentNavKey) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });
  positionNavIndicator(true);
}

function positionNavIndicator(animate) {
  if (!navIndicatorEl) return;
  const activeBtn = navLinksMap.get(currentNavKey);
  if (!activeBtn || !activeBtn.offsetWidth) {
    navIndicatorEl.removeAttribute('data-on');
    return;
  }
  const immediate = !animate || !navIndicatorEl.hasAttribute('data-on');
  if (immediate) navIndicatorEl.style.transition = 'none';
  navIndicatorEl.style.setProperty('--x', `${activeBtn.offsetLeft}px`);
  navIndicatorEl.style.setProperty('--w', `${activeBtn.offsetWidth}px`);
  if (immediate) {
    navIndicatorEl.offsetWidth;
    navIndicatorEl.style.transition = '';
  }
  navIndicatorEl.setAttribute('data-on', '');
}

function initNavFX() {
  const nav = document.getElementById('topNav');
  if (!nav) return;
  navIndicatorEl = nav.querySelector('.nav-indicator');
  navLinksMap = new Map();
  nav.querySelectorAll('[data-nav-key]').forEach(el => {
    navLinksMap.set(el.dataset.navKey, el);
  });

  const bar = nav.querySelector('.nav-bar');
  const logo = nav.querySelector('.nav-logo');
  const links = nav.querySelector('.nav-links');
  const end = nav.querySelector('.nav-end');
  const measureCondensed = () => {
    if (!bar || !logo || !links || !end || !links.offsetWidth) return;
    const cw = Math.ceil(logo.offsetWidth + links.offsetWidth + end.offsetWidth) + 56;
    bar.style.setProperty('--nav-cw', `${cw}px`);
    positionNavIndicator(false);
  };
  measureCondensed();
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(measureCondensed);
    if (logo) ro.observe(logo);
    if (links) ro.observe(links);
    if (end) ro.observe(end);
  }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(measureCondensed).catch(() => {});
  }

  let condensed = false;
  let landTimer = 0;
  const onScroll = () => {
    const y = window.scrollY || 0;
    const next = condensed ? y > 18 : y > 40;
    if (next !== condensed) {
      condensed = next;
      nav.toggleAttribute('data-condensed', condensed);
      if (!condensed) {
        nav.setAttribute('data-landing', '');
        clearTimeout(landTimer);
        landTimer = setTimeout(() => nav.removeAttribute('data-landing'), 850);
      }
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  setNavActive('atelier');
}

// === 4. DOCK SPIRIT-LEVEL MENISCUS (damped harmonic oscillator on --lean) ===
let dockLevelEl = null;
let leanPos = 0, leanVel = 0, leanTarget = 0, leanRaf = 0, leanLast = 0;

function tickLean(now) {
  if (!dockLevelEl) { leanRaf = 0; return; }
  const dt = Math.min(0.05, Math.max(0.004, (now - leanLast) / 1000 || 0.016));
  leanLast = now;
  leanTarget *= Math.exp(-dt * 7);
  leanVel += (-(leanPos - leanTarget) * 140 - leanVel * 16.5) * dt;
  leanPos += leanVel * dt;
  dockLevelEl.style.setProperty('--lean', leanPos.toFixed(3));
  if (Math.abs(leanPos) < 0.002 && Math.abs(leanVel) < 0.002 && Math.abs(leanTarget) < 0.002) {
    dockLevelEl.style.setProperty('--lean', '0');
    leanRaf = 0;
    return;
  }
  leanRaf = requestAnimationFrame(tickLean);
}

export function updateDockSpirit(ratio, impulse = 0) {
  if (!dockLevelEl) dockLevelEl = document.getElementById('dockLevel');
  if (!dockLevelEl) return;
  const clamped = Math.min(1, Math.max(0, Number.isFinite(ratio) ? ratio : 0));
  dockLevelEl.style.setProperty('--level', clamped.toFixed(4));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches || sceneState.motion !== 'full';
  if (!reduced && Math.abs(impulse) > 0.01) {
    leanTarget = Math.max(-1, Math.min(1, impulse));
    if (!leanRaf) {
      leanLast = performance.now();
      leanRaf = requestAnimationFrame(tickLean);
    }
  }
}

// === 5. RISING PARTICLES (WebGL2 instanced ember motes + 2D canvas fallback) ===
function parseHexToRGB(str, fallback) {
  const s = (str || '').trim();
  if (/^#([0-9a-f]{3})$/i.test(s)) {
    return [parseInt(s[1] + s[1], 16) / 255, parseInt(s[2] + s[2], 16) / 255, parseInt(s[3] + s[3], 16) / 255];
  }
  if (/^#([0-9a-f]{6})$/i.test(s)) {
    return [parseInt(s.slice(1, 3), 16) / 255, parseInt(s.slice(3, 5), 16) / 255, parseInt(s.slice(5, 7), 16) / 255];
  }
  const m = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (m) return [+m[1] / 255, +m[2] / 255, +m[3] / 255];
  return fallback;
}

function initRisingParticles() {
  const canvas = document.getElementById('ambientParticles');
  if (!canvas) return null;

  const isReducedOS = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const shouldAnimate = () => !isReducedOS() && sceneState.motion !== 'paused' && !document.hidden;
  const speedScale = () => (sceneState.motion === 'reduced' ? 0.35 : 1);
  const countTarget = () => (sceneState.motion === 'reduced' ? 36 : window.innerWidth < 768 ? 44 : 76);

  const readColors = () => {
    const cs = getComputedStyle(document.documentElement);
    const flame = parseHexToRGB(cs.getPropertyValue('--color-flame-bright'), [1, 0.65, 0.4]);
    const copper = parseHexToRGB(cs.getPropertyValue('--color-copper'), [0.82, 0.48, 0.24]);
    const light = document.documentElement.dataset.theme === 'light';
    return { near: flame, far: copper, light };
  };

  const pointer = { x: 0, y: 0, inside: false };
  document.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    pointer.x = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
    pointer.y = 0.5 - e.clientY / Math.max(1, window.innerHeight);
    pointer.inside = true;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { pointer.inside = false; });

  // Deterministic pseudo-random mote seed
  const makeMote = i => {
    const h = (a, b) => {
      const s = Math.sin((i + 1) * a + b) * 43758.5453;
      return s - Math.floor(s);
    };
    return {
      depth: h(12.9898, 78.233),
      size: h(39.346, 11.135),
      start: h(73.156, 52.235),
      phase: h(19.91, 91.07),
      lane: h(41.7, 7.9) * 2 - 1,
      drift: 0,
      climb: 0,
      warmth: 0,
    };
  };

  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false });
  if (gl) {
    const vs = `#version 300 es
layout(location = 0) in vec4 aMote;
layout(location = 1) in vec2 aLight;
uniform float uAspect;
uniform float uExtent;
out vec2 vOffset;
flat out float vDepth;
flat out float vRadius;
flat out vec2 vLight;
void main() {
  vec2 quad = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  vRadius = aMote.z; vDepth = aMote.w; vLight = aLight; vOffset = quad * uExtent;
  vec2 field = aMote.xy + vOffset * vRadius;
  gl_Position = vec4(field / vec2(uAspect, 1.0), 0.0, 1.0);
}`;
    const fs = `#version 300 es
precision highp float;
in vec2 vOffset;
flat in float vDepth;
flat in float vRadius;
flat in vec2 vLight;
uniform vec3 uNear;
uniform vec3 uFar;
uniform float uGain;
out vec4 outColor;
void main() {
  float d = length(vOffset);
  float core = 1.0 - smoothstep(0.08, 0.42, d);
  float halo = 0.52 * pow(dot(vOffset, vOffset) + 0.14, -1.1);
  float cutoff = 1.0 - smoothstep(1.8, 3.6, d);
  float energy = (core + halo) * vLight.x * uGain;
  float mass = clamp(1.0 - exp(-energy), 0.0, 1.0) * cutoff * vLight.y;
  vec3 tint = mix(uFar, uNear, vDepth);
  tint = mix(tint, vec3(1.0, 0.96, 0.9), 0.25 * core);
  outColor = vec4(tint * mass, mass);
}`;
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
    };
    const vsh = compile(gl.VERTEX_SHADER, vs);
    const fsh = compile(gl.FRAGMENT_SHADER, fs);
    if (vsh && fsh) {
      const prog = gl.createProgram();
      gl.attachShader(prog, vsh);
      gl.attachShader(prog, fsh);
      gl.linkProgram(prog);
      if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        gl.useProgram(prog);
        const loc = {
          uAspect: gl.getUniformLocation(prog, 'uAspect'),
          uExtent: gl.getUniformLocation(prog, 'uExtent'),
          uNear: gl.getUniformLocation(prog, 'uNear'),
          uFar: gl.getUniformLocation(prog, 'uFar'),
          uGain: gl.getUniformLocation(prog, 'uGain'),
        };
        const MAX = 96;
        const buf = gl.createBuffer();
        const data = new Float32Array(MAX * 6);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0);
        gl.vertexAttribDivisor(0, 1);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16);
        gl.vertexAttribDivisor(1, 1);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

        let motes = Array.from({ length: countTarget() }, (_, i) => makeMote(i)).sort((a, b) => a.depth - b.depth);
        let t = 0, last = 0, raf = 0, colors = readColors();

        const resize = () => {
          const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
          const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
          const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
          if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
            gl.viewport(0, 0, w, h);
          }
        };

        const renderFrame = (dt) => {
          resize();
          const w = canvas.width, h = canvas.height;
          if (!w || !h) return;
          const aspect = w / h;
          const spd = speedScale();
          t += dt * spd;
          const spread = Math.max(1.2, aspect + 0.14);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.uniform1f(loc.uAspect, aspect);
          gl.uniform1f(loc.uExtent, 3.6);
          gl.uniform3f(loc.uNear, colors.near[0], colors.near[1], colors.near[2]);
          gl.uniform3f(loc.uFar, colors.far[0], colors.far[1], colors.far[2]);
          gl.uniform1f(loc.uGain, colors.light ? 0.28 : 0.62);

          for (let i = 0; i < motes.length; i++) {
            const m = motes[i];
            const d = 0.35 + 0.65 * m.depth;
            const progY = m.start + t * 0.045 * (0.45 + d * 0.7) + m.climb;
            const y = (progY - Math.floor(progY)) * 2 - 1;
            const sway = Math.sin(y * (1.2 + m.phase * 1.4) + t * 0.48 + m.size * 6.28) * 0.06;
            const x = m.lane * spread + sway + m.drift;
            if (pointer.inside && spd > 0) {
              const dx = (x - pointer.x * aspect) / 0.35;
              const dy = (y - pointer.y * 2) / 0.35;
              const pull = Math.exp(-dx * dx - dy * dy) * 0.08;
              m.warmth += (pull * 6 - m.warmth) * (1 - Math.exp(-dt * 5));
              m.drift = (m.drift + dt * Math.sign(dx || 1) * pull * 0.4) * Math.exp(-dt * 1.4);
            } else {
              m.warmth *= Math.exp(-dt * 3);
              m.drift *= Math.exp(-dt * 1.4);
            }
            const edge = Math.min(1, (1 - Math.abs(y)) / 0.32);
            const alpha = edge * (2 - edge) * (0.28 + 0.55 * m.depth);
            const twinkle = 0.85 + 0.15 * Math.sin(t * (1.2 + 2.0 * m.phase) + m.lane * 14);
            const radius = (0.011 + 0.022 * m.size) * d;
            const o = i * 6;
            data[o] = x;
            data[o + 1] = y;
            data[o + 2] = radius;
            data[o + 3] = m.depth;
            data[o + 4] = twinkle + m.warmth;
            data[o + 5] = alpha;
          }
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, motes.length * 6);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, motes.length);
        };

        const loop = now => {
          raf = 0;
          if (!shouldAnimate()) return;
          const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
          last = now;
          renderFrame(dt);
          raf = requestAnimationFrame(loop);
        };

        const sync = () => {
          colors = readColors();
          const want = countTarget();
          if (motes.length !== want) {
            motes = Array.from({ length: want }, (_, i) => makeMote(i)).sort((a, b) => a.depth - b.depth);
          }
          cancelAnimationFrame(raf);
          raf = 0;
          last = 0;
          if (shouldAnimate()) {
            raf = requestAnimationFrame(loop);
          } else if (sceneState.motion === 'paused') {
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);
          } else {
            renderFrame(0);
          }
        };

        window.addEventListener('resize', () => { resize(); if (!shouldAnimate()) renderFrame(0); }, { passive: true });
        document.addEventListener('visibilitychange', sync);
        sync();
        return { sync };
      }
    }
  }

  // Lightweight 2D canvas fallback when WebGL2 is unavailable
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  let motes2d = Array.from({ length: countTarget() }, (_, i) => makeMote(i));
  let t2 = 0, last2 = 0, raf2 = 0, colors2 = readColors();
  const resize2 = () => {
    const w = Math.max(1, canvas.clientWidth);
    const h = Math.max(1, canvas.clientHeight);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  };
  const draw2 = dt => {
    resize2();
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    if (sceneState.motion === 'paused') return;
    t2 += dt * speedScale();
    const [r, g, b] = colors2.near.map(v => Math.round(v * 255));
    for (const m of motes2d) {
      const py = (m.start + t2 * 0.04 * (0.5 + m.depth)) % 1;
      const y = h * (1 - py);
      const x = w * (0.5 + m.lane * 0.5) + Math.sin(py * 6 + t2 * 0.5) * 18;
      const edge = Math.min(1, Math.min(py, 1 - py) * 4);
      const rad = 1.5 + m.size * 3.5;
      const a = (colors2.light ? 0.16 : 0.34) * edge * (0.4 + 0.6 * m.depth);
      const grad = ctx.createRadialGradient(x, y, 0, x, y, rad * 3);
      grad.addColorStop(0, `rgba(${r},${g},${b},${a})`);
      grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, rad * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  const loop2 = now => {
    raf2 = 0;
    if (!shouldAnimate()) return;
    const dt = last2 ? Math.min(0.05, (now - last2) / 1000) : 0.016;
    last2 = now;
    draw2(dt);
    raf2 = requestAnimationFrame(loop2);
  };
  const sync2 = () => {
    colors2 = readColors();
    cancelAnimationFrame(raf2);
    raf2 = 0;
    last2 = 0;
    if (shouldAnimate()) raf2 = requestAnimationFrame(loop2);
    else draw2(0);
  };
  window.addEventListener('resize', () => { resize2(); draw2(0); }, { passive: true });
  document.addEventListener('visibilitychange', sync2);
  sync2();
  return { sync: sync2 };
}

let fxBooted = false;
export function initCoroqFX() {
  if (fxBooted) return;
  fxBooted = true;
  document.documentElement.classList.add('js');
  if (sceneState.look !== 'copper') document.documentElement.dataset.sceneLook = sceneState.look;
  document.documentElement.dataset.motion = sceneState.motion;
  initHoverIntent();
  initGlassFX();
  initNavFX();
  particlesCtrl = initRisingParticles();
}
