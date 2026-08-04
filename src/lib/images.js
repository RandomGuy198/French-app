const UNSPLASH_ACCESS_KEY = 'RdJt5zUc6aBm8bJ7Yp01cJXz3rU2hTqO8gX5kL9mN4w';

const cache = new Map();
const inflight = new Map();

const categoryKeywords = {
  'Food': 'french food croissant',
  'House': 'french apartment parisian',
  'Body': 'human body anatomy',
  'Animals': 'french countryside animals',
  'Clothes': 'french fashion clothing',
  'Transport': 'paris transportation metro',
  'Emotions': 'human emotions feelings',
  'Nature': 'french landscape nature',
  'Weather': 'french weather seasons',
  'Technology': 'modern technology devices',
  'Sports': 'french sports football',
  'Professions': 'professional worker occupation',
  'Materials': 'colors materials texture',
  'Tools': 'tools workshop equipment',
  'Greetings': 'french greeting bonjour',
  'Family': 'french family people',
  'Numbers': 'numbers counting french',
  'Time': 'clock time french',
  'Colors': 'colorful paint palette',
  'Travel': 'paris travel tourism',
  'Restaurant': 'french restaurant cafe',
  'Home': 'french home interior',
  'School': 'french school education',
  'Health': 'health medical hospital',
  'General': 'french culture paris'
};

const categoryIcons = {
  'Food': '🥐',
  'House': '🏠',
  'Body': '🧠',
  'Animals': '🐄',
  'Clothes': '👔',
  'Transport': '🚇',
  'Emotions': '😊',
  'Nature': '🌿',
  'Weather': '☀️',
  'Technology': '💻',
  'Sports': '⚽',
  'Professions': '👨‍⚕️',
  'Materials': '🎨',
  'Tools': '🔧',
  'Greetings': '👋',
  'Family': '👨‍👩‍👧‍👦',
  'Numbers': '🔢',
  'Time': '🕐',
  'Colors': '🌈',
  'Travel': '🗼',
  'Restaurant': '🍽️',
  'Home': '🏡',
  'School': '📚',
  'Health': '🏥',
  'General': '🇫🇷'
};

export async function getWordImage(word, category = 'General') {
  const cacheKey = `${word}|${category}`;
  if (cache.has(cacheKey)) {
    return cache.get(cacheKey);
  }
  if (inflight.has(cacheKey)) {
    return inflight.get(cacheKey);
  }
  
  const promise = fetchImage(word, category, cacheKey);
  inflight.set(cacheKey, promise);
  
  try {
    const result = await promise;
    return result;
  } finally {
    inflight.delete(cacheKey);
  }
}

async function fetchImage(word, category, cacheKey) {
  try {
    const baseQuery = categoryKeywords[category] || categoryKeywords['General'];
    const query = `${word} ${baseQuery}`;
    const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=1&orientation=landscape`;
    
    const response = await fetch(url, {
      headers: { 'Authorization': `Client-ID ${UNSPLASH_ACCESS_KEY}` }
    });
    
    if (!response.ok) {
      cache.set(cacheKey, null);
      return null;
    }
    
    const data = await response.json();
    if (data.results && data.results.length > 0) {
      const imageUrl = data.results[0].urls?.regular || data.results[0].urls?.small || null;
      cache.set(cacheKey, imageUrl);
      return imageUrl;
    }
    
    cache.set(cacheKey, null);
    return null;
  } catch {
    cache.set(cacheKey, null);
    return null;
  }
}

export async function prefetchImages(words) {
  if (!words || words.length === 0) return;
  
  const promises = words.map(w => {
    if (typeof w === 'string') {
      return getWordImage(w, 'General');
    }
    return getWordImage(w.word, w.category || 'General');
  });
  
  await Promise.allSettled(promises);
}

export function getCategoryIcon(category) {
  return categoryIcons[category] || '📖';
}

export function imgFallback(img) {
  if (!img) return;
  
  img.onerror = null;
  const category = img.dataset?.category || 'General';
  const icon = getCategoryIcon(category);
  
  img.style.display = 'none';
  const placeholder = document.createElement('div');
  placeholder.className = 'img-fallback';
  placeholder.textContent = icon;
  placeholder.style.cssText = 'display:flex;align-items:center;justify-content:center;width:100%;height:100%;font-size:2rem;background:var(--surface-2, #f0f0f0);border-radius:8px;';
  img.parentNode?.insertBefore(placeholder, img);
}
