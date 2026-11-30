// Atalhos padrão da launcher (IDs fixos: todos os aparelhos geram os mesmos, então o merge não duplica).
export const DEFAULT_TILES = [
  { id: 't_chrome', name: 'Google', kind: 'web', urls: ['https://www.google.com/?hl=en'], androidPackage: 'com.android.chrome', clone: true, icon: { type: 'builtin', value: 'chrome' } },
  { id: 't_max', name: 'HBO Max', kind: 'web', urls: ['https://play.hbomax.com'], androidPackage: 'com.wbd.stream', clone: false, icon: { type: 'builtin', value: 'max' } },
  { id: 't_disney', name: 'Disney+', kind: 'web', urls: ['https://www.disneyplus.com'], androidPackage: 'com.disney.disneyplus', clone: false, icon: { type: 'builtin', value: 'disney' } },
  { id: 't_crunchyroll', name: 'Crunchyroll', kind: 'web', urls: ['https://www.crunchyroll.com'], androidPackage: 'com.crunchyroll.crunchyroid', clone: false, icon: { type: 'builtin', value: 'crunchyroll' } },
  { id: 't_realworld', name: 'Real World', kind: 'web', urls: ['https://www.instagram.com/?hl=en'], androidPackage: 'com.instagram.android', clone: true, icon: { type: 'builtin', value: 'realworld' } },
  { id: 't_netflix', name: 'Netflix', kind: 'web', urls: ['https://www.netflix.com'], androidPackage: 'com.netflix.mediaclient', clone: false, icon: { type: 'builtin', value: 'netflix' } },
  { id: 't_appletv', name: 'Apple TV', kind: 'web', urls: ['https://tv.apple.com'], androidPackage: 'com.apple.atve.androidtv.appletv', clone: false, icon: { type: 'builtin', value: 'appletv' } },
  { id: 't_prime', name: 'Prime Video', kind: 'web', urls: ['https://www.primevideo.com'], androidPackage: 'com.amazon.avod.thirdpartyclient', clone: false, icon: { type: 'builtin', value: 'prime' } },
  { id: 't_youtube', name: 'YouTube', kind: 'web', urls: ['https://www.youtube.com/?hl=en&gl=US&persist_hl=1&persist_gl=1'], androidPackage: 'com.google.android.youtube', clone: true, icon: { type: 'builtin', value: 'youtube' } },
  { id: 't_chatgpt', name: 'ChatGPT', kind: 'web', urls: ['https://chatgpt.com'], androidPackage: 'com.openai.chatgpt', clone: true, icon: { type: 'builtin', value: 'chatgpt' } },
  { id: 't_gemini', name: 'Gemini', kind: 'web', urls: ['https://gemini.google.com/app?hl=en'], androidPackage: 'com.google.android.apps.bard', clone: true, icon: { type: 'builtin', value: 'gemini' } },
].map((t, i) => ({ ...t, order: i, createdAt: 0, updatedAt: 0, deletedAt: null }));

export function seedTiles(doc) {
  const tiles = { ...doc.tiles };
  let changed = false;
  for (const t of DEFAULT_TILES) {
    if (!tiles[t.id]) {
      tiles[t.id] = t;
      changed = true;
    }
  }
  return changed ? { ...doc, tiles } : doc;
}

export function hostOf(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
}

export function faviconUrl(url) {
  const h = hostOf(url);
  return h ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(h)}&sz=128` : '';
}

export function normalizeUrlInput(u) {
  u = String(u || '').trim();
  if (!u) return '';
  if (!/^[a-z]+:\/\//i.test(u)) u = 'https://' + u;
  return u;
}
