const shortcuts = new Map();
let active = true;
let keyHandler = null;

function handler(e) {
  if (!active) return;
  const tag = e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target.isContentEditable) return;

  const parts = [];
  if (e.ctrlKey || e.metaKey) parts.push('ctrl');
  if (e.shiftKey) parts.push('shift');
  if (e.altKey) parts.push('alt');

  let key = e.key.toLowerCase();
  if (key === ' ') key = 'space';
  else if (key === 'escape') key = 'escape';
  else if (key === 'arrowleft') key = 'arrowleft';
  else if (key === 'arrowright') key = 'arrowright';
  else if (key === 'arrowup') key = 'arrowup';
  else if (key === 'arrowdown') key = 'arrowdown';

  parts.push(key);
  const combo = parts.join('+');
  const entry = shortcuts.get(combo);
  if (entry) {
    e.preventDefault();
    entry.handler(e);
  }
}

export function initKeyboard(handlers = {}) {
  destroyKeyboard();

  if (handlers.arrowleft) registerShortcut('arrowleft', handlers.arrowleft, 'Previous word');
  if (handlers.arrowright) registerShortcut('arrowright', handlers.arrowright, 'Next word');
  if (handlers.space) registerShortcut('space', handlers.space, 'Speak current word');
  if (handlers.f) registerShortcut('f', handlers.f, 'Open flashcards');
  if (handlers.q) registerShortcut('q', handlers.q, 'Open quiz');
  if (handlers.a) registerShortcut('a', handlers.a, 'Add new word');
  if (handlers.escape) registerShortcut('escape', handlers.escape, 'Close overlay');

  keyHandler = handler;
  document.addEventListener('keydown', keyHandler);
}

export function registerShortcut(key, handler, description = '') {
  shortcuts.set(key.toLowerCase(), { handler, description });
}

export function unregisterShortcut(key) {
  shortcuts.delete(key.toLowerCase());
}

export function setKeyboardActive(isActive) {
  active = isActive;
}

export function getShortcutList() {
  const list = [];
  for (const [key, { description }] of shortcuts) {
    list.push({ key, description });
  }
  return list;
}

export function destroyKeyboard() {
  if (keyHandler) {
    document.removeEventListener('keydown', keyHandler);
    keyHandler = null;
  }
  shortcuts.clear();
  active = true;
}
