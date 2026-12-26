// === COROQ DUAL-TONE SVG ICONOGRAPHY & PROCEDURAL POSTER ART ===
// Zero raw emoji UI icons. All strokes inherit currentColor or use .dk-live accent.

export const BRAND_MARK_SVG = `<svg class="nav-mark" viewBox="0 0 48 48" width="26" height="26" aria-hidden="true" focusable="false">
  <path class="nav-ring" d="M36.5 3.51A24 24 0 1 0 22.4 47.95L26.26 35.78A12 12 0 1 1 32.64 15.67Z"/>
  <path class="nav-drip mark-drip" d="M39.93 12.53L45.65 30.56A6 6 0 1 1 34.21 30.56Z"/>
  <path class="nav-drop mark-drop" d="M39.93 12.53L45.65 30.56A6 6 0 1 1 34.21 30.56Z"/>
</svg>`;

const svg = (inner, cls = 'icon dk-glyph') =>
  `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${inner}</svg>`;

export const UI_ICONS = {
  atelier: svg(`<rect x="3" y="4" width="18" height="16" rx="3"/><path class="dk-live" d="M8 9h8M8 13h5"/>`),
  dashboard: svg(`<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/><path class="dk-live" d="M9 15h6"/>`),
  course: svg(`<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><path class="dk-live" d="M9 7h7M9 11h5"/>`),
  flashcards: svg(`<rect x="3" y="6" width="14" height="13" rx="2.5"/><path class="dk-live" d="M7 6V4.5A2 2 0 0 1 9 2.5h10a2 2 0 0 1 2 2V15a2 2 0 0 1-2 2h-2"/>`),
  board: svg(`<rect x="3" y="4" width="7" height="7" rx="1.5"/><rect x="14" y="4" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path class="dk-live" d="M14 17.5h7M17.5 14v7"/>`),
  quiz: svg(`<circle cx="12" cy="12" r="9"/><circle class="dk-live" cx="12" cy="12" r="5"/><circle class="dk-live" cx="12" cy="12" r="1.5"/>`),
  analytics: svg(`<path d="M3 20h18"/><path d="M7 16v-5"/><path class="dk-live" d="M12 16V6"/><path d="M17 16v-8"/>`),
  plus: svg(`<path d="M12 5v14M5 12h14"/>`),
  settings: svg(`<circle cx="12" cy="12" r="3" class="dk-live"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>`),
  volume: svg(`<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path class="dk-live" d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/>`),
  volumeWave: svg(`<path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/>`),
  mic: svg(`<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/><path class="dk-live" d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3M8 22h8"/>`),
  flame: svg(`<path d="M12 22c4.4 0 8-3.4 8-7.7 0-4.2-3.4-6.9-5.4-10.3-.5 2.4-2.1 3.7-3.4 4.5C10.5 6.3 9.7 4 9.5 2 6.4 4.6 4 9 4 14.3 4 18.6 7.6 22 12 22z"/><path class="dk-live" d="M12 22a4 4 0 0 0 4-4c0-2-1.8-3.4-2.8-5.1-.5 1.2-1.4 2-2.2 2.4-.7-1-1-1.8-1-2.8C8.7 14 8 16 8 18a4 4 0 0 0 4 4z"/>`),
  sparkles: svg(`<path class="dk-live" d="M12 3l1.9 5.3L19 10.2l-5.1 1.9L12 17.4l-1.9-5.3L5 10.2l5.1-1.9z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8zM5 3l.6 1.6L7.2 5l-1.6.6L5 7.2l-.6-1.6L2.8 5l1.6-.4z"/>`),
  trophy: svg(`<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z"/><path class="dk-live" d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3"/>`),
  target: svg(`<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5" class="dk-live"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>`),
  clock: svg(`<circle cx="12" cy="12" r="9"/><path class="dk-live" d="M12 7v5l3 2"/>`),
  bookOpen: svg(`<path d="M2 5a2 2 0 0 1 2-2h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 5a2 2 0 0 0-2-2h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h9z" class="dk-live"/>`),
  layers: svg(`<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12" class="dk-live"/><polyline points="2 17 12 22 22 17"/>`),
  search: svg(`<circle cx="11" cy="11" r="7"/><path class="dk-live" d="m20 20-3.5-3.5"/>`),
  chevronLeft: svg(`<path d="m15 18-6-6 6-6"/>`),
  chevronRight: svg(`<path d="m9 18 6-6-6-6"/>`),
  chevronDown: svg(`<path d="m6 9 6 6 6-6"/>`),
  close: svg(`<path d="M18 6 6 18M6 6l12 12"/>`),
  check: svg(`<path d="M20 6 9 17l-5-5"/>`),
  alert: svg(`<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path class="dk-live" d="M12 9v4M12 17h.01"/>`),
  refresh: svg(`<path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9" class="dk-live"/>`),
  download: svg(`<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path class="dk-live" d="M12 3v12m-4-4 4 4 4-4"/>`),
  upload: svg(`<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path class="dk-live" d="M12 15V3m-4 4 4-4 4 4"/>`),
  keyboard: svg(`<rect x="2" y="5" width="20" height="14" rx="2"/><path class="dk-live" d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 12h.01M10 12h.01M14 12h.01M18 12h.01M8 15h8"/>`),
  headphones: svg(`<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path class="dk-live" d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>`),
  translate: svg(`<path d="M5 8h10M10 4v4M12.5 8c-.6 3.5-2.8 6.8-6.5 9M7 11.5c1.5 2.4 3.5 4.2 6 5.2"/><path class="dk-live" d="M13 20l4-10 4 10M14.5 17h5"/>`),
  sliders: svg(`<path d="M4 6h16M4 12h16M4 18h16"/><circle class="dk-live" cx="9" cy="6" r="2"/><circle class="dk-live" cx="15" cy="12" r="2"/><circle class="dk-live" cx="11" cy="18" r="2"/>`),
  star: svg(`<polygon points="12 2.5 15 8.6 21.7 9.6 16.8 14.3 18 21 12 17.8 6 21 7.2 14.3 2.3 9.6 9 8.6 12 2.5"/>`),
  play: svg(`<polygon points="6 4 20 12 6 20 6 4"/>`),
  grid: svg(`<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>`),
  sun: svg(`<circle cx="12" cy="12" r="4"/><path class="dk-live" d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>`),
  moon: svg(`<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/>`),
  award: svg(`<circle cx="12" cy="8.5" r="5.5"/><path class="dk-live" d="M8.5 13 7 22l5-2.8L17 22l-1.5-9"/>`),
  compass: svg(`<circle cx="12" cy="12" r="9"/><polygon class="dk-live" points="16 8 14 14 8 16 10 10 16 8"/>`),
  zap: svg(`<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>`),
  arrowRight: svg(`<path d="M5 12h14m-6-6 6 6-6 6"/>`),
  arrowLeft: svg(`<path d="M19 12H5m6-6-6 6 6 6"/>`),
  filter: svg(`<path d="M4 5h16l-6.5 7.5v5.5l-3 1.5v-7z"/>`),
  leaf: svg(`<path d="M11 20A7 7 0 0 1 4 13C4 7 11 3 20 3c0 9-4 16-9 17z"/><path class="dk-live" d="M4 20c3-4 7-7 12-11"/>`),
  heart: svg(`<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>`),
  briefcase: svg(`<rect x="3" y="7" width="18" height="13" rx="2"/><path class="dk-live" d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>`),
  utensils: svg(`<path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18M17 3c2.2 0 3 2.5 3 5.5S19 13 17 13v8"/>`),
  car: svg(`<path d="M5 11l2-5h10l2 5M3 11h18v6a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1v-1H6v1a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6z"/><circle class="dk-live" cx="7.5" cy="14" r="1"/><circle class="dk-live" cx="16.5" cy="14" r="1"/>`),
  users: svg(`<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path class="dk-live" d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>`),
  cloud: svg(`<path d="M17.5 19H7a4 4 0 0 1-.4-8A5.5 5.5 0 0 1 17 9a4.5 4.5 0 0 1 .5 10z"/>`),
  monitor: svg(`<rect x="2" y="3" width="20" height="14" rx="2"/><path class="dk-live" d="M8 21h8M12 17v4"/>`),
  bag: svg(`<path d="M6 7h12l1 13H5z"/><path class="dk-live" d="M9 7a3 3 0 0 1 6 0"/>`),
  palette: svg(`<path d="M12 21a9 9 0 1 1 9-9c0 2.5-1.8 3.5-3.8 3.5H15a2 2 0 0 0-1.5 3.3c.6.8.1 2.2-1.5 2.2z"/><circle class="dk-live" cx="8" cy="11" r="1"/><circle class="dk-live" cx="11" cy="7.5" r="1"/><circle class="dk-live" cx="15.5" cy="8.5" r="1"/>`),
  activity: svg(`<path d="M22 12h-4l-3 8-6-16-3 8H2"/>`),
  hash: svg(`<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>`),
  pin: svg(`<path d="M20 10c0 5-8 12-8 12s-8-7-8-12a8 8 0 0 1 16 0z"/><circle class="dk-live" cx="12" cy="10" r="3"/>`),
  link: svg(`<path d="M10 13a5 5 0 0 0 7.1 0l2.8-2.8a5 5 0 0 0-7.1-7.1L11.2 4.7"/><path class="dk-live" d="M14 11a5 5 0 0 0-7.1 0L4.1 13.8a5 5 0 0 0 7.1 7.1l1.6-1.6"/>`),
  message: svg(`<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>`),
  shirt: svg(`<path d="M16 4l4 3-2 4-2-1v10H8V10l-2 1-2-4 4-3 2 2h4z"/>`),
  ruler: svg(`<path d="M21 7 7 21l-4-4L17 3z"/><path class="dk-live" d="M14 6l2 2M11 9l2 2M8 12l2 2"/>`),
  smile: svg(`<circle cx="12" cy="12" r="9"/><path class="dk-live" d="M8.5 14.5s1.4 2 3.5 2 3.5-2 3.5-2"/><path d="M9 10h.01M15 10h.01"/>`),
  plane: svg(`<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2 3.5 7.5l6.8 3.6-2.8 2.8-2.6-.5L3.8 14.5l3.5 2.2 2.2 3.5 1.1-1.1-.5-2.6 2.8-2.8 3.6 6.8z"/>`),
  paw: svg(`<circle cx="7" cy="9" r="1.8"/><circle cx="12" cy="6.5" r="1.8"/><circle cx="17" cy="9" r="1.8"/><path class="dk-live" d="M12 12c-3 0-5 2.3-5 4.7 0 1.8 1.5 2.8 3 2.5.8-.2 1.4-.4 2-.4s1.2.2 2 .4c1.5.3 3-.7 3-2.5 0-2.4-2-4.7-5-4.7z"/>`),
  hand: svg(`<path d="M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8a6 6 0 0 0 12 0v-3a2 2 0 0 0-4 0"/>`),
  pen: svg(`<path d="M12 20h9"/><path class="dk-live" d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>`),
  tag: svg(`<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle class="dk-live" cx="8" cy="8" r="1.5"/>`),
};

const CATEGORY_ICON_MAP = {
  'All': 'layers',
  'Greetings': 'hand',
  'Politeness': 'sparkles',
  'Numbers': 'hash',
  'Family': 'users',
  'Family Relations': 'users',
  'Food': 'utensils',
  'Kitchen & Cooking': 'utensils',
  'Restaurant': 'utensils',
  'Animals': 'paw',
  'Body': 'activity',
  'Health & Body': 'heart',
  'Time': 'clock',
  'Time Expressions': 'clock',
  'Places': 'pin',
  'City & Places': 'pin',
  'Directions': 'compass',
  'Verbs': 'zap',
  'Common Verbs': 'zap',
  'Transportation Verbs': 'car',
  'Adjectives': 'pen',
  'Common Adjectives': 'pen',
  'Adverbs': 'arrowRight',
  'Grammar': 'bookOpen',
  'Prepositions': 'pin',
  'Conjunctions': 'link',
  'Phrases': 'message',
  'Common Phrases': 'message',
  'Communication': 'message',
  'Emotions': 'smile',
  'Feelings & Emotions': 'smile',
  'Nature': 'leaf',
  'Nature & Environment': 'leaf',
  'Weather': 'cloud',
  'Clothing': 'shirt',
  'Clothing & Appearance': 'shirt',
  'Professions': 'briefcase',
  'Work': 'briefcase',
  'Sports': 'target',
  'Sports & Leisure': 'target',
  'Culture': 'palette',
  'Transport': 'car',
  'Transportation': 'car',
  'Travel': 'plane',
  'Daily Routine': 'clock',
  'Household': 'dashboard',
  'Home & Furniture': 'dashboard',
  'House': 'dashboard',
  'Shopping': 'bag',
  'School & Education': 'course',
  'Technology': 'monitor',
  'Colors': 'palette',
  'Colors & Shapes': 'palette',
  'Materials & Textures': 'layers',
  'Measurements': 'ruler',
  'General': 'compass',
  'My Words': 'star',
};

export function getCategorySVG(cat) {
  const key = CATEGORY_ICON_MAP[cat] || 'tag';
  return UI_ICONS[key] || UI_ICONS.tag;
}

// Deterministic hash for procedural Coroq-style editorial word posters
function hashString(str) {
  let h = 2166136261;
  const s = String(str || 'french');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function escapeXML(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderWordPosterSVG(wordObj) {
  const w = wordObj || { word: 'Bonjour', category: 'Greetings', cefr: 'A1' };
  const seed = hashString(`${w.category}|${w.word}`);
  const variant = seed % 4;
  const monogram = escapeXML((w.word || '?').trim().slice(0, 2).toUpperCase());
  const id = `wp${seed.toString(36)}`;
  const ringX = 280 + (seed % 110);
  const ringY = 85 + (seed % 70);
  const r1 = 54 + (seed % 34);
  const r2 = r1 + 36 + (seed % 28);

  let motif = '';
  if (variant === 0) {
    // Copper Astrolabe & Vessel Arcs
    motif = `
      <circle cx="${ringX}" cy="${ringY}" r="${r2}" fill="none" stroke="var(--color-copper)" stroke-opacity="0.28" stroke-width="1.2" stroke-dasharray="4 6"/>
      <circle cx="${ringX}" cy="${ringY}" r="${r1}" fill="url(#${id}-g1)" fill-opacity="0.32" stroke="var(--color-flame-bright)" stroke-opacity="0.55" stroke-width="1.4"/>
      <path d="M0 198 Q140 ${120 + (seed % 40)} 280 176 T480 132 L480 240 L0 240 Z" fill="var(--color-flame)" fill-opacity="0.1"/>
      <path d="M0 198 Q140 ${120 + (seed % 40)} 280 176 T480 132" fill="none" stroke="var(--color-flame-bright)" stroke-opacity="0.35" stroke-width="1.2"/>
    `;
  } else if (variant === 1) {
    // Vapor Horizon & Perspective Grid
    const hy = 132 + (seed % 24);
    const rays = Array.from({ length: 11 }, (_, i) =>
      `<line x1="${ringX}" y1="${hy}" x2="${ringX + (i - 5) * 90}" y2="250"/>`
    ).join('');
    motif = `
      <circle cx="${ringX}" cy="${hy - 8}" r="${r1 * 0.9}" fill="url(#${id}-g1)" fill-opacity="0.55"/>
      <g stroke="var(--color-verdigris)" stroke-opacity="0.24" stroke-width="1">${rays}</g>
      <line x1="0" y1="${hy}" x2="480" y2="${hy}" stroke="var(--color-flame-bright)" stroke-opacity="0.45" stroke-width="1.2"/>
      <line x1="0" y1="${hy + 22}" x2="480" y2="${hy + 22}" stroke="var(--color-copper)" stroke-opacity="0.18" stroke-width="1"/>
      <line x1="0" y1="${hy + 52}" x2="480" y2="${hy + 52}" stroke="var(--color-copper)" stroke-opacity="0.14" stroke-width="1"/>
    `;
  } else if (variant === 2) {
    // Orbital Alembic Drops
    motif = `
      <ellipse cx="${ringX}" cy="126" rx="${r2 * 1.45}" ry="34" transform="rotate(-14 ${ringX} 126)" fill="none" stroke="var(--color-flame-bright)" stroke-opacity="0.36" stroke-width="1.5"/>
      <ellipse cx="${ringX}" cy="126" rx="${r2 * 1.15}" ry="24" transform="rotate(-14 ${ringX} 126)" fill="none" stroke="var(--color-verdigris)" stroke-opacity="0.28" stroke-width="1"/>
      <circle cx="${ringX}" cy="126" r="${r1 * 0.72}" fill="url(#${id}-g1)" fill-opacity="0.42" stroke="var(--color-vapor)" stroke-opacity="0.2" stroke-width="1"/>
      <circle cx="${ringX - 108}" cy="76" r="11" fill="var(--color-brass)" fill-opacity="0.38"/>
      <circle cx="${ringX + 104}" cy="176" r="6" fill="var(--color-flame-bright)" fill-opacity="0.55"/>
    `;
  } else {
    // Still Contour Ridges
    const y0 = 112 + (seed % 26);
    motif = `
      <circle cx="${120 + (seed % 80)}" cy="${80 + (seed % 32)}" r="${40 + (seed % 20)}" fill="url(#${id}-g1)" fill-opacity="0.35"/>
      <path d="M-10 ${y0 + 36} C110 ${y0 - 20}, 220 ${y0 + 48}, 340 ${y0} S460 ${y0 + 24}, 500 ${y0 - 12} L500 250 L-10 250 Z" fill="var(--color-copper)" fill-opacity="0.16"/>
      <path d="M-10 ${y0 + 68} C130 ${y0 + 18}, 240 ${y0 + 78}, 360 ${y0 + 36} S460 ${y0 + 54}, 500 ${y0 + 26} L500 250 L-10 250 Z" fill="var(--color-verdigris)" fill-opacity="0.12"/>
      <path d="M-10 ${y0 + 36} C110 ${y0 - 20}, 220 ${y0 + 48}, 340 ${y0} S460 ${y0 + 24}, 500 ${y0 - 12}" fill="none" stroke="var(--color-flame-bright)" stroke-opacity="0.4" stroke-width="1.3"/>
    `;
  }

  return `<svg class="cv-poster-svg" viewBox="0 0 480 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
    <defs>
      <radialGradient id="${id}-g1" cx="0.4" cy="0.35" r="0.75">
        <stop offset="0%" stop-color="var(--color-flame-bright)"/>
        <stop offset="52%" stop-color="var(--color-copper)"/>
        <stop offset="100%" stop-color="var(--color-copper)" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="${id}-bg1" cx="0.18" cy="0.22" r="0.8">
        <stop offset="0%" stop-color="var(--color-copper)" stop-opacity="0.34"/>
        <stop offset="100%" stop-color="var(--color-copper)" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="${id}-bg2" cx="0.86" cy="0.82" r="0.72">
        <stop offset="0%" stop-color="var(--color-verdigris)" stop-opacity="0.22"/>
        <stop offset="100%" stop-color="var(--color-verdigris)" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="480" height="240" fill="var(--poster-base, #1b1410)"/>
    <rect width="480" height="240" fill="url(#${id}-bg1)"/>
    <rect width="480" height="240" fill="url(#${id}-bg2)"/>
    <g transform="translate(274 -18) scale(5.4)" fill="var(--color-copper)" opacity="0.11">
      <path d="M36.5 3.51A24 24 0 1 0 22.4 47.95L26.26 35.78A12 12 0 1 1 32.64 15.67Z"/>
      <path d="M39.93 12.53L45.65 30.56A6 6 0 1 1 34.21 30.56Z"/>
    </g>
    ${motif}
    <text x="26" y="196" fill="var(--color-vapor)" opacity="0.09" font-family="var(--font-display)" font-size="112" font-weight="800" letter-spacing="-4">${monogram}</text>
  </svg>`;
}
